"""Drives the built page in a real browser and fails on anything a reader would notice.

Runs phone and desktop widths, English and Korean, with the price source reachable and blocked,
and a phone with dark mode on. Screenshots go to artifacts/. Run `npm run build` first.
"""
from __future__ import annotations

import re
import struct
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from playwright.sync_api import Browser, Page, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ARTIFACTS = ROOT / "artifacts"
PREVIEW_PORT = 4173
BASE_URL = f"http://127.0.0.1:{PREVIEW_PORT}"

PRICE_HOST = "mainnet.zklighter.elliot.ai"
VENUE_HOSTS = ("api.pacifica.fi", "api.arcus.xyz", "variational.io", "api.rise.trade")
VENUES = ("pacifica", "arcus", "variational", "risex")
SIZES = {"phone": (390, 844, 2), "desktop": (1440, 900, 1)}

CHANCE = {"en": r"(\d{1,2}%|under 1%|over 99%)", "ko": r"(\d{1,2}%|1% 미만|99% 초과)"}
VERDICT = {
    "en": rf"5x BTC LONG: {CHANCE['en']} chance of liquidation within 7 days \((Low|Medium|High)\)",
    "ko": rf"BTC 5배 롱: 7일 안에 청산될 확률 {CHANCE['ko']} \((낮음|중간|높음)\)",
}
VOLATILITY = {
    "en": r"30-day volatility \d+% a year, measured (\d{4}-\d\d-\d\d \d\d:\d\d) KST",
    "ko": r"30일 변동성 연 \d+%, (\d{4}-\d\d-\d\d \d\d:\d\d) KST 측정",
}
FRESHNESS = {"en": ("Fresh", "Old value"), "ko": ("최신", "지난 값")}
BANNED = re.compile(r"\bsafe|\bbest\b|builder|60-day|20-day|backtest|안전|유리|빌더|60일까지", re.I)


def check(ok: object, message: str) -> None:
    if not ok:
        raise AssertionError(message)


def read_png_dimensions(path: Path) -> tuple[int, int]:
    data = path.read_bytes()
    check(data[:8] == b"\x89PNG\r\n\x1a\n", f"{path.name} is not a valid PNG")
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


class Visit:
    """One browser tab. Collects errors, apart from blocked price and venue requests."""

    def __init__(self, browser: Browser, name: str, size: str, blocked: tuple[str, ...] = (), scheme: str = "light"):
        width, height, scale = SIZES[size]
        self.name, self.width = name, width
        self.errors: list[str] = []
        self.wasm: list[tuple[int, int]] = []
        self.context = browser.new_context(
            viewport={"width": width, "height": height}, device_scale_factor=scale, color_scheme=scheme, accept_downloads=True
        )
        self.page: Page = self.context.new_page()
        self.page.on("console", self._console)
        self.page.on("pageerror", lambda err: self.errors.append(str(err)))
        self.page.on("response", self._response)
        if blocked:
            self.page.route(
                "**/*",
                lambda route: route.abort("failed") if any(h in route.request.url for h in blocked) else route.continue_(),
            )

    def _console(self, msg) -> None:
        text = msg.text.lower()
        network = "failed to load resource" in text or "cors" in text or "err_failed" in text
        if msg.type == "error" and not network:
            self.errors.append(msg.text)

    def _response(self, resp) -> None:
        if ".wasm" in resp.url:
            self.wasm.append((resp.status, len(resp.body())))

    def open(self, query: str = "") -> Page:
        self.page.goto(f"{BASE_URL}/{query}", wait_until="networkidle")
        self.page.wait_for_selector('[data-testid="volatility-line"]', timeout=20000)
        self.page.evaluate("() => document.fonts.ready")
        return self.page

    def text(self, test_id: str) -> str:
        return " ".join(self.page.get_by_test_id(test_id).inner_text().split())

    def basis(self) -> str | None:
        return self.page.get_by_test_id("odds-basis").get_attribute("data-basis")

    def check_fit(self) -> None:
        scroll = self.page.evaluate("() => document.documentElement.scrollWidth")
        check(scroll <= self.width, f"{self.name}: page is {scroll}px wide on a {self.width}px screen")
        cut = self.page.evaluate(
            "() => [...document.querySelectorAll('main table, main h1, main [data-testid$=-value]')]"
            ".filter(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > el.closest('section').getBoundingClientRect().right)"
            ".map(el => el.dataset.testid || el.tagName)"
        )
        check(not cut, f"{self.name}: clipped {cut}")

    def shot(self) -> None:
        path = ARTIFACTS / f"{self.name}.png"
        self.page.screenshot(path=str(path), full_page=True)
        print(f"{path.name}: {'x'.join(map(str, read_png_dimensions(path)))}")

    def close(self) -> None:
        self.context.close()
        check(not self.errors, f"{self.name}: browser errors {self.errors}")


