"""Writes REPORT.md, DETAILS.md, chart.png, data/results.json and the page's src/data/calibration.json from saved windows and predictions."""
import json, pathlib
import numpy as np
import pandas as pd
import chart, long_holds, score

HERE = pathlib.Path(__file__).resolve().parent
MARK = {True: "Pass", False: "Fail", None: "Not judged"}


def pct(x, d=1):
    return f"{100 * x:.{d}f}%"


def worst(r):
    return max((abs(100 * (b["predicted"] - b["real"])) for b in r["buckets"] if b["judged"]))


def misses(r):
    j = [b for b in r["buckets"] if b["judged"]]
    return sum(not b["ok"] for b in j), len(j)


def bucket_table(r, unit):
    out = [f"| Bucket | Positions | Separate {unit} | Effective samples | We said | Really happened (95% range) | Within 10 points |", "|---|---|---|---|---|---|---|"]
    for b in r["buckets"]:
        eff = f"{min(b['effective'], b['rows']):,.0f}" if b["effective"] else "n/a"
        ok = ("yes" if b["ok"] else "**no**") + ("" if b["judged"] else f" (not judged, under 30 {unit.split()[-1]})")
        out.append(f"| {b['bucket']} | {b['rows']:,} | {b['weeks']} | {eff} | {pct(b['predicted'])} | {pct(b['real'])} ({pct(b['range'][0])} to {pct(b['range'][1])}) | {ok} |")
    return "\n".join(out)


def block(title, r, book, unit="weeks"):
    m, rival = r["marks"], r["brier"][book]
    g, a = r["gap"][book], r["gap"]["average"]
    lines = [
        f"## {title}: {'PASS' if r['passed'] else 'FAIL'}", "",
        f"{r['first']} to {r['last']}. {r['rows']:,} positions, **{r['weeks']} independent {unit}**, effective sample size about {r['effective']:,.0f}. "
        f"Really liquidated: {pct(r['rate'])} (95% range {pct(r['rate_range'][0])} to {pct(r['rate_range'][1])}).", "",
        f"1. {MARK[m[1]]}. Error score {r['brier'][[k for k in r['brier'] if k.startswith('engine') or k.startswith('textbook')][0]]:.4f}, average rate {r['brier']['average']:.4f}, textbook {rival:.4f}. "
        f"Gap to average {a['diff']:+.4f} ({a['range'][0]:+.4f} to {a['range'][1]:+.4f}). Gap to textbook {g['diff']:+.4f} ({g['range'][0]:+.4f} to {g['range'][1]:+.4f}); minus means the tested model is better.",
        f"2. {MARK[m[2]]}. {misses(r)[0]} of {misses(r)[1]} judged buckets miss; largest miss {worst(r):.1f} points.",
        f"3. {MARK[m[3]]}. Predicted {r['predicted']:,.0f}, real {r['real']:,}: ratio {r['ratio']:.2f} ({r['ratio_range'][0]:.2f} to {r['ratio_range'][1]:.2f}).", "",
        "Other error scores: " + ", ".join(f"{NAMES.get(k, k)} {v:.4f}" for k, v in r["brier"].items() if k not in ("average", book)) + ".", "", bucket_table(r, unit), ""]
    return "\n".join(lines)


NAMES = {"cell average": "average rate per side, leverage and holding time", "textbook": "textbook", "textbook252": "textbook on a 252-day clock",
         "textbookF": "textbook with the same weekday shares", "textbookB": "textbook with the old page's volatility",
         "engineA": "engine as shipped", "engineB": "engine with the old page volatility", "engineF": "engine with the fix", "engineL": "engine"}

t = score.table()
cls = {c: t[t.cls == c] for c in ("crypto", "stocks")}
R = {}
for c, x in cls.items():
    R[f"{c}"] = score.evaluate(x, "engineA", ("textbook", "textbook252"))
    R[f"{c}_book"] = score.evaluate(x, "textbook", ("textbook252",))
    R[f"{c}_page"] = score.evaluate(x[x.engineB.notna()], "engineB", ("textbookB", "textbook"))
    f = score.fixed_table(c)
    R[f"{c}_fix"] = score.evaluate(f, "engineF", ("textbook", "textbookF", "engineA"))
    R[f"{c}_fix_book"] = score.evaluate(f, "textbookF", ("textbook",))
    R[f"{c}_held_as_is"] = score.evaluate(f, "engineA", ("textbook", "textbookF"))
