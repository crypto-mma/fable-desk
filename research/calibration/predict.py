"""Ask the engine for every saved window. Writes data/predictions*.csv.gz.

  python3 predict.py            all rows, main test (about an hour of CPU, 10 minutes on a busy 16-core Mac)
  python3 predict.py --fix stocks|crypto   held-back rows only, with the weekday fix described in FIX.md
  python3 predict.py --only SNDK   refresh one market in every saved file, same seeds
  python3 predict.py --short       refresh the shorts in every saved file, same seeds; longs stay as saved
  python3 predict.py --verify   re-ask 400 saved rows and fail unless they are identical
"""
import gzip, json, os, pathlib, subprocess, sys
import numpy as np
import pandas as pd

HERE = pathlib.Path(__file__).resolve().parent
MARKETS = json.loads((HERE / "markets.json").read_text())["markets"]
LEVERAGES = (3, 5, 10, 20)
# The values the page shipped, typed in by hand, until this test replaced them.
PAGE = {"BTC": (0.62, 5.0, 0), "NVDA": (0.43, 5.0, 0), "MU": (0.85, 4.5, 0), "SOXL": (0.45, 5.0, 1)}


def requests():
    w = pd.read_csv(HERE / "data" / "windows.csv.gz")
    w = w[(w.price == "main") & (w.days == 1)]
    rows = []
    for r in w.itertuples():
        m = MARKETS[r.market]
        crypto = r.cls == "crypto"
        steps, week = (365, 7) if crypto else (252, 5)
        arms = [("A", r.vol_30d / 3 if r.market == "SOXL" else r.vol_30d, 5.0, int(r.market == "SOXL"))]
        if r.market in PAGE:
            arms.append(("B", *PAGE[r.market]))
        for arm, vol, nu, soxl in arms:
            for short in (0, 1):
                for lev in LEVERAGES:
                    if 1 / lev >= m["imf"] - 1e-9:
                        rows.append((r.market, r.start, arm, "short" if short else "long", lev,
                                     f"{steps},{vol:.6f},{nu},{lev},{m['mmf']},{short},{soxl},{r.funding_apr},1,{week}"))
    return pd.DataFrame(rows, columns=["market", "start", "arm", "side", "lev", "ask"])


HELD_BACK = {"crypto": "2024-12-23", "stocks": "2026-05-11"}


def fix_requests(cls):
    """Same engine, same volatility. Only the clock changes: each day gets its share of a week's movement."""
    share = json.loads((HERE / "data" / "weekday_share.json").read_text())[cls]
    w = pd.read_csv(HERE / "data" / "windows.csv.gz")
    w = w[(w.price == "main") & (w.cls == cls) & (w.start >= HELD_BACK[cls])]
    steps, week = (365, 7) if cls == "crypto" else (252, 5)
    rows = []
    for r in w.itertuples():
        m = MARKETS[r.market]
        part, count = (share[pd.Timestamp(r.start).weekday()], 1) if r.days == 1 else (1.0, week)
        # total variance of the window = vol^2 * (7/365) * part, spread over `count` engine steps
        vol = r.vol_30d * np.sqrt(7 / 365 * part * steps / count)
        soxl = int(r.market == "SOXL")
        for short in (0, 1):
            for lev in LEVERAGES:
                if 1 / lev >= m["imf"] - 1e-9:
                    rows.append((r.market, r.start, r.days, "short" if short else "long", lev,
                                 f"{steps},{vol / 3 if soxl else vol:.6f},5.0,{lev},{m['mmf']},{short},{soxl},{r.funding_apr},{count},{count}"))
    return pd.DataFrame(rows, columns=["market", "start", "days", "side", "lev", "ask"])


def save(frame, name):
    with open(HERE / "data" / name, "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", mtime=0) as g:
        g.write(frame.drop(columns="ask").to_csv(index=False).encode())
    print(name, len(frame))


def ask(lines, first_row=0):
    exe = HERE / "harness" / "target" / "release" / "calibration-harness"
    env = dict(os.environ, THREADS=os.environ.get("THREADS", "10"), FIRST_ROW=str(first_row))
    out = subprocess.run(["nice", str(exe)], input="\n".join(lines), capture_output=True, text=True, check=True, env=env)
    return np.array([[float(x) for x in l.split(",")] for l in out.stdout.split()])


if __name__ == "__main__":
    if "--fix" in sys.argv:
        cls = sys.argv[-1]
        q = fix_requests(cls)
        q["engineF"] = ask(q.ask.tolist())[:, 0]
        save(q, f"predictions_fix_{cls}.csv.gz")
    elif "--short" in sys.argv:
        jobs = [(requests(), "predictions.csv.gz", ["p1", "p7"], slice(None))]
        jobs += [(fix_requests(cls), f"predictions_fix_{cls}.csv.gz", ["engineF"], slice(1)) for cls in HELD_BACK]
        for q, file, cols, pick in jobs:
            old = pd.read_csv(HERE / "data" / file)
            keys = [c for c in q.columns if c != "ask"]
            assert (old[keys].astype(str) == q[keys].astype(str)).all().all(), "window list changed; rerun everything"
            short = (q.side == "short").to_numpy()
            old.loc[short, cols] = ask(q.ask.where(short, "skip").tolist())[short][:, pick]
            q[cols] = old[cols]
            save(q, file)
    elif "--only" in sys.argv:
        name = sys.argv[-1]
        jobs = [(requests(), "predictions.csv.gz", ["p1", "p7"], slice(None)),
                (fix_requests(MARKETS[name]["class"]), f"predictions_fix_{MARKETS[name]['class']}.csv.gz", ["engineF"], slice(1))]
        for q, file, cols, pick in jobs:
            old = pd.read_csv(HERE / "data" / file)
            keys = [c for c in q.columns if c != "ask"]
            assert (old[keys].astype(str) == q[keys].astype(str)).all().all(), "window list changed; rerun everything"
            at = np.flatnonzero(q.market == name)
            assert at[-1] - at[0] + 1 == len(at)
            old.loc[at, cols] = ask(q.ask.iloc[at].tolist(), at[0])[:, pick]
            q[cols] = old[cols]
            save(q, file)
    elif "--verify" in sys.argv:
        q, old = requests(), pd.read_csv(HERE / "data" / "predictions.csv.gz")
        assert len(old) == len(q), "windows and predictions do not match; run predict.py"
        for at in (0, len(q) // 3, 2 * len(q) // 3, len(q) - 100):
            got = ask(q.ask[at:at + 100].tolist(), at)
            assert (got == old[["p1", "p7"]].to_numpy()[at:at + 100]).all(), f"engine answers changed at row {at}"
        print("engine re-run on 400 saved rows: identical")
    else:
        q = requests()
        q[["p1", "p7"]] = ask(q.ask.tolist())
        save(q, "predictions.csv.gz")