def check_reading(visit: Visit, lang: str, prices_blocked: bool, venues_blocked: bool) -> None:
    page = visit.page
    check(re.fullmatch(VERDICT[lang], visit.text("verdict-line")), f"{visit.name}: verdict {visit.text('verdict-line')!r}")
    for tile in ("chance-24h-value", "chance-7d-value"):
        check(re.fullmatch(CHANCE[lang], visit.text(tile)), f"{visit.name}: {tile} {visit.text(tile)!r}")

    line = visit.text("volatility-line")
    check(re.search(VOLATILITY[lang], line), f"{visit.name}: volatility line {line!r}")
    check(visit.text("volatility-freshness") == FRESHNESS[lang][prices_blocked], f"{visit.name}: freshness {line!r}")
    expected = "oldVolatility" if prices_blocked else "noFunding" if venues_blocked else "tested"
    check(visit.basis() == expected, f"{visit.name}: basis {visit.basis()!r}, expected {expected!r}")

    accuracy = visit.text("accuracy-card")
    for number in ("183,232", "24,975", "24,219", "4,171", "3,240", "2,685", "2,692", "0.16%", "0.70%", "11%", "35%"):
        check(number in accuracy, f"{visit.name}: accuracy section lacks {number}")
    check(accuracy.count("✕") == 7 + 1, f"{visit.name}: expected 7 misses in the table plus the legend")

    body = page.locator("body").inner_text()
    found = BANNED.findall(body)
    check(not found, f"{visit.name}: old wording on the page: {found}")
    old = page.locator('[data-testid^="venue-freshness-"]').all_inner_texts()
    if venues_blocked:
        check(len(set(old)) == 1, f"{visit.name}: blocked venues must all be old, got {old}")
        check(page.locator('[data-testid^="funding-tag-"]').count() == 0, "Old readings must never be ranked")
    check(page.get_by_test_id("funding-tag-risex").count() == 0, "The dated RISEx reading must never be ranked")
    visit.check_fit()
    print(f"{visit.name}: {visit.text('verdict-line')} | 24h {visit.text('chance-24h-value')} | {line} | {visit.basis()}")


def check_controls(visit: Visit) -> None:
    """Everything a reader can change, on the desktop page with live prices."""
    page = visit.page
    check(visit.wasm and visit.wasm[0][0] == 200 and visit.wasm[0][1] > 10_000, f"Compiled engine not loaded: {visit.wasm}")
    sticky = page.get_by_test_id("desktop-sticky-input").evaluate(
        "el => { const s = getComputedStyle(el); return [s.position, s.top, s.alignSelf]; }"
    )
    check(sticky == ["sticky", "24px", "start"], f"Input card is not sticky: {sticky}")
    check(visit.text("stop-size-value") == "$606" and visit.text("stop-distance-value") == "3.3%", "Default position size changed")

    # Tabbing into the amount and typing replaces it instead of appending
    page.locator('button[data-dir="SHORT"]').focus()
    page.keyboard.press("Tab")
    page.keyboard.type("8500")
    check(page.locator("#capital-input").input_value() == "8500", "Tab then type should replace the amount")
    page.locator("#capital-input").fill("1000")
    page.locator("#capital-input").blur()

    with page.expect_download(timeout=20000) as download:
        page.get_by_test_id("save-png-btn").click()
    check(download.value.suggested_filename == "fable-desk-btc-5x.png", "Unexpected share card file name")
    card = ARTIFACTS / "share-card-btc-5x.png"
    download.value.save_as(str(card))
    check(read_png_dimensions(card) == (2400, 1350), "Share card is not 2400x1350")
    check("tested against real past prices" in visit.text("share-card-basis"), "Share card does not say it was tested")
    check("measured 20" in visit.text("share-card-volatility"), "Share card does not date its volatility")

    # What-if volatility and missing funding are never called tested
    for summary in ("mc-methodology-details", "advanced-options"):
        check(not page.get_by_test_id(summary).evaluate("el => el.open"), f"{summary} should start closed")
        page.locator(f'[data-testid="{summary}"] > summary').click()
    page.locator('button[data-asset="NVDA"]').click()
    page.wait_for_selector('[data-testid="volatility-line"]')
    meter = lambda: float(page.get_by_test_id("risk-meter-fill").evaluate("el => el.style.width").rstrip("%"))
    measured = meter()
    page.locator('button[data-vol-choice="wilder"]').click()
    check(meter() > measured and visit.basis() == "whatIf", "A wilder market must raise the chance and say it was not tested")
    page.locator('button[data-vol-choice="calmer"]').click()
    check(meter() < measured and visit.basis() == "whatIf", "A calmer market must lower the chance and say it was not tested")
    page.locator('button[data-vol-choice="measured"]').click()
    page.get_by_test_id("funding-drag-switch").click()
    check(visit.basis() == "noFunding", "Leaving funding out must be said")
    page.get_by_test_id("funding-drag-switch").click()
    page.get_by_test_id("variational-mm-switch").click()
    check(meter() > measured and visit.basis() == "entryMargin", "The entry margin must raise the chance and be named")
    page.get_by_test_id("variational-mm-switch").click()
    check(meter() == measured and visit.basis() == "tested", "Switching back must restore the tested chance")

    for asset in ("MU", "SOXL", "NVDA", "BTC"):
        page.locator(f'button[data-asset="{asset}"]').click()
        page.wait_for_selector('[data-testid="volatility-line"]')
        check(asset in visit.text("verdict-line") and visit.basis() == "tested", f"{asset}: {visit.text('odds-basis')}")
        details = page.get_by_test_id("mc-methodology-details")
        if not details.evaluate("el => el.open"):  # it closes while a new asset loads
            details.locator("summary").click()
        calendar = visit.text("method-calendar")
        check(("next 24 hours carry" in calendar) == (asset != "BTC"), f"{asset} calendar: {calendar!r}")
        print(f"{asset}: {visit.text('verdict-line')} | 24h {visit.text('chance-24h-value')} | {visit.text('volatility-line')} | {visit.text('mc-elapsed-badge')}")

    page.get_by_test_id("refresh-venues-btn").click()
    page.wait_for_function("() => !document.querySelector('[data-testid=\"refresh-venues-btn\"]').disabled", timeout=10000)