f = score.fixed_table("stocks")
R["stocks_fix_no_sndk"] = score.evaluate(f[f.market != "SNDK"], "engineF", ("textbook", "textbookF"))
R["stocks_no_sndk"] = score.evaluate(cls["stocks"][cls["stocks"].market != "SNDK"], "engineA")

L = long_holds.results(long_holds.scored())
R.update(L)
D20, D60, HOURS = L["crypto_20d"], L["crypto_60d"], L["stocks_other_hours"]

one = cls["stocks"][cls["stocks"].days == 1]
day = one.groupby(pd.to_datetime(one.start).dt.day_name())[["engineA", "textbook", "hit"]].mean()
held = {c: cls[c].groupby("days")[["engineA", "textbook", "hit"]].mean() for c in cls}
low = cls["crypto"][cls["crypto"].engineA < 0.01]
venue = score.venue_check()
weeks7 = pd.read_csv(HERE / "data" / "windows.csv.gz").query("price == 'main' and days == 7")
weeks7["fall"] = 1 - weeks7.low
bad = weeks7.groupby(["cls", "start"]).fall.mean()
bad_c, bad_s = bad["crypto"].nlargest(5), bad["stocks"].nlargest(3)

# The prose below states these outcomes. Stop if the data ever says otherwise.
C, S, F = R["crypto"], R["stocks"], R["stocks_fix"]
assert C["passed"] and R["crypto_book"]["passed"] and not any(S["marks"].values()) and F["passed"] and R["stocks_fix_no_sndk"]["passed"]
assert not R["crypto_page"]["passed"] and not R["stocks_page"]["passed"]

assert not D20["passed"] and D20["marks"][2] and D20["marks"][3] and not D60["passed"] and not D60["marks"][1] and not D60["marks"][2]
assert L["crypto_20d_book"]["passed"] and not L["crypto_60d_book"]["passed"] and HOURS["passed"]

chart.draw([
    ("Crypto: pass", f"10 markets, {C['weeks']} weeks", C["buckets"], R["crypto_book"]["buckets"]),
    ("Stocks as shipped: fail", f"10 markets, {S['weeks']} weeks", S["buckets"], R["stocks_book"]["buckets"]),
    ("Stocks with weekday fix: pass", f"{F['weeks']} held-back weeks, formula gets the fix too", F["buckets"], R["stocks_fix_book"]["buckets"]),
], HERE / "chart.png")

