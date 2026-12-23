"""Share of a week's price movement on each UTC weekday, from prices before the held-back part only."""
import datetime as dt, json, pathlib
import numpy as np
from predict import HELD_BACK, MARKETS

HERE = pathlib.Path(__file__).resolve().parent
HOUR = 3_600_000


def shares(cls):
    stop = dt.datetime.fromisoformat(HELD_BACK[cls] + "T00:00:00+00:00").timestamp() * 1000
    each = []
    for name, m in MARKETS.items():
        if m["class"] != cls:
            continue
        a = np.load(HERE / "raw" / f"{m['source']}_{name}.npz")["bars"]
        a = a[(a[:, 5] > 0) & (a[:, 0] < stop)]
        if len(a) < 28 * 24:
            continue
        step = np.diff(np.log(a[:, 4])) ** 2
        day = ((a[1:, 0] // 86_400_000) + 3) % 7          # Monday = 0
        each.append(np.bincount(day.astype(int), step, 7) / step.sum())
    return [round(float(x), 4) for x in np.mean(each, axis=0)], len(each)


out = {}
for cls in ("crypto", "stocks"):
    out[cls], n = shares(cls)
    print(cls, n, "markets, Mon to Sun:", out[cls])
(HERE / "data" / "weekday_share.json").write_text(json.dumps(out, indent=2) + "\n")
