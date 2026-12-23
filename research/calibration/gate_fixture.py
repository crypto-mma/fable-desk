"""Artificial prices and tested predictions for the page's own test, src/__tests__/calibrationGate.test.ts.

The test feeds the page's code an artificial hourly price path, as if Lighter had sent it, and compares its chances
with the predictions scored here. The path is random numbers from a fixed seed, stretched to each position's tested
volatility. It holds no market prices.
Positions: every page asset, late 2026, every 8th day (so every weekday comes up), every second Monday for
7-day holds, and for stocks some holds that start at other hours. Long and short, every leverage tested.
"""
import datetime as dt, json, pathlib
import numpy as np
import pandas as pd
from prepare import trailing_vol

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parents[1] / "src" / "__tests__" / "fixtures" / "calibrationGate.json"
ASSETS = ("BTC", "NVDA", "MU", "SOXL")
ms = lambda day: int(dt.datetime.fromisoformat(day).replace(tzinfo=dt.UTC).timestamp() * 1000)
DAYS = pd.date_range("2026-10-01", "2026-12-20", freq="8D").strftime("%Y-%m-%d").tolist()
MONDAYS = pd.date_range("2026-10-05", "2026-12-14", freq="14D").strftime("%Y-%m-%d").tolist()
HOURS = [f"{d}T{h}" for d, h in zip(pd.date_range("2026-10-02", "2026-12-18", freq="11D").strftime("%Y-%m-%d"), ["06:00", "12:00", "18:00"] * 9)]
KEYS = ["market", "start", "days", "side", "lev"]
BEFORE, AFTER = 800, 3  # hours served before a position opens, and after it, which the page must not use


def artificial_path():
    """Log prices whose trailing 30-day volatility at hour BEFORE is exactly 1, by the test's own measure."""
    rng = np.random.default_rng(20261224)
    moves = rng.standard_t(4, BEFORE + AFTER) * (0.4 + 1.2 * (rng.random(BEFORE + AFTER) < 0.3))
    outside = np.r_[:BEFORE - 721, BEFORE:BEFORE + AFTER]  # large, so a window of the wrong length or place fails
    moves[outside] *= 4
    path = pd.Series(np.cumsum(moves))
    path[rng.choice(np.arange(BEFORE - 719, BEFORE - 1), 9, replace=False)] = np.nan  # hours the source skipped
    path = path / trailing_vol(np.exp(path))(BEFORE, 30)
    path = (path - path.iloc[BEFORE - 1]).round(6)
    assert abs(trailing_vol(np.exp(path))(BEFORE, 30) - 1) < 1e-5
    return [None if np.isnan(v) else v for v in path]


def tested():
    """The engine answers behind DETAILS.md: arm A for BTC, the fixed recipe for stocks."""
    a = pd.read_csv(HERE / "data" / "predictions.csv.gz")
    a = a[(a.arm == "A") & (a.market == "BTC")]
    btc = pd.concat([a.assign(days=1, p=a.p1), a.assign(days=7, p=a.p7)])[KEYS + ["p"]]
    fix = pd.read_csv(HERE / "data" / "predictions_fix_stocks.csv.gz").rename(columns={"engineF": "p"})
    long = pd.read_csv(HERE / "data" / "predictions_long.csv.gz").rename(columns={"engineL": "p"})
    return pd.concat([btc, fix[KEYS + ["p"]], long[long.start.isin(HOURS)][KEYS + ["p"]]])


w = pd.concat([pd.read_csv(HERE / "data" / f"windows{x}.csv.gz") for x in ("", "_long")])
w = w[w.price.isna() | (w.price == "main")][["market", "start", "days", "funding_apr", "vol_30d"]]
t = tested()
t = t[t.market.isin(ASSETS) & ((t.days == 1) & t.start.isin(DAYS + HOURS) | (t.days == 7) & t.start.isin(MONDAYS))]
t = t.merge(w, on=["market", "start", "days"], validate="many_to_one")
out = dict(note="Written by research/calibration/gate_fixture.py. The path is artificial, not market prices.",
           hoursBefore=BEFORE, path=artificial_path(), positions={})
for name in ASSETS:
    x = t[t.market == name]
    out["positions"][name] = [dict(startMs=ms(r.start), days=r.days, side=r.side.upper(), leverage=r.lev, fundingAprPct=round(100 * r.funding_apr, 3),
                                   vol30d=r.vol_30d, tested=r.p) for r in x.itertuples()]
    print(name, len(x), "positions", x.start.nunique(), "starts")
OUT.parent.mkdir(exist_ok=True)
OUT.write_text(json.dumps(out, separators=(",", ":")).replace('{"startMs"', '\n{"startMs"') + "\n")
print(OUT.stat().st_size // 1024, "KB")