gain = 1 - C["brier"]["engineA"] / C["brier"]["textbook"]
loss = S["brier"]["engineA"] / S["brier"]["textbook"] - 1
sat = day.loc["Saturday"]
closed = one[pd.to_datetime(one.start).dt.weekday >= 5]
weekend = (closed.engineA.sum() - closed.hit.sum()) / (S["predicted"] - S["real"])
fell = weeks7[weeks7.cls == "stocks"].nlargest(1, "fall").iloc[0]
assert fell.market == "SOXL"
report = f"""# Are the liquidation odds right?

**Crypto: pass. Stocks: fail, and pass after one fix.** Measured on {C['rows'] + S['rows']:,} past positions, each given only what was known when it opened.
A position is one market, one start, long or short, at 3x, 5x, 10x or 20x, held for 1 or 7 days.

| Mark, fixed before the test | Crypto, {C['weeks']} weeks | Stocks as they were, {S['weeks']} weeks | Stocks with the fix, {F['weeks']} later weeks |
|---|---|---|---|
| 1. Error below the average rate, and not above the textbook formula | Pass: {C['brier']['engineA']:.4f} against {C['brier']['average']:.4f} and {C['brier']['textbook']:.4f} | Fail: {S['brier']['engineA']:.4f} against {S['brier']['average']:.4f} and {S['brier']['textbook']:.4f} | Pass: {F['brier']['engineF']:.4f} against {F['brier']['average']:.4f} and {F['brier']['textbook']:.4f} |
| 2. Every group of similar odds within 10 points of what happened | Pass: worst {worst(C):.1f} | Fail: {misses(S)[0]} of {misses(S)[1]} miss, worst {worst(S):.1f} | Pass: worst {worst(F):.1f} |
| 3. Total liquidations within 25% | Pass: {round(100*(C['ratio']-1)):+d}% | Fail: {round(100*(S['ratio']-1)):+d}% | Pass: {round(100*(F['ratio']-1)):+d}% |

![Predicted against real](chart.png)

**The old page failed both.** It used volatility typed in by hand, not measured from prices.

**Why stocks failed.** The engine ignored closed markets. For one-day holds from a Saturday it said {pct(sat.engineA, 0)}; {pct(sat.hit)} were liquidated. Weekends made {pct(weekend, 0)} of the excess.

**The fix.** Each weekday gets its own share of the week's risk, measured on earlier prices and judged once on later ones.
The first scoring of the fix **failed** mark 2 by 0.6 points, because an 8-for-1 SNDK stock split had been read as a crash. It passes with the split corrected, and with SNDK left out.

**A free formula does about as well.** The textbook touch probability passes the crypto test too; the engine's error is only {pct(gain)} lower. For stocks the two are level once both get the weekday shares.

**Low odds were too low.** Crypto positions rated under 1% were given {pct(low.engineA.mean(), 2)} on average; {pct(low.hit.mean(), 2)} were liquidated.

**20 and 60 days fail on crypto, so the page no longer shows them.** At 20 days ({D20['weeks']} separate periods) the engine scored {D20['brier']['engineL']:.4f}, just worse than the free formula's {D20['brier']['textbook']:.4f}; that gap is within the noise, but the rule was fixed first. The other two marks passed. When it said {pct(D20['buckets'][0]['predicted'], 0)}, {pct(D20['buckets'][0]['real'], 0)} happened.
At 60 days ({D60['weeks']} periods) it failed two marks: when it said {pct(D60['buckets'][1]['predicted'], 0)}, {pct(D60['buckets'][1]['real'], 0)} happened. Nothing was tuned. Stocks have too little history to test either.

**Any starting hour.** Stock holds that start at 06:00, 12:00 or 18:00 UTC also pass, worst {worst(HOURS):.1f} points.

**Period.** Crypto: 2020 to 2026, including the crashes of March 2020, May 2021 and October 2025. Stocks: 13 months, including a chip slump in November 2026 (SOXL down {pct(fell.fall, 0)} in a week).

**Not verified.** Older margin rules, and US market holidays. Crypto uses Binance's mark price; Lighter's gave the same outcome {pct(venue['agree'])} of the time.

Every table, the method and the corrections: [DETAILS.md](DETAILS.md). Rules: [PROTOCOL.md](PROTOCOL.md), [FIX.md](FIX.md), [PROTOCOL-LONG.md](PROTOCOL-LONG.md). Rebuild: `sh research/calibration/rebuild.sh`.
"""
(HERE / "REPORT.md").write_text(report)

rows = lambda d: "\n".join(f"| {i} | {pct(r.engineA)} | {pct(r.textbook)} | {pct(r.hit)} |" for i, r in d.iterrows())
order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
falls = lambda s: ", ".join(f"{i} ({pct(v, 0)})" for i, v in s.items())
grid = []
for c, x in cls.items():
    g = x.assign(e=(x.engineA - x.hit) ** 2, k=(x.textbook - x.hit) ** 2).groupby(["days", "side", "lev"])[["e", "k"]].mean()
    for (d, side), z in (g.e - g.k).unstack().iterrows():
        grid.append(f"| {c} | {d} | {side} | " + " | ".join(f"{v:+.4f}" for v in z) + " |")
