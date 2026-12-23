"""Drives the built page in a real browser and fails on anything a reader would notice.

Runs phone and desktop widths, English and Korean, with the price source reachable and blocked, a phone with
dark mode on, narrow phones, and pages on set dates: an ordinary Tuesday, Christmas Day, New Year's Eve, two Sunday
evenings and a Friday evening. On a set date the
price source still answers with real prices, moved in time. Screenshots go to artifacts/. Run `npm run build` first.
"""
from __future__ import annotations

import json
import re
import struct
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit

from playwright.sync_api import Browser, Page, Route, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ARTIFACTS = ROOT / "artifacts"
PREVIEW_PORT = 4173
BASE_URL = f"http://127.0.0.1:{PREVIEW_PORT}"

PRICE_HOST = "mainnet.zklighter.elliot.ai"
VENUE_HOSTS = ("api.pacifica.fi", "api.arcus.xyz", "variational.io", "api.rise.trade")
VENUES = ("pacifica", "arcus", "variational", "risex")
SIZES = {"phone": (390, 844, 2), "desktop": (1440, 900, 1)}

ORDINARY_TUESDAY = "2026-12-08T10:20"
CHRISTMAS_DAY = "2026-12-25T03:20"
NEW_YEARS_EVE = "2026-12-31T12:20"
SUNDAY_EVENING = "2026-12-13T18:20"
SUNDAY_BEFORE_NEW_YEAR = "2026-12-27T16:20"
FRIDAY_EVENING = "2026-12-11T17:20"
NARROW_WIDTHS = (360, 375, 390)

