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

EXTERNAL_VENUE_HOSTS = (
    "api.pacifica.fi",
    "api.arcus.xyz",
    "variational.io",
    "api.rise.trade",
)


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


def is_expected_venue_network_error(text: str) -> bool:
    lower = text.lower()
    if any(host in lower for host in EXTERNAL_VENUE_HOSTS) and (
        "cors" in lower or "failed to load resource" in lower or "err_failed" in lower
    ):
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

            # 1. Mobile 390x844 captures (EN + KO)
            mobile_ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                device_scale_factor=2,
            )
            mobile_page = mobile_ctx.new_page()

            def on_mobile_console(msg) -> None:
                if msg.type != "error":
                    return
                if is_expected_venue_network_error(msg.text):
                    cors_notices.append(f"[390] {msg.text}")
                else:
                    console_errors.append(f"[390] {msg.text}")

            mobile_page.on("console", on_mobile_console)
            mobile_page.on(
                "pageerror",
                lambda err: page_errors.append(f"[390] {err}"),
            )
            mobile_page.goto(BASE_URL, wait_until="networkidle")
            mobile_page.wait_for_selector(
                '[data-testid="mc-60d-stress-line"]', timeout=15000
            )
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

            mobile_en_out = ARTIFACTS / "stage1-v2-preview-390-en.png"
            mobile_page.screenshot(path=str(mobile_en_out), full_page=True)

            # Toggle KO and capture 390 KO
            mobile_page.get_by_test_id("lang-toggle-btn").click()
            mobile_page.wait_for_function(
                "() => document.body.innerText.includes('모델 기준 안전 사이징')"
            )
            mobile_page.evaluate("() => document.fonts.ready")

            stress_ko = (
                mobile_page.get_by_test_id("mc-60d-stress-line").inner_text().strip()
            )
            if "60일까지 보면 청산 확률" not in stress_ko or "10,000번 시뮬레이션" not in stress_ko:
                raise AssertionError(f"Unexpected KO 60d stress line: {stress_ko!r}")

            risex_row_ko = mobile_page.locator('tr[data-venue="RISEx"]').inner_text()
            if (
                mobile_page.get_by_test_id("funding-tag-risex").count() != 0
                or "2026-12-18 지난 값" not in risex_row_ko
            ):
                raise AssertionError(
                    f"Expected unranked, dated RISEx reading in KO, got {risex_row_ko!r}"
                )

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

            mobile_ko_out = ARTIFACTS / "stage1-v2-preview-390-ko.png"
            mobile_page.screenshot(path=str(mobile_ko_out), full_page=True)
            mobile_ctx.close()

            # 2. Mobile 390x844 full Snapshot fallback capture (intercept/abort ALL external venue API calls)
            fallback_ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                device_scale_factor=2,
            )
            fallback_page = fallback_ctx.new_page()

            def on_fallback_console(msg) -> None:
                if msg.type != "error":
                    return
                if is_expected_venue_network_error(msg.text):
                    cors_notices.append(f"[390-fallback] {msg.text}")
                else:
                    console_errors.append(f"[390-fallback] {msg.text}")

            fallback_page.on("console", on_fallback_console)
            fallback_page.on(
                "pageerror",
                lambda err: page_errors.append(f"[390-fallback] {err}"),
            )

            def abort_external_venues(route) -> None:
                url = route.request.url
                if any(host in url for host in EXTERNAL_VENUE_HOSTS):
                    route.abort("failed")
                else:
                    route.continue_()

            fallback_page.route("**/*", abort_external_venues)
            fallback_page.goto(BASE_URL, wait_until="networkidle")
            fallback_page.wait_for_selector(
                '[data-testid="mc-60d-stress-line"]', timeout=15000
            )
            fallback_page.evaluate("() => document.fonts.ready")

            fallback_badges: dict[str, str] = {}
            for venue in ("Pacifica", "Arcus", "Variational", "RISEx"):
                badge = (
                    fallback_page.get_by_test_id(f"venue-freshness-{venue.lower()}")
                    .inner_text()
                    .strip()
                )
                fallback_badges[venue] = badge
                if badge != "Old reading":
                    raise AssertionError(
                        f"Fallback mode expected Old reading for {venue}, got {badge!r}"
                    )

            if fallback_page.locator('[data-testid^="funding-tag-"]').count() != 0:
                raise AssertionError("Old readings must never be ranked")

            fallback_updated = (
                fallback_page.get_by_test_id("venues-updated-at").inner_text().strip()
            )
            if fallback_updated != "Snapshot 2026-12-18":
                raise AssertionError(
                    f"Fallback mode expected 'Snapshot 2026-12-18', got {fallback_updated!r}"
                )

            fallback_disclaimer = (
                fallback_page.get_by_test_id("bottom-source-disclaimer")
                .inner_text()
                .strip()
            )
            if "Snapshot 2026-12-18 KST · Public venue data" not in fallback_disclaimer:
                raise AssertionError(
                    f"Fallback disclaimer missing full snapshot footer: {fallback_disclaimer!r}"
                )

            fallback_share_footer = (
                fallback_page.get_by_test_id("share-card-footer-source")
                .inner_text()
                .strip()
            )
            if "Snapshot 2026-12-18 KST · Public venue data" not in fallback_share_footer:
                raise AssertionError(
                    f"Fallback ShareCard footer missing full snapshot text: {fallback_share_footer!r}"
                )

            scroll_width_fb = fallback_page.evaluate(
                "() => document.documentElement.scrollWidth"
            )
            if scroll_width_fb != 390:
                raise AssertionError(
                    f"Mobile fallback horizontal overflow: scrollWidth={scroll_width_fb} != 390"
                )

            mobile_fallback_out = ARTIFACTS / "stage1-v2-preview-390-fallback.png"
            fallback_page.screenshot(path=str(mobile_fallback_out), full_page=True)
            fallback_ctx.close()

            # 3. Desktop 1440x900 full-page capture + sticky + integrated MC + ShareCard 2400x1350
            desktop_ctx = browser.new_context(
                viewport={"width": 1440, "height": 900},
                device_scale_factor=1,
                accept_downloads=True,
            )
            page = desktop_ctx.new_page()

            def on_desktop_console(msg) -> None:
                if msg.type != "error":
                    return
                if is_expected_venue_network_error(msg.text):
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
            page.wait_for_selector('[data-testid="mc-60d-stress-line"]', timeout=15000)
            page.evaluate("() => document.fonts.ready")

            # Verify real compiled .wasm binary loaded over HTTP with 200 OK
            if not wasm_responses:
                raise AssertionError("No .wasm binary network response observed in Chromium")
            wasm_url, wasm_status, wasm_bytes = wasm_responses[0]
            if wasm_status != 200 or wasm_bytes < 10_000:
                raise AssertionError(
                    f"Invalid .wasm load: url={wasm_url}, status={wasm_status}, bytes={wasm_bytes}"
                )

            # Verify standalone MonteCarloCard is GONE
            if page.locator('[data-testid="mc-summary-card"]').count() != 0:
                raise AssertionError("Standalone MonteCarloCard must be removed")

            # Verify integrated 60-day stress test line in ResultCard
            stress_en = page.get_by_test_id("mc-60d-stress-line").inner_text().strip()
            if not re.match(
                r"^Over 60 days: \d+% liquidation risk \(10,000 simulations\)$",
                stress_en,
            ):
                raise AssertionError(f"Unexpected EN 60d stress line: {stress_en!r}")

            # Verify methodology accordion collapsed by default
            mc_details_open = page.get_by_test_id("mc-methodology-details").evaluate(
                "el => el.open"
            )
            if mc_details_open:
                raise AssertionError(
                    "Expected ResultCard 'How it's calculated' accordion collapsed by default"
                )

            # Verify desktop sticky input styles
            sticky_styles = page.get_by_test_id("desktop-sticky-input").evaluate(
                "el => { const s = getComputedStyle(el); return { position: s.position, top: s.top, alignSelf: s.alignSelf }; }"
            )
            if (
                sticky_styles["position"] != "sticky"
                or sticky_styles["top"] != "24px"
                or sticky_styles["alignSelf"] != "start"
            ):
                raise AssertionError(
                    f"Desktop sticky input styles invalid: {sticky_styles}"
                )

            # Verify Stage 0 default BTC 5x values stayed intact
            assert page.get_by_test_id("risk-5d-value").inner_text().strip() == "3%"
            assert page.get_by_test_id("risk-20d-value").inner_text().strip() == "20%"
            assert page.get_by_test_id("safe-notional-value").inner_text().strip() == "$606"
            assert page.get_by_test_id("stop-distance-value").inner_text().strip() == "3.3%"

            # Verify per-venue freshness badges & honest snapshot lowest-funding badge
            venue_badges: dict[str, str] = {}
            for venue in ("Pacifica", "Arcus", "Variational", "RISEx"):
                badge = (
                    page.get_by_test_id(f"venue-freshness-{venue.lower()}")
                    .inner_text()
                    .strip()
                )
                venue_badges[venue] = badge
            if venue_badges["RISEx"] != "Old reading":
                raise AssertionError(
                    f"CORS-blocked RISEx must show as an old reading, got {venue_badges['RISEx']!r}"
                )

            # Verify Live badge is toned down (no risk-low-badge class)
            live_venues = [v for v, b in venue_badges.items() if b == "Live"]
            for lv in live_venues:
                cls = (
                    page.get_by_test_id(f"venue-freshness-{lv.lower()}").get_attribute(
                        "class"
                    )
                    or ""
                )
                if "risk-low-badge" in cls:
                    raise AssertionError(
                        f"Live badge for {lv} should be toned down neutral, got {cls!r}"
                    )

            risex_row_en = page.locator('tr[data-venue="RISEx"]').inner_text()
            if (
                page.get_by_test_id("funding-tag-risex").count() != 0
                or "old, from 2026-12-18" not in risex_row_en
            ):
                raise AssertionError(
                    f"Expected unranked, dated RISEx reading in EN, got {risex_row_en!r}"
                )

            # Tabbing into the amount and typing replaces it instead of appending
            page.locator('button[data-dir="SHORT"]').focus()
            page.keyboard.press("Tab")
            page.keyboard.type("8500")
            typed = page.locator("#capital-input").input_value()
            if typed != "8500":
                raise AssertionError(f"Tab then type should replace the amount, got {typed!r}")
            page.locator("#capital-input").fill("1000")
            page.locator("#capital-input").blur()

            updated_at_text = (
                page.get_by_test_id("venues-updated-at").inner_text().strip()
            )
            disclaimer_text = (
                page.get_by_test_id("bottom-source-disclaimer").inner_text().strip()
            )
            share_footer_text = (
                page.get_by_test_id("share-card-footer-source").inner_text().strip()
            )
            if live_venues:
                if not re.match(r"^Updated \d{2}:\d{2} KST$", updated_at_text):
                    raise AssertionError(
                        f"Expected 'Updated HH:MM KST' beside Refresh, got {updated_at_text!r}"
                    )
                if "RISEx snapshot 2026-12-18" not in disclaimer_text:
                    raise AssertionError(
                        f"Expected mixed live + RISEx snapshot disclaimer, got {disclaimer_text!r}"
                    )
                if "RISEx snapshot 2026-12-18" not in share_footer_text:
                    raise AssertionError(
                        f"Expected mixed live + RISEx snapshot ShareCard footer, got {share_footer_text!r}"
                    )

            # Verify ShareCard 60-day stress line replaced indigo monospace WASM line
            share_stress_line = (
                page.get_by_test_id("share-card-stress-line").inner_text().strip()
            )
            if not re.match(
                r"^60-day stress test: \d+% liquidation$", share_stress_line
            ):
                raise AssertionError(
                    f"Unexpected ShareCard stress line: {share_stress_line!r}"
                )
            share_stress_color = page.get_by_test_id("share-card-stress-line").evaluate(
                "el => getComputedStyle(el).color"
            )
            if share_stress_color != "rgb(156, 163, 175)":
                raise AssertionError(
                    f"Expected muted gray #9CA3AF on ShareCard stress line, got {share_stress_color}"
                )

            # Verify Advanced options collapsed by default
            adv_open = page.get_by_test_id("advanced-options").evaluate("el => el.open")
            if adv_open:
                raise AssertionError("Expected Advanced options collapsed by default")

            desktop_out = ARTIFACTS / "stage1-v2-preview-1440.png"
            page.screenshot(path=str(desktop_out), full_page=True)

            # Download dark ShareCard BTC 5x 16:9 (2400x1350)
            with page.expect_download(timeout=20000) as dl_btc_info:
                page.get_by_test_id("save-png-btn").click()
            dl_btc = dl_btc_info.value
            if dl_btc.suggested_filename != "fable-desk-btc-5x.png":
                raise AssertionError(
                    f"Unexpected BTC 16:9 download filename: {dl_btc.suggested_filename}"
                )
            btc_card_path = ARTIFACTS / "stage1-v2-share-card-btc-5x.png"
            dl_btc.save_as(str(btc_card_path))

            # Expand ResultCard "How it's calculated" and inspect MC detail content
            page.locator('[data-testid="mc-methodology-details"] > summary').click()
            mc_badge_text = page.get_by_test_id("mc-elapsed-badge").inner_text().strip()
            m_ms = re.search(r"10,000 paths in ([0-9.]+)ms · Rust WASM", mc_badge_text)
            if not m_ms:
                raise AssertionError(f"Unexpected MC badge text: {mc_badge_text!r}")
            browser_mc_ms = float(m_ms.group(1))

            mc_params_text = page.get_by_test_id("mc-params-line").inner_text().strip()
            if "sigma 62%" not in mc_params_text or "nu=5.0" not in mc_params_text:
                raise AssertionError(
                    f"Expected transparent sigma & nu in MC params line: {mc_params_text!r}"
                )

            mc_5d = page.get_by_test_id("mc-liq-5d").inner_text().strip()
            mc_20d = page.get_by_test_id("mc-liq-20d").inner_text().strip()
            mc_60d = page.get_by_test_id("mc-liq-60d").inner_text().strip()
            mc_tail = page.get_by_test_id("mc-tail-summary").inner_text().strip()
            mc_note = page.get_by_test_id("mc-methodology-note").inner_text().strip()
            if "different methods, so figures differ" not in mc_note:
                raise AssertionError(f"Unexpected methodology note: {mc_note!r}")

            # Verify MC detail tiles use Pretendard sans (not JetBrains Mono)
            mc_tile_font = page.get_by_test_id("mc-liq-60d").evaluate(
                "el => getComputedStyle(el).fontFamily"
            )
            if "JetBrains Mono" in mc_tile_font:
                raise AssertionError(
                    f"MC detail tiles should use Pretendard tabular, got {mc_tile_font!r}"
                )

            # Open Advanced options and verify Vol preset + SOXL transparent vol label
            page.locator('[data-testid="advanced-options"] > summary').click()
            assert (
                page.get_by_test_id("funding-drag-switch").get_attribute("aria-checked")
                == "true"
            )

            mc_20d_default = float(
                page.get_by_test_id("mc-liq-20d").inner_text().strip().rstrip("%")
            )
            page.locator('button[data-vol-preset="high"]').click()
            mc_20d_high = float(
                page.get_by_test_id("mc-liq-20d").inner_text().strip().rstrip("%")
            )
            if mc_20d_high <= mc_20d_default:
                raise AssertionError(
                    f"Expected High vol preset to increase 20d MC liq prob: high={mc_20d_high}% vs default={mc_20d_default}%"
                )

            # Measure steady-state warm browser WASM execution time across asset switches + verify SOXL 1x base label
            page.locator('button[data-vol-preset="default"]').click()
            warm_ms_samples: list[float] = []
            for asset in ("NVDA", "MU", "SOXL", "BTC"):
                page.locator(f'button[data-asset="{asset}"]').click()
                if asset == "SOXL":
                    soxl_mc_params = (
                        page.get_by_test_id("mc-params-line").inner_text().strip()
                    )
                    soxl_input_params = (
                        page.get_by_test_id("vol-preset-params").inner_text().strip()
                    )
                    if "1x base, 3x daily reset" not in soxl_mc_params:
                        raise AssertionError(
                            f"SOXL MC params missing '1x base, 3x daily reset': {soxl_mc_params!r}"
                        )
                    if "1x base, 3x daily reset" not in soxl_input_params:
                        raise AssertionError(
                            f"SOXL input params missing '1x base, 3x daily reset': {soxl_input_params!r}"
                        )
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
            page.wait_for_selector('[data-testid="mc-60d-stress-line"]', timeout=15000)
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
        dims_390_en = read_png_dimensions(mobile_en_out)
        dims_390_ko = read_png_dimensions(mobile_ko_out)
        dims_btc = read_png_dimensions(btc_card_path)
        dims_390_fb = read_png_dimensions(mobile_fallback_out)

        if dims_btc != (2400, 1350):
            raise AssertionError(
                f"BTC 16:9 share card dimensions {dims_btc} != (2400, 1350)"
            )

        print(f"WASM_LOADED: url={wasm_url} status={wasm_status} bytes={wasm_bytes}")
        print(f"BROWSER_MC_INIT_MS: {browser_mc_ms}ms | WARM_SAMPLES_MS: {warm_ms_samples}")
        print(f"BTC_5X_MC: 5d={mc_5d} 20d={mc_20d} 60d={mc_60d} | {mc_tail}")
        print(f"STRESS_EN: {stress_en}")
        print(f"VENUE_BADGES: {venue_badges} | FALLBACK_BADGES: {fallback_badges}")
        print(f"UPDATED_AT: {updated_at_text} | DISCLAIMER: {disclaimer_text}")
        print(f"SHARE_STRESS: {share_stress_line} | SHARE_FOOTER: {share_footer_text}")
        print(f"STICKY_STYLES: {sticky_styles}")
        print(
            f"scrollWidth@390_EN={scroll_width_en} scrollWidth@390_KO={scroll_width_ko} scrollWidth@390_FB={scroll_width_fb}"
        )
        print(f"CORS_AND_FALLBACK_NOTICES: {len(cors_notices)}")
        print(f"stage1-v2-preview-1440.png: {dims_1440[0]}x{dims_1440[1]}")
        print(f"stage1-v2-preview-390-en.png: {dims_390_en[0]}x{dims_390_en[1]}")
        print(f"stage1-v2-preview-390-ko.png: {dims_390_ko[0]}x{dims_390_ko[1]}")
        print(f"stage1-v2-share-card-btc-5x.png: {dims_btc[0]}x{dims_btc[1]}")
        print(f"stage1-v2-preview-390-fallback.png: {dims_390_fb[0]}x{dims_390_fb[1]}")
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