details = f"""# Details: liquidation odds against real prices

Generated by `report.py`. Rules were fixed in [PROTOCOL.md](PROTOCOL.md) and the fix in [FIX.md](FIX.md). Both were committed before their results were seen, in a working branch
that is not public. This folder is a clean copy of it, so this repository's history cannot prove that order for the 1- and 7-day tests.
The 20- and 60-day rules are in [PROTOCOL-LONG.md](PROTOCOL-LONG.md), committed here one commit before their results.
All numbers are measured unless labelled sourced or guess.

{block("Crypto, engine as shipped", C, "textbook")}
{block("Stocks, engine as shipped", S, "textbook")}
{block("Old page volatility, typed in by hand, crypto (BTC only)", R["crypto_page"], "textbookB")}
{block("Old page volatility, typed in by hand, stocks (NVDA, MU, SOXL)", R["stocks_page"], "textbookB")}
The old page's volatilities were typed in around 2026-12-18, so this test lets them see the past. They still fail.

{block("Stocks with the fix, held-back part", F, "textbook")}
{block("Crypto with the fix, held-back part", R["crypto_fix"], "textbook")}
{block("Stocks, engine as shipped, same held-back part", R["stocks_held_as_is"], "textbook")}
{block("The free formula with the same weekday shares, stocks, held-back part", R["stocks_fix_book"], "textbook")}
{block("Crypto, 20 days", D20, "textbook", "20-day periods")}
{block("Crypto, 60 days", D60, "textbook", "60-day periods")}
The textbook alone: passes at 20 days (error {L['crypto_20d_book']['brier']['textbook']:.4f}, worst bucket {worst(L['crypto_20d_book']):.1f} points) and fails mark 2 at 60 days (worst bucket {worst(L['crypto_60d_book']):.1f} points).

Both totals are right within 2%, but the odds are too low when they look low. At 60 days they are no better than an average rate per side and leverage.
At 20 days the gap to the textbook is within the noise, but the rule was fixed first, so it counts as a failure.
Nothing was tuned. The page dropped both numbers, for every asset, together with the 60-day loss figures that came from the same run.

{block("Stocks with the fix, holds that start at 06:00, 12:00 and 18:00 UTC, held-back part", HOURS, "textbook")}
## Where the error sits

Stocks, one-day holds by starting day (UTC). Saturday and Sunday starts make {pct(weekend, 0)} of all excess predicted liquidations:

| Start | We said | Textbook | Really happened |
|---|---|---|---|
{rows(day.loc[order])}

By days held:

| | We said | Textbook | Really happened |
|---|---|---|---|
{rows(held['crypto'].rename(index=lambda d: f'Crypto, {d} day(s)'))}
{rows(held['stocks'].rename(index=lambda d: f'Stocks, {d} day(s)'))}

Engine error score minus textbook error score. Minus means the engine is better:

| Class | Days | Side | 3x | 5x | 10x | 20x |
|---|---|---|---|---|---|---|
{chr(10).join(grid)}

The textbook alone, crypto: {'passes' if R['crypto_book']['passed'] else 'fails'} all marks (ratio {R['crypto_book']['ratio']:.2f}, worst bucket {worst(R['crypto_book']):.1f} points).
The textbook alone, stocks: fails mark 2 only (ratio {R['stocks_book']['ratio']:.2f}, worst bucket {worst(R['stocks_book']):.1f} points), so it does better than the engine there.

**Low odds are understated.** Crypto positions we rated under 1%: {len(low):,}. We said {pct(low.engineA.mean(), 2)} on average; {pct(low.hit.mean(), 2)} were liquidated. The 10-point mark cannot see this, but a reader who takes "under 1%" as "safe" would be misled.

## Prices used, and what they can miss

- Crypto: Binance USDT perpetual mark price, 1-minute high and low, {C['first']} to 2026-12-21. Checked against Lighter's own mark price on {venue['windows']:,} positions from {venue['first']}: same outcome {pct(venue['agree'], 2)} of the time ({venue['binance']:,} against {venue['lighter']:,} liquidations).
- The page measures BTC volatility from Lighter, the test measured it from Binance. Over {venue['btcVolGap']['windows']} BTC windows that have both, the 30-day values differ by {pct(venue['btcVolGap']['median'], 2)} in the middle case and {pct(venue['btcVolGap']['worst'], 1)} at worst (of the value itself).
- Stocks: Lighter's own mark price since each perp was listed, from {S['first']}. SNDK uses Binance's.
- They can miss a mark price that moved and came back between two samples, venue outages, forced deleveraging, and accounts that share margin between positions.
- Crypto weeks with the largest average fall: {falls(bad_c)}. Stock weeks: {falls(bad_s)}. Those stock weeks were a chip slump: SOXL fell {pct(fell.fall, 0)} in one of them. On Lighter's mark price QQQ was at most 19% and SPY 12% below its peak in the period (checked once online, not in the saved data).
- Liquidation rule (sourced, Lighter docs "Liquidations & LLP", saved copy read 2026-12-23): account value below maintenance margin times mark price.
- Window counts and dropped windows per market: `data/coverage.txt`.

## Does the page use the tested recipe

`src/__tests__/calibrationGate.test.ts` runs with every web test and before every release. It feeds past hourly prices to the page's own price, volatility, calendar and engine code, and compares the chances with the scored predictions on 736 past positions (BTC, NVDA, MU, SOXL). They must match within sampling noise. The same check rejects the old typed-in volatility. `gate_fixture.py` writes its data.

The page differs from the test in one input. It uses the marked live funding rate; the test used the average rate of the 24 hours before the start.

## Corrections made after results were first seen

1. **SNDK stock split.** SNDK split 8 for 1 on 2026-11-20 (sourced: [SEC 8-K](https://www.sec.gov/Archives/edgar/data/0002023554/000162828026068243/sndk-20261029.htm)); the mark price went from 736.99 to 92.12 in one minute. The first scoring read that as a crash. It changed 3 outcome flags and 34 volatility inputs, all SNDK.
   - Stocks as shipped, before: error 0.0792 against textbook 0.0754, ratio 1.32, fail on all marks. After: fail on all marks.
   - Fix on held-back stocks, before: error 0.0740, ratio 1.04, **failed mark 2** because the 80-90% bucket said 85.2% and 74.6% happened. After: passes. With SNDK left out completely: {'passes' if R['stocks_fix_no_sndk']['passed'] else 'fails'} (ratio {R['stocks_fix_no_sndk']['ratio']:.2f}, worst bucket {worst(R['stocks_fix_no_sndk']):.1f} points). The fix itself was not changed.
   - `FIX.md` was written before this correction, so its weekday figures differ slightly from the tables here.
2. **Old-page rival.** The first scoring gave the textbook trailing volatility. The protocol says the same volatility, so it now gets the page's. BTC then passes mark 1 and still fails mark 2.

## Limits

- Markets were picked by today's volume, so past winners are over-represented.
- Margin rules are today's. Older ones were not found.
- One week counts as one sample. Volatility errors can last longer than a week, so ranges use blocks of 4 weeks.
- {F['weeks']} held-back weeks is a short test for the stock fix. It contains a chip slump but no single-day market crash.
- US market holidays are not in the calendar. A 1-day hold over one gets a normal weekday's share, which is too much.
- Stocks were not tested at 20 and 60 days: 13 months hold too few separate periods.
- DRAM ETF was excluded as Korea-linked: 45 to 49% Samsung and SK Hynix (sourced: [StockAnalysis](https://stockanalysis.com/etf/dram/holdings/), [Nasdaq](https://nasdaq.com/articles/meet-roundhill-etf-26-its-assets-parked-micron-technology-stock)).
- The engine's short-side distance divides by `1 - m`; the venue's rule divides by `1 + m`. The effect is small and was left in, since the engine had to stay unmodified.

## Rebuild

- `sh research/calibration/rebuild.sh` rebuilds everything here offline from `data/`, after re-asking the engine for 400 saved rows.
- `sh research/calibration/rebuild.sh --engine` asks for all of them again.
- From nothing: `fetch.py` per market, `prepare.py`, `weekday_share.py`, `long_holds.py prepare`, then `rebuild.sh --engine`.
"""
(HERE / "DETAILS.md").write_text(details)

