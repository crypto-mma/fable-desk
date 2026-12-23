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
PAGE_STOCKS = ("NVDA", "MU", "SOXL")
H = {"crypto": score.by_hold(cls["crypto"], "engineA"), "stocksBefore": score.by_hold(cls["stocks"], "engineA"), "stocksNow": score.by_hold(f, "engineF"),
     "pageStocks": score.by_hold(f[f.market.isin(PAGE_STOCKS)], "engineF")}
other = long_holds.scored().query("cls == 'stocks'")
HOLD = {0: "both", 1: "24 hours", 7: "7 days"}  # 0: both holding times in one group, where one alone is too small
PRINTED = {
    "BTC": ("crypto", score.by_hold(cls["crypto"][cls["crypto"].market == "BTC"], "engineA", score.PRINTED)),
    "10 coins": ("crypto", score.by_hold(cls["crypto"], "engineA", score.PRINTED)),
    "NVDA, MU and SOXL": ("stocks", score.by_hold(f[f.market.isin(PAGE_STOCKS)], "engineF", score.PRINTED)),
    "10 stocks and ETFs": ("stocks", score.by_hold(f, "engineF", score.PRINTED)),
    "10 stocks and ETFs, starts at 06:00, 12:00 and 18:00": ("stocks", score.by_hold(other, "engineL", score.PRINTED)),
    "NVDA alone": ("stocks", score.by_hold(f[f.market == "NVDA"].assign(days=0), "engineF", score.PRINTED)),
    "10 stocks and ETFs, starts on Monday 00:00": ("stocks", score.by_hold(f[(f.days == 1) & (pd.to_datetime(f.start).dt.weekday == 0)], "engineF", score.PRINTED)),
}
ranges = json.loads((HERE.parents[1] / "src" / "data" / "printedRanges.json").read_text())


def printed(kind, g):
    """The range the page prints for a group, or None where it prints the whole number."""
    return next((r["print"] for r in ranges[kind] if r["from"] <= round(100 * g["start"]) and round(100 * g["end"]) <= r["below"]), None)


# The rule for ranges: what happened lies inside, for every group large enough to judge. A plain number must not be clearly too low.
for who, (kind, holds) in PRINTED.items():
    for d, groups in holds.items():
        for g in groups:
            if g["enough"]:
                r = printed(kind, g)
                assert r[0] <= 100 * g["real"] <= r[1] if r else not g["low"], ("printed range misses", who, d, g)

ASSET = {k: score.evaluate(cls["crypto"][cls["crypto"].market == k], "engineA") for k in ("BTC",)}
ASSET.update({k: score.evaluate(f[f.market == k], "engineF") for k in PAGE_STOCKS})
ASSET["NVDA, MU and SOXL"] = score.evaluate(f[f.market.isin(PAGE_STOCKS)], "engineF")
asset_miss = [(k, b) for k, r in ASSET.items() for b in r["buckets"] if b["judged"] and not b["ok"]]

