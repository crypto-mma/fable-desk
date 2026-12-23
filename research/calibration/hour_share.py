"""The 168 shares of PROTOCOL-HOURS.md: how much of a week's price movement falls in each UTC hour of the week.

Fitted on every price before CUT, the same way as weekday_share.py. Nothing is scored here and the page does not use it.
Run fetch.py for the ten stocks first. The two days between its last hour and CUT are fetched here.
"""
import datetime as dt, json
import numpy as np
import fetch
from fetch import HERE, HOUR, MARKETS, RAW

CUT = dt.datetime(2026, 12, 23, tzinfo=dt.UTC)
ms = lambda t: int(t.timestamp() * 1000)


def newer(name, m):
    """Hourly bars from the end of the saved prices up to CUT."""
    if m["source"] == "binance":
        sym = name + "USDT"
        days = [f"{fetch.BUCKET}/daily/markPriceKlines/{sym}/1m/{sym}-1m-2026-12-{d}.zip" for d in range(fetch.END.day, CUT.day)]
        return np.concatenate([fetch.fold_hourly(fetch.rows_from_zip(fetch.get(url))) for url in days])
    url = f"{fetch.LIGHTER}/markPriceCandles?market_id={m['lighter_id']}&resolution=1h&start_timestamp={ms(fetch.END)}&end_timestamp={ms(CUT) - 1}&count_back=500"
    return np.array([[c["t"], c["o"], c["h"], c["l"], c["c"], c["sc"]] for c in json.loads(fetch.get(url))["c"] if c["t"] >= ms(fetch.END)])


each, hours = [], {}
for name, m in MARKETS.items():
    if m["class"] != "stocks":
        continue
    bars = np.concatenate([np.load(RAW / f"{m['source']}_{name}.npz")["bars"], newer(name, m)])
    bars = bars[(bars[:, 5] > 0) & (bars[:, 0] < ms(CUT))]
    bars = bars[np.unique(bars[:, 0], return_index=True)[1]]  # saved pages overlap
    assert bars[-1, 0] == ms(CUT) - HOUR, name
    move = np.diff(np.log(bars[:, 4])) ** 2
    hour_of_week = (bars[1:, 0] // HOUR + 72) % 168  # 0 is Monday 00:00 UTC
    each.append(np.bincount(hour_of_week.astype(int), move, 168) / move.sum())
    hours[name] = len(bars)
share = np.mean(each, axis=0)
out = dict(note="Written by hour_share.py for PROTOCOL-HOURS.md. The page does not use it. Index 0 is Monday 00:00 to 01:00 UTC.",
           pricesBefore=CUT.isoformat(), hours=hours, share=[round(float(x), 6) for x in share])
(HERE / "data" / "hour_share.json").write_text(json.dumps(out, indent=1) + "\n")
print(hours, "sum", round(sum(out["share"]), 5))
print("by weekday", [round(float(x), 4) for x in share.reshape(7, 24).sum(axis=1)])
