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
        ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", str(PREVIEW_PORT), "--strictPort"],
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

            # 1. Mobile 390x844 full-page capture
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
            scroll_width = mobile_page.evaluate(
                "() => document.documentElement.scrollWidth"
            )
            if scroll_width > 390:
                raise AssertionError(
                    f"Mobile horizontal overflow detected: scrollWidth={scroll_width} > 390"
                )
            table_overflow = mobile_page.evaluate(
                "() => { const el = document.querySelector('table'); return el ? el.scrollWidth - el.parentElement.clientWidth : 0; }"
            )
            if table_overflow > 1:
                raise AssertionError(
                    f"Mobile table clipped horizontally by {table_overflow}px"
                )
            mobile_out = ARTIFACTS / "preview-390.png"
            mobile_page.screenshot(path=str(mobile_out), full_page=True)
            mobile_ctx.close()

            # 2. Desktop 1440x900 full-page capture + real PNG share card downloads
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

            desktop_out = ARTIFACTS / "preview-1440.png"
            page.screenshot(path=str(desktop_out), full_page=True)

            # Click real Save result card (PNG) button for BTC 5x
            with page.expect_download(timeout=20000) as dl_btc_info:
                page.get_by_test_id("save-png-btn").click()
            dl_btc = dl_btc_info.value
            if dl_btc.suggested_filename != "fable-desk-btc-5x.png":
                raise AssertionError(
                    f"Unexpected BTC download filename: {dl_btc.suggested_filename}"
                )
            btc_card_path = ARTIFACTS / "share-card-btc-5x.png"
            dl_btc.save_as(str(btc_card_path))

            # Switch to NVDA 5x and click real Save result card (PNG) button
            page.locator('button[data-asset="NVDA"]').click()
            page.wait_for_function(
                "() => document.querySelector('[data-testid=\"risk-20d-value\"]')?.textContent?.trim() === '10%'"
            )
            assert page.get_by_test_id("risk-5d-value").inner_text().strip() == "3%"
            assert page.get_by_test_id("risk-20d-value").inner_text().strip() == "10%"

            with page.expect_download(timeout=20000) as dl_nvda_info:
                page.get_by_test_id("save-png-btn").click()
            dl_nvda = dl_nvda_info.value
            if dl_nvda.suggested_filename != "fable-desk-nvda-5x.png":
                raise AssertionError(
                    f"Unexpected NVDA download filename: {dl_nvda.suggested_filename}"
                )
            nvda_card_path = ARTIFACTS / "share-card-nvda-5x.png"
            dl_nvda.save_as(str(nvda_card_path))

            # Verify URL state hydration (SOXL 5x trap -> 53% / 72%)
            page.goto(
                f"{BASE_URL}/?asset=SOXL&dir=LONG&capital=2000&lev=5&risk=2&trap=1&lang=en",
                wait_until="networkidle",
            )
            assert page.get_by_test_id("risk-5d-value").inner_text().strip() == "53%"
            assert page.get_by_test_id("risk-20d-value").inner_text().strip() == "72%"

            desktop_ctx.close()
            browser.close()

        if console_errors or page_errors:
            raise AssertionError(
                f"Browser errors detected: console={console_errors}, page={page_errors}"
            )

        dims_390 = read_png_dimensions(mobile_out)
        dims_1440 = read_png_dimensions(desktop_out)
        dims_btc = read_png_dimensions(btc_card_path)
        dims_nvda = read_png_dimensions(nvda_card_path)

        if dims_btc != (2400, 1350):
            raise AssertionError(f"BTC share card dimensions {dims_btc} != (2400, 1350)")
        if dims_nvda != (2400, 1350):
            raise AssertionError(f"NVDA share card dimensions {dims_nvda} != (2400, 1350)")

        print(f"scrollWidth@390={scroll_width}")
        print(f"preview-390.png: {dims_390[0]}x{dims_390[1]}")
        print(f"preview-1440.png: {dims_1440[0]}x{dims_1440[1]}")
        print(f"share-card-btc-5x.png: {dims_btc[0]}x{dims_btc[1]}")
        print(f"share-card-nvda-5x.png: {dims_nvda[0]}x{dims_nvda[1]}")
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