# 24-hour stock holds by weekday and hour of the start. Held-back part.
clock = pd.concat([f[f.days == 1].assign(p=lambda x: x.engineF), other[other.days == 1].assign(p=lambda x: x.engineL)])[["start", "week", "p", "hit"]]
at = pd.to_datetime(clock.start, format="ISO8601")
clock["day"], clock["hour"], clock["group"] = at.dt.day_name(), at.dt.hour, np.minimum((clock.p * 10).astype(int), 9)
by_clock = clock.groupby(["day", "hour"])[["p", "hit"]].mean()
cells = clock.groupby(["day", "hour", "group"]).agg(p=("p", "mean"), hit=("hit", "mean"), rows=("hit", "size"), weeks=("week", "nunique")).reset_index()
cells = cells[cells.weeks >= score.MIN_WEEKS]
clock_miss = cells[(cells.p - cells.hit).abs() > 0.10]
evening = lambda day: clock_miss[(clock_miss.day == day) & (clock_miss.hour == 18)].iloc[0]
SUN, FRI = evening("Sunday"), evening("Friday")
low_sunday = lambda lo, hi: clock[(clock.day == "Sunday") & (clock.hour == 18) & (clock.p >= lo) & (clock.p < hi)].hit.mean()
one_day = cls["crypto"][cls["crypto"].days == 1]
coin_day = {k: x.groupby(pd.to_datetime(x.start).dt.day_name())[["engineA", "hit"]].mean() for k, x in (("BTC", one_day[one_day.market == "BTC"]), ("10 coins", one_day))}
off = {d: x.groupby(score.over_holiday(x))[["engineF", "hit"]].mean() for d, x in f.groupby("days")}
off_n = int(score.over_holiday(f[f.days == 1]).sum())
closed_days = [pd.Timestamp(d) for d in score.HOLIDAYS if d >= f.start.min()]
near_holiday = {h: clock[at.isin([d + pd.Timedelta(hours=h) for d in closed_days])][["p", "hit"]].mean() for h in range(-24, 24, 6)}
btc_day = one_day[one_day.market == "BTC"].assign(day=lambda x: pd.to_datetime(x.start).dt.day_name())
btc_low = {lo: btc_day[(btc_day.engineA >= lo / 100) & (btc_day.engineA < 2 * lo / 100)].groupby("day")[["engineA", "hit"]].mean() for lo in (5, 10)}
off_old = one[score.over_holiday(one)]
venue = score.venue_check()
weeks7 = pd.read_csv(HERE / "data" / "windows.csv.gz").query("price == 'main' and days == 7")
weeks7["fall"] = 1 - weeks7.low
bad = weeks7.groupby(["cls", "start"]).fall.mean()
bad_c, bad_s = bad["crypto"].nlargest(5), bad["stocks"].nlargest(3)

NVDA_MISS = dict(asset_miss)["NVDA"]

# The prose below states these outcomes. Stop if the data ever says otherwise.
C, S, F = R["crypto"], R["stocks"], R["stocks_fix"]
assert C["passed"] and R["crypto_book"]["passed"] and not any(S["marks"].values()) and F["passed"] and R["stocks_fix_no_sndk"]["passed"]
assert not R["crypto_page"]["passed"] and not R["stocks_page"]["passed"]

assert not D20["passed"] and D20["marks"][2] and D20["marks"][3] and not D60["passed"] and not D60["marks"][1] and not D60["marks"][2]
too_low = lambda c: [(d, g["start"]) for d in (1, 7) for g in H[c][d] if g["low"]]
assert too_low("crypto") == [(1, 0), (1, 0.01), (7, 0), (7, 0.01), (7, 0.05)] and too_low("stocksNow") == [(1, 0), (1, 0.1)]
assert [(k, b["bucket"]) for k, b in asset_miss] == [("BTC", "70-80%"), ("NVDA", "10-20%")]
assert SUN.hit > SUN.p and FRI.hit < FRI.p
assert all(near_holiday[h].p > 2 * near_holiday[h].hit for h in (0, 6, 12)) and all(abs(near_holiday[h].p - near_holiday[h].hit) < 0.02 for h in (-24, -18, -12)) and abs(off[7].loc[True, "engineF"] - off[7].loc[True, "hit"]) < 0.02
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
name = lambda g: f"under {round(100 * g['end'])}%" if g["start"] == 0 else f"{round(100 * g['start'])} to {round(100 * g['end']) - 1}%" if g["end"] < 1 else "90% or more"
cell = lambda g: f"{pct(g['predicted'])} → " + ((f"**{pct(g['real'])}**" if g["low"] else pct(g["real"])) if g["enough"] else f"too few ({g['hits']})")
low_rows = "\n".join(f"| {name(H['crypto'][1][i])} | " + " | ".join(cell(H[c][d][i]) for c in ("crypto", "stocksNow") for d in (1, 7)) + " |" for i in range(4))
said_as = lambda r: f"under {r[1]}%" if r[0] == 0 else f"over {r[0]}%" if r[1] == 100 else f"{r[0]} to {r[1]}%"
range_rows = "\n".join(f"| {who} | {HOLD[d]} | {name(g)} | {said_as(printed(kind, g))} | {pct(g['predicted'])} | {pct(g['real'])} ({pct(g['range'][0])} to {pct(g['range'][1])}) | {g['rows']:,} | {g['weeks']} |{'' if g['enough'] else ' too small to judge'} |"
                       for who, (kind, holds) in PRINTED.items() for d in holds for g in holds[d] if printed(kind, g))
