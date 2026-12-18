from __future__ import annotations

import struct
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ARTIFACTS = ROOT / "artifacts"
PREVIEW_PORT = 4173
BASE_URL = f"http://127.0.0.1:{PREVIEW_PORT}"


def read_png_dimensions(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n":
        raise AssertionError(f"{path.name} is not a valid PNG")
    width, height = struct.unpack(">II", data[16:24])
    return width, height


def wait_for_server(url: str, timeout_s: float = 15.0) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.5) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.25)
    raise RuntimeError(f"Preview server did not become ready at {url}")


def main() -> None:
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen(
        [
            "npx",
            "vite",
            "preview",
            "--host",
            "127.0.0.1",
            "--port",
            str(PREVIEW_PORT),
            "--strictPort",
        ],
        cwd=str(ROOT),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    try:
        wait_for_server(BASE_URL)
        console_errors: list[str] = []
        page_errors: list[str] = []

        with sync_playwright() as p:
            try:
                browser = p.chromium.launch(headless=True)
            except Exception:
                browser = p.chromium.launch(headless=True, channel="chrome")

            # 1. Mobile 390x844 full-page captures (EN + KO)
            mobile_ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                device_scale_factor=2,
            )
            mobile_page = mobile_ctx.new_page()
            mobile_page.on(
                "console",
                lambda msg: console_errors.append(f"[390] {msg.text}")
                if msg.type == "error"
                else None,
            )
            mobile_page.on(
                "pageerror",
                lambda err: page_errors.append(f"[390] {err}"),
            )
            mobile_page.goto(BASE_URL, wait_until="networkidle")
            mobile_page.evaluate("() => document.fonts.ready")

            scroll_width_en = mobile_page.evaluate(
                "() => document.documentElement.scrollWidth"
            )
            if scroll_width_en != 390:
                raise AssertionError(
                    f"Mobile EN horizontal overflow/mismatch: scrollWidth={scroll_width_en} != 390"
                )
            table_overflow_en = mobile_page.evaluate(
                "() => { const el = document.querySelector('table'); return el ? el.scrollWidth - el.parentElement.clientWidth : 0; }"
            )
            if table_overflow_en > 1:
                raise AssertionError(
                    f"Mobile EN table clipped horizontally by {table_overflow_en}px"
                )

            # Verify 3-column table on mobile
            col_count = mobile_page.locator("table thead th").count()
            if col_count != 3:
                raise AssertionError(f"Expected 3-column venue table, got {col_count}")

            # Verify aspect toggle is ABOVE save PNG button on < 1024px
            aspect_box = mobile_page.get_by_test_id("aspect-16x9-btn").bounding_box()
            save_box = mobile_page.get_by_test_id("save-png-btn").bounding_box()
            if not aspect_box or not save_box or aspect_box["y"] >= save_box["y"]:
                raise AssertionError(
                    f"Expected aspect toggle above Save button on mobile: aspect={aspect_box}, save={save_box}"
                )

            mobile_en_out = ARTIFACTS / "preview-390.png"
            mobile_page.screenshot(path=str(mobile_en_out), full_page=True)

            # Toggle KO and capture preview-390-ko.png
            mobile_page.get_by_test_id("lang-toggle-btn").click()
            mobile_page.wait_for_function(
                "() => document.body.innerText.includes('모델 기준 안전 사이징')"
            )
            mobile_page.evaluate("() => document.fonts.ready")
            scroll_width_ko = mobile_page.evaluate(
                "() => document.documentElement.scrollWidth"
            )
            if scroll_width_ko != 390:
                raise AssertionError(
                    f"Mobile KO horizontal overflow/mismatch: scrollWidth={scroll_width_ko} != 390"
                )
            table_overflow_ko = mobile_page.evaluate(
                "() => { const el = document.querySelector('table'); return el ? el.scrollWidth - el.parentElement.clientWidth : 0; }"
            )
            if table_overflow_ko > 1:
                raise AssertionError(
                    f"Mobile KO table clipped horizontally by {table_overflow_ko}px"
                )
            mobile_ko_text = mobile_page.locator("body").inner_text()
            if "5x에서 $5,000 대신 $606 이하" not in mobile_ko_text:
                raise AssertionError("Expected polished KO sizing verdict copy")
            if "예: $100 진입 시 $96.70" not in mobile_ko_text:
                raise AssertionError("Expected polished KO stop example copy")
            mobile_ko_out = ARTIFACTS / "preview-390-ko.png"
            mobile_page.screenshot(path=str(mobile_ko_out), full_page=True)
            mobile_ctx.close()

            # 2. Desktop 1440x900 full-page capture + 4 real PNG share card downloads
            desktop_ctx = browser.new_context(
                viewport={"width": 1440, "height": 900},
                device_scale_factor=1,
                accept_downloads=True,
            )
            page = desktop_ctx.new_page()
            page.on(
                "console",
                lambda msg: console_errors.append(f"[1440] {msg.text}")
                if msg.type == "error"
                else None,
            )
            page.on(
                "pageerror",
                lambda err: page_errors.append(f"[1440] {err}"),
            )
            page.goto(BASE_URL, wait_until="networkidle")
            page.evaluate("() => document.fonts.ready")

            # Verify default BTC 5x values
            assert page.get_by_test_id("risk-5d-value").inner_text().strip() == "3%"
            assert page.get_by_test_id("risk-20d-value").inner_text().strip() == "20%"
            assert page.get_by_test_id("safe-notional-value").inner_text().strip() == "$606"
            assert page.get_by_test_id("stop-distance-value").inner_text().strip() == "3.3%"
            assert "Up to $606 vs $5,000 at 5x" in page.get_by_test_id("sizing-verdict").inner_text()

            # Verify Variational trap impact note is NOT in the main venue table, and IS inside Advanced options
            venue_section_text = page.locator("table").locator("..").locator("..").inner_text()
            if "Variational trap impact" in venue_section_text:
                raise AssertionError("Variational trap impact caption should not be in the main venue table")
            assert page.get_by_test_id("advanced-options").get_by_test_id("variational-trap-impact").count() == 1

            # Verify no duplicate snapshot line in footer
            footer_text = page.locator("footer").inner_text()
            if "Snapshot 2026-12-18 KST" in footer_text or "스냅샷 2026-12-18 KST" in footer_text:
                raise AssertionError(f"Duplicate snapshot line found in footer: {footer_text!r}")

            # Verify risk meter fill matches caution tier (#9a5200 -> rgb(154, 82, 0))
            meter_bg = page.get_by_test_id("risk-meter-fill").evaluate(
                "el => getComputedStyle(el).backgroundColor"
            )
            if meter_bg != "rgb(154, 82, 0)":
                raise AssertionError(
                    f"Expected caution meter color rgb(154, 82, 0) for BTC 5x (20%), got {meter_bg}"
                )

            # Verify desktop left input card is sticky at top: 24px
            sticky_style = page.locator("main .lg\\:sticky").evaluate(
                "el => ({ pos: getComputedStyle(el).position, top: getComputedStyle(el).top })"
            )
            if sticky_style != {"pos": "sticky", "top": "24px"}:
                raise AssertionError(f"Expected sticky top 24px on desktop, got {sticky_style}")

            # Verify Advanced options collapsed by default
            adv_open = page.get_by_test_id("advanced-options").evaluate("el => el.open")
            if adv_open:
                raise AssertionError("Expected Advanced options to be collapsed by default")

            desktop_out = ARTIFACTS / "preview-1440.png"
            page.screenshot(path=str(desktop_out), full_page=True)

            # Download 1: BTC 5x 16:9 (2400x1350)
            with page.expect_download(timeout=20000) as dl_btc_info:
                page.get_by_test_id("save-png-btn").click()
            dl_btc = dl_btc_info.value
            if dl_btc.suggested_filename != "fable-desk-btc-5x.png":
                raise AssertionError(
                    f"Unexpected BTC 16:9 download filename: {dl_btc.suggested_filename}"
                )
            btc_card_path = ARTIFACTS / "share-card-btc-5x.png"
            dl_btc.save_as(str(btc_card_path))

            # Download 2: BTC 5x 4:5 (2160x2700) after clicking 4:5 toggle
            page.get_by_test_id("aspect-4x5-btn").click()
            with page.expect_download(timeout=20000) as dl_btc_4x5_info:
                page.get_by_test_id("save-png-btn").click()
            dl_btc_4x5 = dl_btc_4x5_info.value
            if dl_btc_4x5.suggested_filename != "fable-desk-btc-5x-4x5.png":
                raise AssertionError(
                    f"Unexpected BTC 4:5 download filename: {dl_btc_4x5.suggested_filename}"
                )
            btc_4x5_card_path = ARTIFACTS / "share-card-btc-5x-4x5.png"
            dl_btc_4x5.save_as(str(btc_4x5_card_path))

            # Switch back to 16:9 for NVDA & SOXL cards
            page.get_by_test_id("aspect-16x9-btn").click()

            # Download 3: NVDA 5x 16:9 (2400x1350), verify Arcus displays 35~49% (no 42.00%, no 0.0384%)
            page.locator('button[data-asset="NVDA"]').click()
            page.wait_for_function(
                "() => document.querySelector('[data-testid=\"risk-20d-value\"]')?.textContent?.trim() === '10%'"
            )
            arcus_text = page.locator('tr[data-venue="Arcus"]').inner_text()
            if "35~49%" not in arcus_text or "42.00%" in arcus_text or "0.0384%" in arcus_text:
                raise AssertionError(f"Unexpected Arcus NVDA row text: {arcus_text!r}")

            with page.expect_download(timeout=20000) as dl_nvda_info:
                page.get_by_test_id("save-png-btn").click()
            dl_nvda = dl_nvda_info.value
            if dl_nvda.suggested_filename != "fable-desk-nvda-5x.png":
                raise AssertionError(
                    f"Unexpected NVDA download filename: {dl_nvda.suggested_filename}"
                )
            nvda_card_path = ARTIFACTS / "share-card-nvda-5x.png"
            dl_nvda.save_as(str(nvda_card_path))

            # Download 4: SOXL 5x 16:9 (2400x1350), verify SOXL proxy upper-bound notice, Longs receive, single Not listed
            page.locator('button[data-asset="SOXL"]').click()
            page.wait_for_function(
                "() => document.querySelector('[data-testid=\"risk-20d-value\"]')?.textContent?.trim() === '59%'"
            )
            assert "upper-bound estimate" in page.locator("body").inner_text()
            assert page.get_by_test_id("negative-funding-label-risex").inner_text().strip() == "Longs receive"
            pacifica_soxl_text = page.locator('tr[data-venue="Pacifica"]').inner_text()
            if pacifica_soxl_text.count("Not listed") != 1:
                raise AssertionError(f"Expected single 'Not listed' on Pacifica SOXL row, got: {pacifica_soxl_text!r}")
            with page.expect_download(timeout=20000) as dl_soxl_info:
                page.get_by_test_id("save-png-btn").click()
            dl_soxl = dl_soxl_info.value
            if dl_soxl.suggested_filename != "fable-desk-soxl-5x.png":
                raise AssertionError(
                    f"Unexpected SOXL download filename: {dl_soxl.suggested_filename}"
                )
            soxl_card_path = ARTIFACTS / "share-card-soxl-5x.png"
            dl_soxl.save_as(str(soxl_card_path))

            # Verify SOXL SHORT UI: Variational gets "Best for short", RISEx does NOT and shows "Shorts pay", LONG-basis badge visible
            page.locator('button[data-dir="SHORT"]').click()
            page.wait_for_selector('[data-testid="short-basis-badge"]')
            assert "LONG-basis model estimate" in page.get_by_test_id("short-basis-badge").inner_text()
            assert page.get_by_test_id("funding-tag-variational").inner_text().strip() == "Best for short"
            assert page.locator('[data-testid="funding-tag-risex"]').count() == 0
            assert page.get_by_test_id("negative-funding-label-risex").inner_text().strip() == "Shorts pay"

            # Verify URL hydration for SOXL 7x trap -> 65% / 80% + Advanced options auto-open
            page.goto(
                f"{BASE_URL}/?asset=SOXL&dir=LONG&capital=2000&lev=7&risk=2&trap=1&lang=en",
                wait_until="networkidle",
            )
            assert page.get_by_test_id("risk-5d-value").inner_text().strip() == "65%"
            assert page.get_by_test_id("risk-20d-value").inner_text().strip() == "80%"
            assert page.get_by_test_id("advanced-options").evaluate("el => el.open") is True
            assert page.get_by_test_id("variational-mm-switch").get_attribute("aria-checked") == "false"

            desktop_ctx.close()
            browser.close()

        if console_errors or page_errors:
            raise AssertionError(
                f"Browser errors detected: console={console_errors}, page={page_errors}"
            )

        dims_1440 = read_png_dimensions(desktop_out)
        dims_390 = read_png_dimensions(mobile_en_out)
        dims_390_ko = read_png_dimensions(mobile_ko_out)
        dims_btc = read_png_dimensions(btc_card_path)
        dims_nvda = read_png_dimensions(nvda_card_path)
        dims_soxl = read_png_dimensions(soxl_card_path)
        dims_btc_4x5 = read_png_dimensions(btc_4x5_card_path)

        if dims_btc != (2400, 1350):
            raise AssertionError(f"BTC 16:9 share card dimensions {dims_btc} != (2400, 1350)")
        if dims_nvda != (2400, 1350):
            raise AssertionError(f"NVDA 16:9 share card dimensions {dims_nvda} != (2400, 1350)")
        if dims_soxl != (2400, 1350):
            raise AssertionError(f"SOXL 16:9 share card dimensions {dims_soxl} != (2400, 1350)")
        if dims_btc_4x5 != (2160, 2700):
            raise AssertionError(f"BTC 4:5 share card dimensions {dims_btc_4x5} != (2160, 2700)")

        print(f"scrollWidth@390_EN={scroll_width_en}")
        print(f"scrollWidth@390_KO={scroll_width_ko}")
        print(f"preview-1440.png: {dims_1440[0]}x{dims_1440[1]}")
        print(f"preview-390.png: {dims_390[0]}x{dims_390[1]}")
        print(f"preview-390-ko.png: {dims_390_ko[0]}x{dims_390_ko[1]}")
        print(f"share-card-btc-5x.png: {dims_btc[0]}x{dims_btc[1]}")
        print(f"share-card-nvda-5x.png: {dims_nvda[0]}x{dims_nvda[1]}")
        print(f"share-card-soxl-5x.png: {dims_soxl[0]}x{dims_soxl[1]}")
        print(f"share-card-btc-5x-4x5.png: {dims_btc_4x5[0]}x{dims_btc_4x5[1]}")
        print("E2E_VERIFICATION_OK")
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"E2E_VERIFICATION_FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