# What the page shows in "How accurate is this?", and the shares its stock calendar uses.
p1 = lambda x: round(100 * x, 1)
series = lambda r: dict(positions=r["rows"], samples=r["weeks"], first=r["first"], last=r["last"], said=round(r["predicted"]), happened=r["real"],
                        groups=[dict(said=p1(b["predicted"]), happened=p1(b["real"]), miss=not b["ok"], judged=b["judged"]) for b in r["buckets"]])
page = dict(
    note="Written by research/calibration/report.py. Do not edit by hand.",
    stockWeekdayShare=long_holds.SHARE,
    crypto=series(C), stocksBefore=series(S), stocksNow=series(F), crypto20d=series(D20), crypto60d=series(D60),
    oldPage={c: dict(zip(("missed", "judged"), misses(R[f"{c}_page"]))) for c in cls},
    under1=dict(said=round(100 * low.engineA.mean(), 2), happened=round(100 * low.hit.mean(), 2)))
(HERE.parents[1] / "src" / "data" / "calibration.json").write_text(json.dumps(page, indent=1) + "\n")
(HERE / "data" / "results.json").write_text(json.dumps(R, indent=1, default=float) + "\n")
print("REPORT.md words:", len(report.split()), "| crypto", "PASS" if C["passed"] else "FAIL", "| stocks", "PASS" if S["passed"] else "FAIL", "| stocks fixed, held back", "PASS" if F["passed"] else "FAIL")
