"""PROTOCOL-LONG.md: 20- and 60-day crypto holds, and stock holds that start at 06:00, 12:00 and 18:00 UTC.

  python3 long_holds.py prepare   raw prices to data/windows_long.csv.gz
  python3 long_holds.py predict   ask the engine, write data/predictions_long.csv.gz (about a minute on 10 threads)
  python3 long_holds.py           print the result of the three tests
"""
import gzip, json, os, subprocess, sys
import numpy as np
import pandas as pd
import prepare, score
from prepare import DAY, END, HERE, HOUR, LEVERAGES, MARKETS

LENGTHS = (20, 60)
HELD_BACK = prepare.ms("2026-05-11")
SHARE = json.loads((HERE / "data" / "weekday_share.json").read_text())["stocks"]


def slots(earliest):
    """Counted back from the last end, so slots of one length never overlap and every market shares them."""
    for days in LENGTHS:
        for start in range(END - (END - earliest) // (days * DAY) * days * DAY, END, days * DAY):
            yield start, days


def other_hours(earliest):
    for day in range(max(earliest, HELD_BACK), END, DAY):
        for hour in (6, 12, 18):
            yield day + hour * HOUR, 1
            if pd.Timestamp(day, unit="ms").weekday() == 0:
                yield day + hour * HOUR, 7


def write(frame, name):
    with open(HERE / "data" / name, "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", mtime=0) as g:
        g.write(frame.to_csv(index=False).encode())


def make_windows():
    rows = []
    for name, m in MARKETS.items():
        got, dropped = prepare.windows(name, m["source"], m, slots if m["class"] == "crypto" else other_hours)
        rows += got
        print(f"{name:6s} windows {len(got)}  dropped {dropped}")
    write(pd.DataFrame(rows), "windows_long.csv.gz")


def share_from(start):
    """Share of the week in the 24 hours from `start`: the clock splits it between two weekdays."""
    h, d = start.hour, start.weekday()
    return ((24 - h) * SHARE[d] + h * SHARE[(d + 1) % 7]) / 24


def table():
    w = pd.read_csv(HERE / "data" / "windows_long.csv.gz")
    at = pd.to_datetime(w.start, format="ISO8601")
    w["part"] = np.where(w.days == 1, at.map(share_from), 1.0)
    keep = ["market", "cls", "start", "days", "funding_apr", "vol_30d", "part"]
    t = pd.concat([w[keep].assign(side=s, lev=l, hit=w[f"{s}_{l}"]) for s in ("long", "short") for l in LEVERAGES], ignore_index=True)
    t = t[t.hit.notna()].reset_index(drop=True)
    t["mm"] = t.market.map({k: m["mmf"] for k, m in MARKETS.items()})
    crypto = t.cls == "crypto"
    left = (pd.Timestamp(END, unit="ms") - pd.to_datetime(t.start, format="ISO8601")).dt.days
    week = (pd.to_datetime(t.start, format="ISO8601") - pd.Timestamp("2019-12-30")).dt.days // 7
    t["week"] = np.where(crypto, 1000 - left // t.days, week).astype(int)          # one independent sample
    t["textbook"] = score.textbook(t.vol_30d, t.days / 365, t.lev, t.mm, t.side)
    t["textbookF"] = score.textbook(t.vol_30d, np.where(crypto, t.days / 365, 7 / 365 * t.part), t.lev, t.mm, t.side)
    return t


def ask(t):
    """Same inputs as predict.py: crypto on a 365-day clock, stocks with each window's share of the week."""
    lines = []
    for r in t.itertuples():
        if r.cls == "crypto":
            steps, vol, count = 365, r.vol_30d, r.days
        else:
            steps, count = 252, 1 if r.days == 1 else 5
            vol = r.vol_30d * np.sqrt(7 / 365 * r.part * steps / count)
        soxl = int(r.market == "SOXL")
        lines.append(f"{steps},{vol / 3 if soxl else vol:.6f},5.0,{r.lev},{r.mm},{int(r.side == 'short')},{soxl},{r.funding_apr},{count},{count}")
    exe = HERE / "harness" / "target" / "release" / "calibration-harness"
    env = dict(os.environ, THREADS=os.environ.get("THREADS", "10"))
    out = subprocess.run(["nice", str(exe), "batch"], input="\n".join(lines), capture_output=True, text=True, check=True, env=env)
    return [float(l.split(",")[0]) for l in out.stdout.split()]


def scored():
    t = table()
    p = pd.read_csv(HERE / "data" / "predictions_long.csv.gz")
    keys = ["market", "start", "days", "side", "lev"]
    assert (p[keys].astype(str) == t[keys].astype(str)).all().all(), "windows and predictions do not match"
    return t.assign(engineL=p.engineL)


def results(t):
    out = {}
    for days in LENGTHS:
        x = t[(t.cls == "crypto") & (t.days == days)]
        out[f"crypto_{days}d"] = score.evaluate(x, "engineL", ("textbook",), block=2)
        out[f"crypto_{days}d_book"] = score.evaluate(x, "textbook", ("textbook",), block=2)
    out["stocks_other_hours"] = score.evaluate(t[t.cls == "stocks"], "engineL", ("textbook", "textbookF"))
    for r in out.values():
        r["judged_buckets"] = sum(b["judged"] for b in r["buckets"])
    return out


if __name__ == "__main__":
    if "prepare" in sys.argv:
        make_windows()
    elif "predict" in sys.argv:
        t = table()
        write(t[["market", "start", "days", "side", "lev"]].assign(engineL=ask(t)), "predictions_long.csv.gz")
        print("predictions", len(t))
    else:
        for name, r in results(scored()).items():
            judged = [b for b in r["buckets"] if b["judged"]]
            print(f"\n{name}: {'PASS' if r['passed'] else 'FAIL'} marks {r['marks']} | {r['rows']} positions, {r['weeks']} samples, {r['first']} to {r['last']}")
            print("  error", {k: round(v, 4) for k, v in r["brier"].items()}, f"| said {r['predicted']:.0f} real {r['real']} ratio {r['ratio']:.3f} {np.round(r['ratio_range'], 2)}")
            for b in r["buckets"]:
                print(f"  {b['bucket']:8s} n {b['rows']:5d} samples {b['weeks']:3d} said {100*b['predicted']:5.1f} happened {100*b['real']:5.1f} ({100*b['range'][0]:.1f} to {100*b['range'][1]:.1f}) {'ok' if b['ok'] else 'MISS'}{'' if b['judged'] else ' not judged'}")