asset_rows = "\n".join(f"| {k} | {r['first']} | {r['rows']:,} | {r['weeks']} | {r['predicted']:,.0f} | {r['real']:,} | {list(r['brier'].values())[0]:.4f} | {r['brier']['textbook']:.4f} | "
                       + ("none" if not misses(r)[0] else "; ".join(f"**{b['bucket']}: said {pct(b['predicted'])}, {pct(b['real'])} happened** ({b['rows']} positions, {b['weeks']} weeks)" for j, b in asset_miss if j == k)) + " |" for k, r in ASSET.items())
split_rows = lambda c: "\n".join(f"| {'24 hours' if d == 1 else '7 days'} | {name(g)} | {g['rows']:,} | {g['weeks']} | {g['hits']:,} | {pct(g['predicted'])} | {pct(g['real'])} ({pct(g['range'][0])} to {pct(g['range'][1])}) | "
                                  + ("**too low**" if g["low"] else "") + ("" if g["enough"] else " too small to quote") + " |" for d in (1, 7) for g in H[c][d])
report = f"""# Are the liquidation odds right?

**Crypto: pass. Stocks: fail, and pass after one fix.** Measured on {C['rows'] + S['rows']:,} past positions, each given only what was known when it opened.
A position is one market, one start, long or short, at 3x, 5x, 10x or 20x, held for 1 or 7 days.

| Mark, fixed before the test | Crypto, {C['weeks']} weeks | Stocks as they were, {S['weeks']} weeks | Stocks with the fix, {F['weeks']} later weeks |
|---|---|---|---|
| 1. Error below the average rate, and not above the textbook formula | Pass: {C['brier']['engineA']:.4f} against {C['brier']['average']:.4f} and {C['brier']['textbook']:.4f} | Fail: {S['brier']['engineA']:.4f} against {S['brier']['average']:.4f} and {S['brier']['textbook']:.4f} | Pass: {F['brier']['engineF']:.4f} against {F['brier']['average']:.4f} and {F['brier']['textbook']:.4f} |
| 2. Every group of similar odds within 10 points of what happened | Pass: worst {worst(C):.1f} | Fail: {misses(S)[0]} of {misses(S)[1]} miss, worst {worst(S):.1f} | Pass: worst {worst(F):.1f} |
| 3. Total liquidations within 25% | Pass: {round(100*(C['ratio']-1)):+d}% | Fail: {round(100*(S['ratio']-1)):+d}% | Pass: {round(100*(F['ratio']-1)):+d}% |

The marks and the fix were written before their results, in a branch that is not public. This repository's history cannot prove that order.

![Predicted against real](chart.png)

**The old page failed both.** It used volatility typed in by hand, not measured from prices.

**Why stocks failed.** The engine ignored closed markets. For one-day holds from a Saturday it said {pct(sat.engineA, 0)}; {pct(sat.hit)} were liquidated. Weekends made {pct(weekend, 0)} of the excess.

**The fix.** Each weekday gets its own share of the week's risk, measured on earlier prices and judged on later ones. The first scoring **failed** mark 2 by 0.6 points, because an 8-for-1 SNDK stock split had been read as a crash. Corrected, it passes, also without SNDK.
It was scored once more after the engine's distance to liquidation for shorts was corrected. Every verdict stayed the same.

**A free formula does about as well.** The textbook touch probability passes the crypto test too; the engine's error is only {pct(gain)} lower. For stocks the two are level once both get the weekday shares.

**Low odds are too low.** The 10-point mark cannot see this. Said → happened:

| We said | Crypto, 24 hours | Crypto, 7 days | Stocks with the fix, 24 hours | Stocks with the fix, 7 days |
|---|---|---|---|---|
{low_rows}

Bold: the whole 95% range lies above what we said. "Too few": under {score.MIN_HITS} liquidations or 30 weeks. We made this split after seeing the results.
The engine was not tuned. For these odds the page prints a range that holds what happened, such as "under 10%" or "5 to 20%". The ranges were also chosen after the results, so they passed no test.

**20 and 60 days fail on crypto, so the page no longer shows them.** At 20 days ({D20['weeks']} separate periods) the engine scored {D20['brier']['engineL']:.4f}, just worse than the free formula's {D20['brier']['textbook']:.4f}; that gap is within the noise, but the rule was fixed first. The other two marks passed. Its low odds were too low too: {pct(D20['buckets'][0]['predicted'], 0)} said, {pct(D20['buckets'][0]['real'], 0)} happened.
At 60 days ({D60['weeks']} periods) it failed two marks: when it said {pct(D60['buckets'][1]['predicted'], 0)}, {pct(D60['buckets'][1]['real'], 0)} happened. Nothing was tuned. Stocks have too little history to test either.

**Not at every starting hour.** Stock holds that start at 06:00, 12:00 or 18:00 UTC pass when all weekdays are pooled, worst {worst(HOURS):.1f} points. Two evenings alone do not.
At 18:00 on Sunday one group said {pct(SUN.p)} and {pct(SUN.hit)} happened; on Friday one said {pct(FRI.p)} and {pct(FRI.hit)} happened. The page does not call the 24-hour stock number tested on Friday from 16:00 or Sunday from 15:00 UTC.

**Period.** Crypto: 2020 to 2026, including the crashes of March 2020, May 2021 and October 2025. Stocks: 13 months, including a chip slump in November 2026 (SOXL down {pct(fell.fall, 0)} in a week).

**US market holidays are not in the model.** For 24-hour stock holds that start at 00:00 UTC on the holiday we said {pct(off[1].loc[True, 'engineF'])} and {pct(off[1].loc[True, 'hit'])} happened (5 holidays, too few to correct for). Starts on the trading day before were about right. The page marks both.

**Not verified.** Older margin rules, and margins other than Lighter's. Crypto uses Binance's mark price; Lighter's gave the same outcome {pct(venue['agree'])} of the time.

Every table, the method and the corrections: [DETAILS.md](DETAILS.md). Rules: [PROTOCOL.md](PROTOCOL.md), [FIX.md](FIX.md), [PROTOCOL-LONG.md](PROTOCOL-LONG.md). Next test: [PROTOCOL-HOURS.md](PROTOCOL-HOURS.md). Data sources and licence: [DATA-NOTICE.md](DATA-NOTICE.md). Rebuild: `sh research/calibration/rebuild.sh`.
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
HOURS_SEEN = (0, 6, 12, 18)
clock_rows = "\n".join(f"| {d} | " + " | ".join(f"{pct(by_clock.loc[(d, h), 'p'])} → {pct(by_clock.loc[(d, h), 'hit'])}" for h in HOURS_SEEN) + " |" for d in order)
clock_miss_rows = "\n".join(f"| {r.day} {r.hour:02d}:00 | {10 * r.group}-{10 * r.group + 10}% | {pct(r.p)} | {pct(r.hit)} | {r.rows} | {r.weeks} |"
                            for r in clock_miss.assign(o=clock_miss.day.map(order.index)).sort_values(["o", "hour", "group"]).itertuples())
btc_rows = "\n".join(f"| {d} | " + " | ".join(f"{pct(x.loc[d, 'engineA'])} → {pct(x.loc[d, 'hit'])}" for x in btc_low.values()) + " |" for d in order)
holiday_rows = "\n".join(f"| {'the day before' if h < 0 else 'the holiday'}, {h % 24:02d}:00 UTC | {pct(x.p)} | {pct(x.hit)} |" for h, x in near_holiday.items())
coin_rows = "\n".join(f"| {d} | " + " | ".join(f"{pct(x.loc[d, 'engineA'])} → {pct(x.loc[d, 'hit'])}" for x in coin_day.values()) + " |" for d in order)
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

Coins, one-day holds by starting day (UTC), said → happened. The page counts every day the same; Saturdays were quieter than that, and BTC Mondays busier:

| Start | BTC | 10 coins |
|---|---|---|
{coin_rows}

The same for BTC, only where we said 5 to 9% and 10 to 19%. The page prints "5 to 15%" for the first group; Mondays and Tuesdays alone were just above it:

| Start | 5 to 9% | 10 to 19% |
|---|---|---|
{btc_rows}

Engine error score minus textbook error score. Minus means the engine is better:

| Class | Days | Side | 3x | 5x | 10x | 20x |
|---|---|---|---|---|---|---|
{chr(10).join(grid)}

The textbook alone, crypto: {'passes' if R['crypto_book']['passed'] else 'fails'} all marks (ratio {R['crypto_book']['ratio']:.2f}, worst bucket {worst(R['crypto_book']):.1f} points).
The textbook alone, stocks: fails mark 2 only (ratio {R['stocks_book']['ratio']:.2f}, worst bucket {worst(R['stocks_book']):.1f} points), so it does better than the engine there.

## The page's own four assets

The marks were fixed for whole classes, not for one asset. These lines apply the same rule to each asset alone. The stock lines are the held-back part, with the fix.
Two judged groups miss: BTC at 70 to 80% was too high, on the cautious side. NVDA at 10 to 20% was too low. The page prints "10 to 30%" there, which holds it; the accuracy section names the miss.

| Asset | From | Positions | Weeks | Said | Happened | Error | Textbook error | Judged groups that miss |
|---|---|---|---|---|---|---|---|---|
{asset_rows}

## 24-hour stock holds, by weekday and hour of the start

The engine spreads a day's share of the risk evenly over its 24 hours. The market does not: by Sunday evening UTC the next 24 hours hold almost all of Monday's session, and after Friday's close almost nothing is left.
Said → happened, held-back part with the fix:

| Start (UTC) | 00:00 | 06:00 | 12:00 | 18:00 |
|---|---|---|---|---|
{clock_rows}

Cut this finely, {len(cells)} groups were seen in at least {score.MIN_WEEKS} weeks and {len(clock_miss)} of them are more than 10 points off:

| Start (UTC) | We said | Said on average | Really happened | Positions | Weeks |
|---|---|---|---|---|---|
{clock_miss_rows}

So many small groups give some misses by chance. The two evenings are different: the cause is known, and a reviewer's own back-test found the same direction over 13 months. Its code is not in this repository. Counting only positions where the engine said 5 to 60%, starts on Friday from 16:00 were up to 11 points too high and on Sunday from 15:00 up to 13 points too low. The other 151 hours of the week were within 10 points, 35 of them more than 5 points off. Too low among those: Friday 11:00 to 13:00, Monday 00:00 to 01:00 and Sunday 00:00 to 01:00 UTC.
The page therefore does not call the 24-hour number tested on Friday from 16:00 and on Sunday from 15:00 until the end of that UTC day, and says which way it is off. The share was not changed: all prices so far have been looked at, so nothing is left to judge a new one on. The next test is written in [PROTOCOL-HOURS.md](PROTOCOL-HOURS.md).

## Ranges printed on the page

For low and very high odds the page prints a range, not the engine's number. **The ranges were chosen after the results were seen, so they are a safeguard, not a passed test.** Rule: what happened must lie inside, for every group seen in at least {score.MIN_WEEKS} weeks with {score.MIN_HITS} liquidations.
`report.py` and `src/__tests__/printedRanges.test.ts` stop if new data or a changed range breaks it. Where the page prints a whole number, they stop if that number is clearly too low.

| Positions | Hold | Engine says | Page prints | Said on average | Really happened (95% range) | Positions | Weeks | |
|---|---|---|---|---|---|---|---|---|
{range_rows}

**One range does not hold on Sunday evening.** For 24-hour stock holds from Sunday 18:00 UTC, {pct(low_sunday(.05, .1), 1)} happened where the page prints "5 to 20%". Where it prints "under 10%" and "10 to 30%", {pct(low_sunday(0, .05), 1)} and {pct(low_sunday(.1, .2), 1)} happened. In those hours the page says beside the number that it is too low.
"Over 75%" starts at 80% because of coins held for 24 hours: where the engine said 80 to 89%, {pct(H['crypto'][1][10]['real'])} happened, so "over 80%" would be false there. BTC alone reached 80% too rarely to judge, so its range rests on the other coins.
A range can start below the plain number just before it: 79%, then "over 75%". That does not mean less risk, and the page says so.

## Said and happened, by holding time

This split was made **after** the results were seen, because the 0-10% group above hides a miss: it mixes holding times and most of its positions sit under 1%. It judges nothing and nothing was tuned with it.
"Too low" means that the whole 95% range (blocks of 4 weeks) lies above what we said. The page quotes a rate only from at least 30 separate weeks and {score.MIN_HITS} liquidations; the other rows are marked.
A reader who takes a low number as "safe" would be misled, so the page prints a range instead, with the rate that happened under it.

Crypto:

| Hold | We said | Positions | Separate weeks | Liquidated | Said on average | Really happened (95% range) | |
|---|---|---|---|---|---|---|---|
{split_rows("crypto")}

Stocks with the fix, held-back part:

| Hold | We said | Positions | Separate weeks | Liquidated | Said on average | Really happened (95% range) | |
|---|---|---|---|---|---|---|---|
{split_rows("stocksNow")}

Stocks, engine as shipped:

| Hold | We said | Positions | Separate weeks | Liquidated | Said on average | Really happened (95% range) | |
|---|---|---|---|---|---|---|---|
{split_rows("stocksBefore")}

## US market holidays

The calendar knows weekdays only, so a holiday gets a normal weekday's share. Held-back stock positions with the fix:

| Hold | We said | Really happened |
|---|---|---|
| 24 hours, from 00:00 UTC on the holiday (5 holidays, {off_n} positions) | {pct(off[1].loc[True, 'engineF'])} | {pct(off[1].loc[True, 'hit'])} |
| 24 hours, all others | {pct(off[1].loc[False, 'engineF'])} | {pct(off[1].loc[False, 'hit'])} |
| 7 days, with a holiday inside | {pct(off[7].loc[True, 'engineF'])} | {pct(off[7].loc[True, 'hit'])} |
| 7 days, all others | {pct(off[7].loc[False, 'engineF'])} | {pct(off[7].loc[False, 'hit'])} |

The engine as shipped shows the same over all {len(score.HOLIDAYS)} holidays: {pct(off_old.engineA.mean())} said, {pct(off_old.hit.mean())} happened. Five holidays are too few to measure a share for them, so none was added.

Other starting hours, 24-hour holds near the same 5 holidays ({off_n} positions in each line):

| Start | We said | Really happened |
|---|---|---|
{holiday_rows}

The number is too high when no trading session lies inside the 24 hours. That is always so for a start between 21:00 UTC the day before and 13:00 UTC on the holiday, and the page says "too high" only then. When the holiday is next to a weekend the closed stretch is longer, and the page does not use that: it only says that the number is not tested. A start on the trading day before holds most of a normal session, and there the number was about right.
The page marks every 24-hour stock hold that touches the holiday's UTC day and does not call it tested. For 7 days it names every holiday inside. Early closes are not marked. Holiday dates (sourced): [NYSE](https://www.nyse.com/trade/hours-calendars).

## Prices used, and what they can miss

- Crypto: Binance USDT perpetual mark price, 1-minute high and low, {C['first']} to 2026-12-21. Checked against Lighter's own mark price on {venue['windows']:,} positions from {venue['first']}: same outcome {pct(venue['agree'], 2)} of the time ({venue['binance']:,} against {venue['lighter']:,} liquidations).
- The page measures BTC volatility from Lighter, the test measured it from Binance. Over {venue['btcVolGap']['windows']} BTC windows that have both, the 30-day values differ by {pct(venue['btcVolGap']['median'], 2)} in the middle case and {pct(venue['btcVolGap']['worst'], 1)} at worst (of the value itself).
- Stocks: Lighter's own mark price since each perp was listed, from {S['first']}. SNDK uses Binance's.
- They can miss a mark price that moved and came back between two samples, venue outages, forced deleveraging, and accounts that share margin between positions.
- Crypto weeks with the largest average fall: {falls(bad_c)}. Stock weeks: {falls(bad_s)}. Those stock weeks were a chip slump: SOXL fell {pct(fell.fall, 0)} in one of them. On Lighter's mark price QQQ was at most 19% and SPY 12% below its peak in the period (checked once online, not in the saved data).
- Liquidation rule (sourced, Lighter docs "Liquidations & LLP", saved copy read 2026-12-23): account value below maintenance margin times mark price.
- Window counts and dropped windows per market: `data/coverage.txt`.

## Does the page use the tested recipe

`src/__tests__/calibrationGate.test.ts` runs with every web test and before every release. It takes 736 past positions (BTC, NVDA, MU, SOXL), feeds the page's own price, volatility, calendar and engine code an artificial price path with each position's tested volatility, and compares the chances with the scored predictions. They must match within sampling noise. The same check rejects the old typed-in volatility. `gate_fixture.py` writes its data; it holds no market prices.

The page differs from the test in one input. It uses one venue's live funding rate; the test used the average rate of the 24 hours before the start.

Stock funding is charged per trading day, in the test and on the page: a 24-hour hold pays 1/252 of the yearly rate, not 1/365, so 45% more than it should. It was left as tested. At a funding rate of -135% a year it moves a 20x SOXL short by about 1 point.

## Corrections made after results were first seen

1. **SNDK stock split.** SNDK split 8 for 1 on 2026-11-20 (sourced: [SEC 8-K](https://www.sec.gov/Archives/edgar/data/0002023554/000162828026068243/sndk-20261029.htm)); the mark price went from 736.99 to 92.12 in one minute. The first scoring read that as a crash. It changed 3 outcome flags and 34 volatility inputs, all SNDK.
   - Stocks as shipped, before: error 0.0792 against textbook 0.0754, ratio 1.32, fail on all marks. After: fail on all marks.
   - Fix on held-back stocks, before: error 0.0740, ratio 1.04, **failed mark 2** because the 80-90% bucket said 85.2% and 74.6% happened. After: passes. With SNDK left out completely: {'passes' if R['stocks_fix_no_sndk']['passed'] else 'fails'} (ratio {R['stocks_fix_no_sndk']['ratio']:.2f}, worst bucket {worst(R['stocks_fix_no_sndk']):.1f} points). The fix itself was not changed.
   - `FIX.md` was written before this correction, so its weekday figures differ slightly from the tables here.
2. **Old-page rival.** The first scoring gave the textbook trailing volatility. The protocol says the same volatility, so it now gets the page's. BTC then passes mark 1 and still fails mark 2.

3. **Short distance.** The engine measured a short's distance to liquidation as `(1/L - m) / (1 - m)`. The venue's rule, used for the outcomes from the start, is `(1/L - m) / (1 + m)`. So shorts had too much room and their odds were too low: by up to 4 points on the page's assets, and by up to 13 points on LIT, whose margin of 12% was the highest in the test.
   The engine was corrected on 2026-12-24 and all short predictions were asked again with the same seeds. Long predictions did not change. No result went from pass to fail or back:

   | Test | Error before → after | Said before → after | Happened | Worst judged group before → after |
   |---|---|---|---|---|
   | Crypto | 0.0832 → {C['brier']['engineA']:.4f} | 24,975 → {C['predicted']:,.0f} | {C['real']:,} | 6.6 → {worst(C):.1f} |
   | Stocks as shipped | 0.0760 → {S['brier']['engineA']:.4f} | 4,171 → {S['predicted']:,.0f} | {S['real']:,} | 15.9 → {worst(S):.1f} |
   | Stocks with the fix | 0.0708 → {F['brier']['engineF']:.4f} | 2,685 → {F['predicted']:,.0f} | {F['real']:,} | 5.8 → {worst(F):.1f} |
   | Stocks, other hours | 0.0707 → {HOURS['brier']['engineL']:.4f} | 8,202 → {HOURS['predicted']:,.0f} | {HOURS['real']:,} | 4.2 → {worst(HOURS):.1f} |
   | Crypto, 20 days | 0.1735 → {D20['brier']['engineL']:.4f} | 3,280 → {D20['predicted']:,.0f} | {D20['real']:,} | 7.1 → {worst(D20):.1f} |
   | Crypto, 60 days | 0.1903 → {D60['brier']['engineL']:.4f} | 1,437 → {D60['predicted']:,.0f} | {D60['real']:,} | 20.2 → {worst(D60):.1f} |

## Limits

- Markets were picked by today's volume, so past winners are over-represented.
- Margin rules are today's. Older ones were not found.
- One week counts as one sample. Volatility errors can last longer than a week, so ranges use blocks of 4 weeks.
- {F['weeks']} held-back weeks is a short test for the stock fix. It contains a chip slump but no single-day market crash.
- US market holidays, early closes and the hours of a trading day are not in the calendar, see above. The page marks holidays but not early closes.
- Only Lighter's maintenance margins were tested. The page's venue table uses the same engine with each venue's own margin; those chances were not compared with past prices.
- Stocks were not tested at 20 and 60 days: 13 months hold too few separate periods.
- DRAM ETF was excluded as Korea-linked: 45 to 49% Samsung and SK Hynix (sourced: [StockAnalysis](https://stockanalysis.com/etf/dram/holdings/), [Nasdaq](https://nasdaq.com/articles/meet-roundhill-etf-26-its-assets-parked-micron-technology-stock)).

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
by_hold = lambda c: {d: [dict({"from": round(100 * g["start"])}, said=p1(g["predicted"]), happened=p1(g["real"]), enough=g["enough"], low=g["low"]) for g in H[c][d]] for d in (1, 7)}
page = dict(
    note="Written by research/calibration/report.py. Do not edit by hand.",
    stockWeekdayShare=long_holds.SHARE,
    crypto=series(C), stocksBefore=series(S), stocksNow=series(F), crypto20d=series(D20), crypto60d=series(D60),
    oldPage={c: dict(zip(("missed", "judged"), misses(R[f"{c}_page"]))) for c in cls},
    nvda10to19=dict(said=p1(NVDA_MISS["predicted"]), happened=p1(NVDA_MISS["real"]), positions=NVDA_MISS["rows"]),
    byHold={c: by_hold(c) for c in H})
(HERE.parents[1] / "src" / "data" / "calibration.json").write_text(json.dumps(page, indent=1) + "\n")
(HERE / "data" / "results.json").write_text(json.dumps(dict(R, by_hold=H, printed={who: holds for who, (_, holds) in PRINTED.items()}), indent=1, default=float) + "\n")
assert all([round(100 * g["start"]) for g in H[c][d]] == [0, 1, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90] for c in H for d in (1, 7))  # the page looks groups up by position
print("REPORT.md words:", len(report.split()), "| crypto", "PASS" if C["passed"] else "FAIL", "| stocks", "PASS" if S["passed"] else "FAIL", "| stocks fixed, held back", "PASS" if F["passed"] else "FAIL")
