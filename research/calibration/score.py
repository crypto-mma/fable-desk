"""Scoring used by report.py. Follows PROTOCOL.md."""
import json, pathlib
import numpy as np
import pandas as pd
from scipy.special import ndtr

from predict import PAGE

HERE = pathlib.Path(__file__).resolve().parent
MARKETS = json.loads((HERE / "markets.json").read_text())["markets"]
LEVERAGES = (3, 5, 10, 20)
EDGES = np.linspace(0, 1, 11)
DRAWS, BLOCK, MIN_WEEKS = 2000, 4, 30
TENTHS = [round(x / 10, 1) for x in range(1, 11)]
SPLIT = [0, 0.01, 0.05] + TENTHS   # the groups the page's accuracy table uses; 0-10% is cut in three because it hid a miss
PRINTED = [0, 0.05] + TENTHS       # the groups for which the page chooses between a range and a plain number
MIN_HITS = 10
# US market holidays inside the stock test (sourced: nyse.com/trade/hours-calendars).
HOLIDAYS = ("2025-11-27", "2025-12-25", "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03",
            "2026-05-25", "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26")


def textbook(vol, years, lev, mm, side):
    """Chance that a driftless geometric Brownian motion touches the liquidation price."""
    long = side == "long"
    level = np.where(long, (1 - 1 / lev) / (1 - mm), (1 + 1 / lev) / (1 + mm))
    b = np.abs(np.log(level))
    drift = np.where(long, 1, -1) * -0.5 * vol**2      # towards the barrier is negative
    s = vol * np.sqrt(years)
    return ndtr((-b - drift * years) / s) + np.exp(-2 * drift * b / vol**2) * ndtr((-b + drift * years) / s)