# A plain number from 10 to 89, or one of the printed ranges
CHANCE = {
    "en": r"([1-7]\d%|80%|under 10%|5 to 15%|5 to 20%|10 to 30%|over 75%)",
    "ko": r"([1-7]\d%|80%|10% 미만|5~15%|5~20%|10~30%|75% 이상)",
}
VERDICT = {
    "en": rf"5x BTC LONG: {CHANCE['en']} chance of liquidation within 7 days",
    "ko": rf"BTC 5배 롱: 7일 안에 청산될 확률 {CHANCE['ko']}",
}
VOLATILITY = {
    "en": r"30-day volatility \d+% a year, measured (\d{4}-\d\d-\d\d \d\d:\d\d) KST",
    "ko": r"30일 변동성 연 \d+%, (\d{4}-\d\d-\d\d \d\d:\d\d) KST 측정",
}
FRESHNESS = {"en": ("Fresh", "Old value"), "ko": ("최신", "지난 값")}
BANNED = re.compile(
    r"\bsafe|\bbest\b|builder|60-day|20-day|backtest|every miss|\((low|medium|high)\)|안전|유리|빌더|60일까지|\((낮음|중간|높음)\)", re.I
)
PAGE_DATA = json.loads((ROOT / "src/data/calibration.json").read_text())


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

    def __init__(
        self, browser: Browser, name: str, size: str, blocked: tuple[str, ...] = (), scheme: str = "light", at: str | None = None
    ):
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
        if at:
            self._set_date(datetime.fromisoformat(at).replace(tzinfo=timezone.utc))

    def _set_date(self, when: datetime) -> None:
        """Opens the page at `when`, with real prices moved by a whole number of hours to end there."""
        shift_ms = (int(when.timestamp()) // 3600 - int(time.time()) // 3600) * 3_600_000

        def answer(route: Route) -> None:
            url = urlsplit(route.request.url)
            query = {k: str(int(v) - shift_ms) if k.endswith("_timestamp") else v for k, v in parse_qsl(url.query)}
            response = route.fetch(url=f"{url.scheme}://{url.netloc}{url.path}?{urlencode(query)}")
            body = response.json()
            for candle in body.get("c", []):
                candle["t"] += shift_ms
            route.fulfill(status=response.status, json=body)

        self.answer = answer
        self.page.clock.set_fixed_time(when)
        self.page.route("**/markPriceCandles*", answer)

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
        self.check_tables()

    def check_tables(self) -> None:
        """A table can run past the padding of its own box, or scroll inside it, while the page still fits."""
        wide = self.page.evaluate(
            "() => [...document.querySelectorAll('main table')].map(table => {"
            " const box = table.parentElement, style = getComputedStyle(box);"
            " const room = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);"
            " return [table.closest('section').dataset.testid ?? 'venues', table.getBoundingClientRect().width, room, box.scrollWidth, box.clientWidth];"
            "}).filter(([, width, room, scroll, client]) => width > room + 0.5 || scroll > client)"
        )
        check(not wide, f"{self.name}: table, width, room, scroll width, box width: {wide} on a {self.width}px screen")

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

    note = {"en": r"In our test, [\d.]+% of similar positions in 10 coins|too few similar|Not tested", "ko": r"코인 10종의 비슷한 포지션 중 [\d.]+%|너무 적어|검증하지 않"}
    for tile in ("chance-24h-value-note", "chance-7d-value-note"):
        check(re.search(note[lang], visit.text(tile)), f"{visit.name}: {tile} {visit.text(tile)!r}")
    check("1.2%" in visit.text("margin-line"), f"{visit.name}: the headline must name its margin: {visit.text('margin-line')!r}")
    for venue in VENUES:
        odds = visit.text(f"venue-odds-{venue}")
        check(len(re.findall(CHANCE[lang], odds)) == 2, f"{visit.name}: {venue} must show its own two chances, got {odds!r}")

    accuracy = visit.text("accuracy-card")
    groups = [PAGE_DATA[key] for key in ("crypto", "stocksBefore", "stocksNow")]
    counts = [n for g in groups for n in (g["said"], g["happened"])] + [groups[0]["positions"] + groups[1]["positions"]]
    for number in counts:
        check(f"{number:,}" in accuracy, f"{visit.name}: accuracy section lacks {number:,}")
    misses = sum(g["miss"] for group in groups for g in group["groups"])
    check(misses == 7 and accuracy.count("✕") == misses + 1, f"{visit.name}: expected {misses} misses in the table plus the legend")
    check(page.locator("[data-low-row]").count() == 6, f"{visit.name}: the low chances must be split by group and holding time")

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
    """Everything a reader can change, on the desktop page on an ordinary Tuesday."""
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
    page.locator("#capital-input").fill("1.2.3")
    check(page.get_by_test_id("capital-hint").is_visible(), "An unreadable amount must be pointed out")
    page.locator("#capital-input").fill("1000")
    page.locator("#capital-input").blur()

    with page.expect_download(timeout=20000) as download:
        page.get_by_test_id("save-png-btn").click()
    check(download.value.suggested_filename == "fable-desk-btc-5x.png", "Unexpected share card file name")
    card = ARTIFACTS / "share-card-btc-5x.png"
    download.value.save_as(str(card))
    check(read_png_dimensions(card) == (2400, 1350), "Share card is not 2400x1350")
    check("tested against real past prices" in visit.text("share-card-basis"), "Share card does not say it was tested")
    check("1.2%" in visit.text("share-card-margin"), "Share card does not name its margin")
    check("measured 20" in visit.text("share-card-volatility"), "Share card does not date its volatility")

    # What-if volatility and missing funding are never called tested. At 10x, where whole numbers are printed
    visit.open("?asset=NVDA&lev=10&lang=en")
    for summary in ("mc-methodology-details", "advanced-options"):
        check(not page.get_by_test_id(summary).evaluate("el => el.open"), f"{summary} should start closed")
        page.locator(f'[data-testid="{summary}"] > summary').click()
    meter = lambda: float(page.get_by_test_id("risk-meter-to").evaluate("el => el.style.width").rstrip("%"))
    measured = meter()
    page.locator('button[data-vol-choice="wilder"]').click()
    check(meter() > measured and visit.basis() == "whatIf", "A wilder market must raise the chance and say it was not tested")

    # The page, the saved picture and the copied link show the same what-if number
    page.get_by_test_id("copy-link-btn").click()
    page.wait_for_function("() => navigator.clipboard.readText().then(t => t.includes('vol=wilder'))")
    headline = visit.text("verdict-line")
    check(headline.rsplit(": ", 1)[1].split(" chance")[0] in visit.text("share-card-root"), "The picture shows another number")
    copied = page.context.new_page()
    copied.clock.set_fixed_time(datetime.fromisoformat(ORDINARY_TUESDAY).replace(tzinfo=timezone.utc))
    copied.route("**/markPriceCandles*", visit.answer)
    copied.goto(page.evaluate("() => navigator.clipboard.readText()"), wait_until="networkidle")
    copied.wait_for_selector('[data-testid="volatility-line"]', timeout=20000)
    check(" ".join(copied.get_by_test_id("verdict-line").inner_text().split()) == headline, "The copied link shows another number")
    copied.close()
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


def check_dates(browser: Browser) -> None:
    """Holding times that the engine's weekday calendar gets wrong are marked beside the number."""
    marked = "A number with an orange note under it does not count as tested."
    cases = {
        "christmas": (CHRISTMAS_DAY, "US market holiday (Dec 25): this number is too high.", "(Dec 25 and Jan 1): this number may be too high."),
        "new-years-eve": (NEW_YEARS_EVE, "US market holiday (Jan 1) in this time: this number is not tested.", "may be slightly high"),
        "sunday": (SUNDAY_EVENING, "this number came out too low in our test.", "positions in 10 stocks and ETFs were liquidated."),
        "sunday-before-new-year": (SUNDAY_BEFORE_NEW_YEAR, "this number came out too low in our test.", "US market holiday inside (Jan 1)"),
    }
    for name, (at, day_note, week_note) in cases.items():
        visit = Visit(browser, f"phone-en-{name}", "phone", at=at)
        visit.open("?asset=NVDA&lev=10&lang=en")
        check(visit.basis() == "marked", f"{name}: basis {visit.basis()!r}")
        check(day_note in visit.text("chance-24h-value-note"), f"{name}: {visit.text('chance-24h-value-note')!r}")
        check(week_note in visit.text("chance-7d-value-note"), f"{name}: {visit.text('chance-7d-value-note')!r}")
        check(visit.text("odds-basis").startswith(marked), f"{name}: summary {visit.text('odds-basis')!r}")
        gap_note = visit.text("venue-gap-note")
        check(gap_note.startswith("The 24-hour chances here were not tested."), f"{name}: venue note {gap_note!r}")
        check("not count as tested" in visit.text("share-card-basis"), f"{name}: the share card calls it tested")
        visit.check_fit()
        visit.shot()
        visit.page.locator('button[data-asset="BTC"]').click()
        visit.page.wait_for_function("() => document.querySelector('[data-testid=\"verdict-line\"]').textContent.includes('BTC')")
        check(visit.basis() == "tested", f"{name}: BTC has no market hours, got {visit.basis()!r}")
        visit.close()

    # A setting that was never tested must not be described with a test result, whatever the hour
    untested = {"en": ("Not tested with these settings.", r"in our test"), "ko": ("이 설정은 검증하지 않았습니다.", r"나오는 숫자|나온 숫자")}
    for lang, (first, claim) in untested.items():
        visit = Visit(browser, f"phone-{lang}-friday-calmer", "phone", at=FRIDAY_EVENING)
        visit.open(f"?asset=SOXL&lev=10&vol=calmer&lang={lang}")
        for tile in ("chance-24h-value-note", "chance-7d-value-note"):
            check(visit.text(tile).startswith(first), f"{visit.name}: {tile} {visit.text(tile)!r}")
        for place in ("chance-24h-value-note", "chance-7d-value-note", "odds-basis", "venue-gap-note"):
            check(not re.search(claim, visit.text(place), re.I), f"{visit.name}: {place} {visit.text(place)!r}")
        card = visit.page.get_by_test_id("share-card-root").text_content()
        check(first in card and not re.search(claim, card, re.I), f"{visit.name}: share card {card!r}")
        visit.check_fit()
        visit.shot()
        visit.close()


def check_narrow(browser: Browser) -> None:
    """On small phones every column of both tables must be on screen, without scrolling inside the table."""
    for lang in ("en", "ko"):
        for blocked in ((), VENUE_HOSTS):
            visit = Visit(browser, f"narrow-{lang}{'-old-rates' if blocked else ''}", "phone", blocked)
            visit.open(f"?lev=10&lang={lang}")
            for asset in ("BTC", "NVDA", "MU", "SOXL"):
                visit.page.locator(f'button[data-asset="{asset}"]').click()
                visit.page.wait_for_function(f"() => document.querySelector('[data-testid=\"verdict-line\"]').textContent.includes('{asset}')")
                for visit.width in NARROW_WIDTHS:
                    visit.page.set_viewport_size({"width": visit.width, "height": 800})
                    visit.check_tables()
            visit.close()


def check_share_cards(browser: Browser) -> None:
    """The saved picture must hold everything, down to the last line, for every asset, side and language.

    On Christmas Day with an untested margin, because the stock cards then carry the longest notes.
    """
    for lang in ("en", "ko"):
        visit = Visit(browser, f"share-cards-{lang}", "desktop", at=CHRISTMAS_DAY)
        page = visit.open(f"?asset=BTC&dir=LONG&lev=20&trap=1&lang={lang}")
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
                    lines = page.get_by_test_id("share-card-headline").evaluate("el => el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight)")
                    check(lines < 1.5, f"{lang} {aspect} {asset} {direction}: the headline of the share card wraps")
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
                visit.close()

    controls = Visit(browser, "controls", "desktop", at=ORDINARY_TUESDAY)
    controls.context.grant_permissions(["clipboard-read", "clipboard-write"])
    controls.open()
    check_controls(controls)
    controls.close()
    check_dates(browser)
    check_narrow(browser)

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
    linked = Visit(browser, "linked", "desktop", at=ORDINARY_TUESDAY)
    linked.open("?asset=SOXL&dir=SHORT&capital=2000&lev=7&risk=2&trap=1&lang=en")
    check(linked.text("verdict-line").startswith("7x SOXL SHORT: "), "Shared link did not restore the position")
    check(linked.basis() == "entryMargin", "Shared link did not restore the entry margin")
    linked.open("?asset=BTC&dir=LONG&lev=2&lang=en")
    check(linked.text("chance-24h-value") == "under 10%", f"2x BTC in 24 hours: {linked.text('chance-24h-value')!r}")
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
