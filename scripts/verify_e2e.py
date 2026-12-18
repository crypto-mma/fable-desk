from __future__ import annotations

import re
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


def is_expected_cors_console_error(text: str) -> bool:
    lower = text.lower()
    if "api.rise.trade" in lower and ("cors" in lower or "failed to load resource" in lower):
        return True
    if "failed to load resource: net::err_failed" in lower:
        return True
    return False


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
        cors_notices: list[str] = []
        page_errors: list[str] = []
        wasm_responses: list[tuple[str, int, int]] = []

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

            def on_mobile_console(msg) -> None:
                if msg.type != "error":
                    return
                if is_expected_cors_console_error(msg.text):
                    cors_notices.append(f"[390] {msg.text}")
                else:
                    console_errors.append(f"[390] {msg.text}")

            mobile_page.on("console", on_mobile_console)
            mobile_page.on(
                "pageerror",
                lambda err: page_errors.append(f"[390] {err}"),
            )
            mobile_page.goto(BASE_URL, wait_until="networkidle")
            mobile_page.wait_for_selector('[data-testid="mc-elapsed-badge"]', timeout=15000)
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

            col_count = mobile_page.locator("table thead th").count()
            if col_count != 3:
                raise AssertionError(f"Expected 3-column venue table, got {col_count}")

            aspect_box = mobile_page.get_by_test_id("aspect-16x9-btn").bounding_box()
            save_box = mobile_page.get_by_test_id("save-png-btn").bounding_box()
            if not aspect_box or not save_box or aspect_box["y"] >= save_box["y"]:
                raise AssertionError(
                    f"Expected aspect toggle above Save button on mobile: aspect={aspect_box}, save={save_box}"
                )

            mobile_en_out = ARTIFACTS / "stage1-preview-390.png"
            mobile_page.screenshot(path=str(mobile_en_out), full_page=True)

            # Toggle KO and verify zero overflow on KO too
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
            mobile_ctx.close()

            # 2. Desktop 1440x900 full-page capture + real WASM + live venue CORS check + share card
            desktop_ctx = browser.new_context(
                viewport={"width": 1440, "height": 900},
                device_scale_factor=1,
                accept_downloads=True,
            )
            page = desktop_ctx.new_page()

            def on_desktop_console(msg) -> None:
                if msg.type != "error":
                    return
                if is_expected_cors_console_error(msg.text):
                    cors_notices.append(f"[1440] {msg.text}")
                else:
                    console_errors.append(f"[1440] {msg.text}")

            def on_response(resp) -> None:
                if ".wasm" in resp.url:
                    try:
                        size = len(resp.body())
                    except Exception:
                        size = 0
                    wasm_responses.append((resp.url, resp.status, size))

            page.on("console", on_desktop_console)
            page.on("pageerror", lambda err: page_errors.append(f"[1440] {err}"))
            page.on("response", on_response)

            page.goto(BASE_URL, wait_until="networkidle")
            page.wait_for_selector('[data-testid="mc-elapsed-badge"]', timeout=15000)
            page.evaluate("() => document.fonts.ready")

            # Verify real compiled .wasm binary loaded over HTTP with 200 OK
            if not wasm_responses:
                raise AssertionError("No .wasm binary network response observed in Chromium")
            wasm_url, wasm_status, wasm_bytes = wasm_responses[0]
            if wasm_status != 200 or wasm_bytes < 10_000:
                raise AssertionError(
                    f"Invalid .wasm load: url={wasm_url}, status={wasm_status}, bytes={wasm_bytes}"
                )

            # Verify MC summary badge, params line, and metrics
            mc_badge_text = page.get_by_test_id("mc-elapsed-badge").inner_text().strip()
            m_ms = re.search(r"10,000 paths in ([0-9.]+)ms · Rust WASM", mc_badge_text)
            if not m_ms:
                raise AssertionError(f"Unexpected MC badge text: {mc_badge_text!r}")
            browser_mc_ms = float(m_ms.group(1))

            mc_params_text = page.get_by_test_id("mc-params-line").inner_text().strip()
            if "sigma 62%" not in mc_params_text or "nu=5.0" not in mc_params_text:
                raise AssertionError(f"Expected transparent sigma & nu in MC params line: {mc_params_text!r}")

            mc_5d = page.get_by_test_id("mc-liq-5d").inner_text().strip()
            mc_20d = page.get_by_test_id("mc-liq-20d").inner_text().strip()
            mc_60d = page.get_by_test_id("mc-liq-60d").inner_text().strip()
            mc_var95 = page.get_by_test_id("mc-var-95").inner_text().strip()
            mc_cvar95 = page.get_by_test_id("mc-cvar-95").inner_text().strip()
            mc_dd95 = page.get_by_test_id("mc-max-dd-95").inner_text().strip()

            # Verify Stage 0 default BTC 5x values stayed intact
            assert page.get_by_test_id("risk-5d-value").inner_text().strip() == "3%"
            assert page.get_by_test_id("risk-20d-value").inner_text().strip() == "20%"
            assert page.get_by_test_id("safe-notional-value").inner_text().strip() == "$606"
            assert page.get_by_test_id("stop-distance-value").inner_text().strip() == "3.3%"

            # Verify per-venue freshness badges (CORS-blocked RISEx MUST be Snapshot, NEVER Live)
            venue_badges: dict[str, str] = {}
            for venue in ("Pacifica", "Arcus", "Variational", "RISEx"):
                badge = page.get_by_test_id(f"venue-freshness-{venue.lower()}").inner_text().strip()
                venue_badges[venue] = badge
            if venue_badges["RISEx"] != "Snapshot":
                raise AssertionError(
                    f"CORS-blocked RISEx must fall back to Snapshot, got {venue_badges['RISEx']!r}"
                )

            # Verify ShareCard contains 1-line Rust WASM + 95% Max DD
            share_wasm_line = page.get_by_test_id("share-card-wasm-line").inner_text().strip()
            if "Rust WASM · 10k paths" not in share_wasm_line or "95% Max DD" not in share_wasm_line:
                raise AssertionError(f"Unexpected ShareCard WASM line: {share_wasm_line!r}")

            # Verify Advanced options collapsed by default
            adv_open = page.get_by_test_id("advanced-options").evaluate("el => el.open")
            if adv_open:
                raise AssertionError("Expected Advanced options collapsed by default")

            desktop_out = ARTIFACTS / "stage1-preview-1440.png"
            page.screenshot(path=str(desktop_out), full_page=True)

            # Download dark ShareCard BTC 5x 16:9 (2400x1350)
            with page.expect_download(timeout=20000) as dl_btc_info:
                page.get_by_test_id("save-png-btn").click()
            dl_btc = dl_btc_info.value
            if dl_btc.suggested_filename != "fable-desk-btc-5x.png":
                raise AssertionError(
                    f"Unexpected BTC 16:9 download filename: {dl_btc.suggested_filename}"
                )
            btc_card_path = ARTIFACTS / "stage1-share-card-btc-5x.png"
            dl_btc.save_as(str(btc_card_path))

            # Open Advanced options and verify Vol preset + Include funding drag toggles actually re-run Rust WASM
            page.locator('[data-testid="advanced-options"] > summary').click()
            assert page.get_by_test_id("funding-drag-switch").get_attribute("aria-checked") == "true"

            mc_20d_default = float(page.get_by_test_id("mc-liq-20d").inner_text().strip().rstrip("%"))
            page.locator('button[data-vol-preset="high"]').click()
            mc_20d_high = float(page.get_by_test_id("mc-liq-20d").inner_text().strip().rstrip("%"))
            if mc_20d_high <= mc_20d_default:
                raise AssertionError(
                    f"Expected High vol preset to increase 20d MC liq prob: high={mc_20d_high}% vs default={mc_20d_default}%"
                )

            # Measure steady-state warm browser WASM execution time across asset switches
            page.locator('button[data-vol-preset="default"]').click()
            warm_ms_samples: list[float] = []
            for asset in ("NVDA", "MU", "SOXL", "BTC"):
                page.locator(f'button[data-asset="{asset}"]').click()
                txt = page.get_by_test_id("mc-elapsed-badge").inner_text().strip()
                m = re.search(r"10,000 paths in ([0-9.]+)ms · Rust WASM", txt)
                if m:
                    warm_ms_samples.append(float(m.group(1)))

            # Verify Refresh button works cleanly
            page.get_by_test_id("refresh-venues-btn").click()
            page.wait_for_function(
                "() => !document.querySelector('[data-testid=\"refresh-venues-btn\"]')?.disabled",
                timeout=10000,
            )

            # Verify URL hydration for SOXL 7x trap -> 65% / 80% + Advanced options auto-open
            page.goto(
                f"{BASE_URL}/?asset=SOXL&dir=LONG&capital=2000&lev=7&risk=2&trap=1&lang=en",
                wait_until="networkidle",
            )
            page.wait_for_selector('[data-testid="mc-elapsed-badge"]', timeout=15000)
            assert page.get_by_test_id("risk-5d-value").inner_text().strip() == "65%"
            assert page.get_by_test_id("risk-20d-value").inner_text().strip() == "80%"
            assert page.get_by_test_id("advanced-options").evaluate("el => el.open") is True

            desktop_ctx.close()
            browser.close()

        if console_errors or page_errors:
            raise AssertionError(
                f"Browser errors detected: console={console_errors}, page={page_errors}"
            )

        dims_1440 = read_png_dimensions(desktop_out)
        dims_390 = read_png_dimensions(mobile_en_out)
        dims_btc = read_png_dimensions(btc_card_path)
        if dims_btc != (2400, 1350):
            raise AssertionError(f"BTC 16:9 share card dimensions {dims_btc} != (2400, 1350)")

        print(f"WASM_LOADED: url={wasm_url} status={wasm_status} bytes={wasm_bytes}")
        print(f"BROWSER_MC_INIT_MS: {browser_mc_ms}ms | WARM_SAMPLES_MS: {warm_ms_samples}")
        print(f"BTC_5X_MC: 5d={mc_5d} 20d={mc_20d} 60d={mc_60d} VaR95={mc_var95} CVaR95={mc_cvar95} MaxDD95={mc_dd95}")
        print(f"VENUE_BADGES: {venue_badges}")
        print(f"CORS_FALLBACK_NOTICES: {len(cors_notices)}")
        print(f"scrollWidth@390_EN={scroll_width_en} scrollWidth@390_KO={scroll_width_ko}")
        print(f"stage1-preview-1440.png: {dims_1440[0]}x{dims_1440[1]}")
        print(f"stage1-preview-390.png: {dims_390[0]}x{dims_390[1]}")
        print(f"stage1-share-card-btc-5x.png: {dims_btc[0]}x{dims_btc[1]}")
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