def table(price="main"):
    """One row per market, start, holding time, side and leverage, with outcome and every prediction."""
    w = pd.read_csv(HERE / "data" / "windows.csv.gz")
    w = w[w.price == price]
    keep = ["market", "cls", "start", "days", "funding_apr", "vol_1d", "vol_7d", "vol_30d", "vol_90d"]
    parts = []
    for side in ("long", "short"):
        for lev in LEVERAGES:
            t = w[keep].assign(side=side, lev=lev, hit=w[f"{side}_{lev}"])
            parts.append(t[t.hit.notna()])
    t = pd.concat(parts, ignore_index=True)
    p = pd.read_csv(HERE / "data" / "predictions.csv.gz")
    for arm in ("A", "B"):
        a = p[p.arm == arm].drop(columns="arm").rename(columns={"p1": "p1" + arm, "p7": "p7" + arm})
        t = t.merge(a, on=["market", "start", "side", "lev"], how="left")
        t["engine" + arm] = np.where(t.days == 1, t["p1" + arm], t["p7" + arm])
    t = t.drop(columns=["p1A", "p7A", "p1B", "p7B"])
    t["mm"] = t.market.map({k: m["mmf"] for k, m in MARKETS.items()})
    t["textbook"] = textbook(t.vol_30d, t.days / 365, t.lev, t.mm, t.side)
    trading = np.where(t.days == 1, 1, 5) / 252
    t["textbook252"] = np.where(t.cls == "stocks", textbook(t.vol_30d, trading, t.lev, t.mm, t.side), t.textbook)
    page = t.market.map({k: v[0] * (3 if v[2] else 1) for k, v in PAGE.items()})
    t["textbookB"] = textbook(page, t.days / 365, t.lev, t.mm, t.side)
    day = pd.to_datetime(t.start)
    t["week"] = ((day - pd.Timestamp("2019-12-30")).dt.days // 7).astype(int)
    return t


def draws(weeks, seed=1, block=BLOCK):
    """Circular block bootstrap: how many times each week is used in each draw."""
    n = len(weeks)
    rng = np.random.default_rng(seed)
    starts = rng.integers(0, n, (DRAWS, int(np.ceil(n / block))))
    idx = ((starts[:, :, None] + np.arange(block)) % n).reshape(DRAWS, -1)[:, :n]
    use = np.zeros((DRAWS, n))
    np.add.at(use, (np.arange(DRAWS)[:, None], idx), 1)
    return use


def evaluate(t, model, rivals=("textbook",), block=BLOCK):
    """Scores one class for one model. All ranges are 95%, weeks kept whole. rivals[0] is the textbook of mark 1."""
    t = t[t[model].notna()]
    weeks = np.arange(t.week.min(), t.week.max() + 1)
    wk = (t.week - weeks[0]).to_numpy()
    use = draws(weeks, block=block)
    y, p = t.hit.to_numpy(float), t[model].to_numpy(float)
    by_week = lambda v: np.bincount(wk, v, len(weeks))
    n = by_week(np.ones(len(t)))
    total = use @ n
    rng95 = lambda v: [float(x) for x in np.nanpercentile(v, [2.5, 97.5])]

    rate = y.mean()
    boot_rate = use @ by_week(y) / total
    brier = {model: np.mean((p - y) ** 2), "average": rate * (1 - rate)}
    boot = {model: use @ by_week((p - y) ** 2) / total, "average": boot_rate * (1 - boot_rate)}
    cell = t.groupby(["side", "lev", "days"]).hit.transform("mean").to_numpy()
    for name, q in [("cell average", cell)] + [(r, t[r].to_numpy(float)) for r in rivals]:
        brier[name] = np.mean((q - y) ** 2)
        boot[name] = use @ by_week((q - y) ** 2) / total

    where = np.minimum((p * 10).astype(int), 9)
    buckets = []
    for k in range(10):
        m = where == k
        if not m.any():
            continue
        nb, yb = np.bincount(wk[m], minlength=len(weeks)), np.bincount(wk[m], y[m], len(weeks))
        with np.errstate(invalid="ignore", divide="ignore"):
            boots = (use @ yb) / (use @ nb)
        seen, real, said = int((nb > 0).sum()), y[m].mean(), p[m].mean()
        var = np.nanvar(boots)
        buckets.append(dict(bucket=f"{k*10}-{k*10+10}%", rows=int(m.sum()), weeks=seen, predicted=said, real=real,
                            range=rng95(boots), effective=real * (1 - real) / var if var > 0 else None,
                            judged=seen >= MIN_WEEKS, ok=bool(abs(real - said) <= 0.10)))
    ratio = p.sum() / y.sum()
    judged = [b for b in buckets if b["judged"]]
    marks = {
        1: bool(brier[model] < brier["average"] and brier[model] <= brier[rivals[0]]),
        2: all(b["ok"] for b in judged) if judged else None,
        3: bool(0.75 <= ratio <= 1.25),
    }
    return dict(
        rows=len(t), weeks=len(weeks), first=t.start.min(), last=t.start.max(), rate=rate, rate_range=rng95(boot_rate),
        effective=rate * (1 - rate) / boot_rate.var(), brier={k: float(v) for k, v in brier.items()},
        gap={k: dict(diff=float(brier[model] - brier[k]), range=rng95(boot[model] - boot[k])) for k in brier if k != model},
        predicted=float(p.sum()), real=int(y.sum()), ratio=float(ratio), ratio_range=rng95((use @ by_week(p)) / (use @ by_week(y))),
        buckets=buckets, marks=marks, passed=all(marks.values()) if None not in marks.values() else False)


def by_hold(t, model, edges=SPLIT):
    """Said and happened per holding time. This split was made after the results were seen, so it judges nothing.

    enough: at least 30 separate weeks and 10 liquidations. low: the whole 95% range lies above what we said.
    """
    weeks = np.arange(t.week.min(), t.week.max() + 1)
    use = draws(weeks)
    out = {}
    for days, x in t.groupby("days"):
        out[int(days)] = groups = []
        for start, end in zip(edges, edges[1:]):
            g = x[(x[model] >= start) & ((x[model] < end) | (end == 1))]
            if g.empty:
                continue
            wk = (g.week - weeks[0]).to_numpy()
            n, y = np.bincount(wk, minlength=len(weeks)), np.bincount(wk, g.hit.to_numpy(float), len(weeks))
            with np.errstate(invalid="ignore", divide="ignore"):
                spread = [float(v) for v in np.nanpercentile((use @ y) / (use @ n), [2.5, 97.5])]
            said, hits, seen = float(g[model].mean()), int(g.hit.sum()), int((n > 0).sum())
            groups.append(dict(start=start, end=end, rows=len(g), weeks=seen, hits=hits, predicted=said, real=hits / len(g), range=spread,
                               enough=seen >= MIN_WEEKS and hits >= MIN_HITS, low=spread[0] > said))
    return out


def over_holiday(t):
    """True where a hold covers a US market holiday."""
    start, days = pd.to_datetime(t.start), pd.to_timedelta(t.days, unit="D")
    return np.logical_or.reduce([(start <= d) & (d < start + days) for d in pd.to_datetime(list(HOLIDAYS))])


def fixed_table(cls):
    """Held-back windows with the repaired engine and the textbook given the same weekday shares."""
    share = json.loads((HERE / "data" / "weekday_share.json").read_text())[cls]
    f = pd.read_csv(HERE / "data" / f"predictions_fix_{cls}.csv.gz")
    t = table().merge(f, on=["market", "start", "days", "side", "lev"])
    part = np.where(t.days == 1, pd.to_datetime(t.start).dt.weekday.map(dict(enumerate(share))), 1.0)
    t["textbookF"] = textbook(t.vol_30d, 7 / 365 * part, t.lev, t.mm, t.side)
    return t


def venue_check():
    """Do Binance and Lighter mark prices give the same crypto outcomes, and the same BTC volatility, over the same windows?"""
    a, b = table("main"), table("lighter")
    key = ["market", "start", "days", "side", "lev"]
    j = a[a.cls == "crypto"][key + ["hit"]].merge(b[key + ["hit"]], on=key, suffixes=("_binance", "_lighter"))
    btc = [x[x.market == "BTC"].drop_duplicates(key[:3]).set_index(key[:3]).vol_30d for x in (a, b)]
    gap = (btc[1] / btc[0] - 1).abs().dropna()
    return dict(windows=len(j), first=j.start.min(), last=j.start.max(), agree=float((j.hit_binance == j.hit_lighter).mean()),
                binance=int(j.hit_binance.sum()), lighter=int(j.hit_lighter.sum()),
                btcVolGap=dict(windows=len(gap), median=float(gap.median()), worst=float(gap.max())))
