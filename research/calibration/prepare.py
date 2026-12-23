"""Turn raw/ prices into data/windows.csv.gz: one row per market, start and holding time.

Each row holds only what was known at the start (volatility, funding) plus what then happened
(one flag per side and leverage). No prediction is made here.
"""
import datetime as dt, gzip, json, pathlib
import numpy as np
import pandas as pd

HERE = pathlib.Path(__file__).resolve().parent
MARKETS = json.loads((HERE / "markets.json").read_text())["markets"]
HOUR, DAY = 3_600_000, 86_400_000
LEVERAGES = (3, 5, 10, 20)
SIDES = (("long", 1), ("short", -1))
END = int(dt.datetime(2026, 12, 21, tzinfo=dt.UTC).timestamp() * 1000)
NEEDS = 0.95


def ms(day):
    return int(dt.datetime.fromisoformat(day + "T00:00:00+00:00").timestamp() * 1000)


def load(source, name):
    z = np.load(HERE / "raw" / f"{source}_{name}.npz")
    bars, fund = z["bars"], z["funding"].reshape(-1, 2)
    first = int(bars[0, 0]) // HOUR
    size = END // HOUR - first
    grid = np.full((size, 5), np.nan)
    at = (bars[:, 0] // HOUR).astype(int) - first
    keep = at < size
    grid[at[keep]] = bars[keep, 1:6]
    return first, grid, fund


def liquidated(grid, i, hours, side, lev, mm, paid):
    """paid[h] = funding longs have paid per unit of entry notional before hour h ends."""
    rel_hi, rel_lo = grid[i:i + hours, 1] / grid[i, 0], grid[i:i + hours, 2] / grid[i, 0]
    if side == 1:
        return bool(np.nanmax(((1 - 1 / lev + paid) / (1 - mm)) - rel_lo) >= 0)
    return bool(np.nanmax(rel_hi - (1 + 1 / lev + paid) / (1 + mm)) >= 0)


def stamp(ms_utc):
    """The date, plus the hour when it is not midnight."""
    t = dt.datetime.fromtimestamp(ms_utc / 1000, dt.UTC)
    return t.strftime("%Y-%m-%dT%H:%M" if t.hour else "%Y-%m-%d")


def usual(earliest):
    """PROTOCOL.md: a 1-day hold every day and a 7-day hold every Monday."""
    for start in range(earliest, END, DAY):
        yield start, 1
        if dt.datetime.fromtimestamp(start / 1000, dt.UTC).weekday() == 0:
            yield start, 7


def trailing_vol(close):
    """vol(i, days): yearly volatility known at the start of hour i, from the hourly closes before it. Missing hours are bridged."""
    seen = close.dropna()
    sq = pd.Series(0.0, index=close.index)
    sq.loc[seen.index[1:]] = np.diff(np.log(seen.to_numpy())) ** 2
    cum = np.concatenate([[0], np.cumsum(sq.to_numpy())])
    return lambda i, days: np.sqrt((cum[i] - cum[i - 24 * days]) * 365 / days) if i >= 24 * days else np.nan


def windows(name, source, m, plan=usual):
    first, grid, fund = load(source, name)
    size = len(grid)
    fund_hour = np.zeros(size)
    has_fund = np.zeros(size, bool)
    if len(fund):
        at = np.rint(fund[:, 0] / HOUR).astype(int) - first
        ok = (at >= 0) & (at < size)
        np.add.at(fund_hour, at[ok], fund[ok, 1])
        has_fund[at[ok]] = True
    close = pd.Series(grid[:, 3])
    vol = trailing_vol(close)
    # Minutes per hour for Binance; sample count for Lighter, where zero means back-filled, not a live mark.
    live = np.isfinite(grid[:, 0]) & (grid[:, 4] > 0)
    full = np.where(live, np.minimum(grid[:, 4], 60) / 60, 0) if source == "binance" else live.astype(float)
    listed = ms(m["listed"]) + DAY if "listed" in m else 0
    out, dropped = [], 0
    for start, days in plan(max((first * HOUR // DAY + 1) * DAY, listed)):
        i = start // HOUR - first
        if i < 720 or close[i - 720:i].notna().sum() < 100 or np.isnan(close[i - 720:i - 648]).all():
            continue
        vols = {d: vol(i, d) for d in (1, 7, 30, 90)}
        apr = fund_hour[i - 24:i].sum() * 365
        hours = 24 * days
        if start + hours * HOUR > END:
            continue
        if full[i:i + hours].mean() < NEEDS or not full[i]:
            dropped += 1
            continue
        price = grid[i:i + hours, 0] / grid[i, 0]
        paid = np.nancumsum(fund_hour[i:i + hours] * price)
        paid[0] = 0.0  # funding settled at the opening instant is not the new position's
        row = dict(market=name, cls=m["class"], start=stamp(start),
                   days=days, funding_apr=round(apr, 5), **{f"vol_{d}d": round(v, 5) for d, v in vols.items()},
                   low=round(np.nanmin(grid[i:i + hours, 2]) / grid[i, 0], 6), high=round(np.nanmax(grid[i:i + hours, 1]) / grid[i, 0], 6))
        for side, sign in SIDES:
            for lev in LEVERAGES:
                allowed = 1 / lev >= m["imf"] - 1e-9
                row[f"{side}_{lev}"] = int(liquidated(grid, i, hours, sign, lev, m["mmf"], paid)) if allowed else ""
        out.append(row)
    return out, dropped


def main():
    frames, notes = [], []
    for name, m in MARKETS.items():
        rows, dropped = windows(name, m["source"], m)
        frames += [dict(r, price="main") for r in rows]
        notes.append(f"{name:6s} {m['source']:8s} {rows[0]['start']} to {rows[-1]['start']}  windows {len(rows)}  dropped {dropped}")
        if m["class"] == "crypto":
            # Same funding, Lighter's own mark price, for the cross-check only.
            _, g, _ = load("lighter", name)
            rows, _ = windows_with(name, m)
            frames += [dict(r, price="lighter") for r in rows]
    text = pd.DataFrame(frames).to_csv(index=False)
    with open(HERE / "data" / "windows.csv.gz", "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", mtime=0) as g:
        g.write(text.encode())
    (HERE / "data" / "coverage.txt").write_text("\n".join(notes) + "\n")
    print("\n".join(notes))


def windows_with(name, m):
    """Crypto outcomes on Lighter's mark price with Binance funding, from Lighter's first full month."""
    a = np.load(HERE / "raw" / f"lighter_{name}.npz")
    b = np.load(HERE / "raw" / f"binance_{name}.npz")
    path = HERE / "raw" / f"mixed_{name}.npz"
    np.savez_compressed(path, bars=a["bars"], funding=b["funding"])
    return windows(name, "mixed", m)


if __name__ == "__main__":
    main()