def check_share_cards(browser: Browser) -> None:
    """The saved picture must hold everything, down to the last line, for every asset, side and language."""
    for lang in ("en", "ko"):
        visit = Visit(browser, f"share-cards-{lang}", "desktop")
        page = visit.open(f"?asset=BTC&dir=LONG&lev=10&trap=1&lang={lang}")
        for aspect in ("16:9", "4:5"):
            page.get_by_role("button", name=aspect).click()
            for asset in ("BTC", "NVDA", "MU", "SOXL"):
                page.locator(f'button[data-asset="{asset}"]').click()
                page.wait_for_selector('[data-testid="volatility-line"]')
                for direction in ("LONG", "SHORT"):
                    page.locator(f'button[data-dir="{direction}"]').click()
                    room = page.evaluate(
                        """() => {
                            const at = id => document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect();
                            const card = at('share-card-root'), last = at('share-card-footer-source');
                            return Math.min(card.bottom - last.bottom, card.right - last.right);
                        }"""
                    )
                    check(room >= 20, f"{lang} {aspect} {asset} {direction}: share card is cut off ({room:.0f}px left)")
        visit.close()


def run(browser: Browser) -> None:
    for size in SIZES:
        for lang in ("en", "ko"):
            for blocked in (False, True):
                name = f"{size}-{lang}-{'blocked' if blocked else 'live'}"
                visit = Visit(browser, name, size, (PRICE_HOST,) if blocked else ())
                visit.open()
                if lang == "ko":
                    visit.page.get_by_test_id("lang-toggle-btn").click()
                check_reading(visit, lang, prices_blocked=blocked, venues_blocked=False)
                visit.shot()
                if name == "desktop-en-live":
                    check_controls(visit)
                visit.close()

    offline = Visit(browser, "phone-en-all-blocked", "phone", (PRICE_HOST, *VENUE_HOSTS))
    offline.open()
    check_reading(offline, "en", prices_blocked=True, venues_blocked=True)
    check(offline.text("venues-updated-at") == "Snapshot 2026-12-18", "Blocked venues must show the snapshot date")
    offline.shot()
    offline.close()

    # The page has one light theme. A dark-mode phone must get the same readable page.
    dark = Visit(browser, "phone-en-dark-mode", "phone", scheme="dark")
    dark.open("?asset=NVDA&dir=LONG&lev=10&lang=en")
    background = dark.page.evaluate("() => getComputedStyle(document.body).backgroundColor")
    check(background == "rgb(242, 244, 246)", f"Dark mode changed the page background to {background}")
    dark.check_fit()
    dark.shot()
    dark.close()

    # A shared link restores the position, and a very low chance is never an exact number
    linked = Visit(browser, "linked", "desktop")
    linked.open("?asset=SOXL&dir=SHORT&capital=2000&lev=7&risk=2&trap=1&lang=en")
    check(linked.text("verdict-line").startswith("7x SOXL SHORT: "), "Shared link did not restore the position")
    check(linked.basis() == "entryMargin", "Shared link did not restore the entry margin")
    linked.open("?asset=BTC&dir=LONG&lev=2&lang=en")
    check(linked.text("chance-24h-value") == "under 1%", f"2x BTC in 24 hours: {linked.text('chance-24h-value')!r}")
    linked.close()

    check_share_cards(browser)


def main() -> None:
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    server = subprocess.Popen(
        ["node", "node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", str(PREVIEW_PORT), "--strictPort"],
        cwd=str(ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        wait_for_server(BASE_URL)
        with sync_playwright() as p:
            try:
                browser = p.chromium.launch(headless=True)
            except Exception:
                browser = p.chromium.launch(headless=True, channel="chrome")
            run(browser)
            browser.close()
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
