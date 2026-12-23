"""Download free public prices and funding into raw/ (git-ignored). One market per call.

  python3 fetch.py binance BTC     1-minute mark price from Binance bulk files, folded to hourly bars
  python3 fetch.py lighter NVDA    hourly mark price and funding from Lighter's public API

Hourly bars keep the exact high and low of the minutes inside them, plus how many minutes were present.
"""
import csv, datetime as dt, io, json, pathlib, sys, time, urllib.error, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np

HERE = pathlib.Path(__file__).resolve().parent
RAW = HERE / "raw"
MARKETS = json.loads((HERE / "markets.json").read_text())["markets"]
END = dt.datetime(2026, 12, 21, tzinfo=dt.UTC)
BUCKET = "https://data.binance.vision/data/futures/um"
LIGHTER = "https://mainnet.zklighter.elliot.ai/api/v1"
HOUR = 3_600_000


def get(url, tries=4):
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={"user-agent": "python-urllib"})
            return urllib.request.urlopen(req, timeout=30).read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code in (401, 403, 451):
                raise SystemExit(f"refused ({e.code}): {url}")
            time.sleep(15 if e.code == 429 else 3)
        except (urllib.error.URLError, TimeoutError):
            time.sleep(3)
    raise SystemExit(f"failed: {url}")


def rows_from_zip(blob):
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        text = z.read(z.namelist()[0]).decode()
    return [r for r in csv.reader(io.StringIO(text)) if r and r[0][0].isdigit()]


def fold_hourly(rows, split=None):
    a = np.array([[float(x) for x in r[:5]] for r in rows])
    t = a[:, 0].astype(np.int64)
    t = np.where(t > 10**14, t // 1000, t)
    _, first = np.unique(t, return_index=True)
    a, t = a[first], t[first]
    if split:  # a stock split changes the quote, not the position's value
        before = t < dt.datetime.fromisoformat(split["at"]).timestamp() * 1000
        a[before, 1:5] /= split["ratio"]
    hour = t // HOUR
    hours, start = np.unique(hour, return_index=True)
    last = np.append(start[1:], len(t)) - 1
    return np.column_stack([
        hours * HOUR, a[start, 1], np.maximum.reduceat(a[:, 2], start),
        np.minimum.reduceat(a[:, 3], start), a[last, 4], last - start + 1])


def months(first, last):
    y, m = first
    while (y, m) <= last:
        yield f"{y}-{m:02d}"
        y, m = (y, m + 1) if m < 12 else (y + 1, 1)


def binance(name):
    sym, split = name + "USDT", MARKETS[name].get("split")
    first = (2026, 1) if name == "LIT" else (2020, 1)
    marks = [f"{BUCKET}/monthly/markPriceKlines/{sym}/1m/{sym}-1m-{m}.zip" for m in months(first, (2026, 11))]
    marks += [f"{BUCKET}/daily/markPriceKlines/{sym}/1m/{sym}-1m-2026-12-{d:02d}.zip" for d in range(1, 21)]
    funds = [f"{BUCKET}/monthly/fundingRate/{sym}/{sym}-fundingRate-{m}.zip" for m in months(first, (2026, 11))]
    with ThreadPoolExecutor(6) as ex:
        bars = [b for b in ex.map(lambda u: (lambda z: fold_hourly(rows_from_zip(z), split) if z else None)(get(u)), marks) if b is not None]
        fund = [f for f in ex.map(lambda u: (lambda z: rows_from_zip(z) if z else None)(get(u)), funds) if f]
    bars = np.concatenate(bars)
    bars = bars[np.argsort(bars[:, 0])]
    rates = [(int(r[0]), float(r[2])) for f in fund for r in f]
    dec = int(dt.datetime(2026, 12, 1, tzinfo=dt.UTC).timestamp() * 1000)
    live = json.loads(get(f"https://fapi.binance.com/fapi/v1/fundingRate?symbol={sym}&startTime={dec}&endTime={int(END.timestamp()*1000)}&limit=1000"))
    rates += [(int(r["fundingTime"]), float(r["fundingRate"])) for r in live]
    return bars, np.array(sorted(set(rates)))


def pages(path, ident, first_ms, extra=""):
    step = 500 * HOUR
    t = first_ms
    while t < END.timestamp() * 1000:
        stop = min(t + step, int(END.timestamp() * 1000)) - 1
        yield json.loads(get(f"{LIGHTER}/{path}?market_id={ident}&resolution=1h&start_timestamp={t}&end_timestamp={stop}&count_back=500{extra}"))
        time.sleep(1.5)
        t += step


def lighter(name):
    m = MARKETS[name]
    first = dt.datetime(2025, 8, 25, tzinfo=dt.UTC)
    if m["class"] == "stocks":
        first = dt.datetime.fromisoformat(m["listed"] + "T00:00:00+00:00") - dt.timedelta(days=95)
    first_ms = int(first.timestamp() * 1000)
    bars = [[c["t"], c["o"], c["h"], c["l"], c["c"], c["sc"]] for p in pages("markPriceCandles", m["lighter_id"], first_ms) for c in p["c"]]
    rates = []
    if m["class"] == "stocks":
        # rate is in percent per hour; direction names the side that pays
        for p in pages("fundings", m["lighter_id"], first_ms):
            rates += [(f["timestamp"] * 1000, float(f["rate"]) / 100 * (1 if f["direction"] == "long" else -1)) for f in p["fundings"]]
    return np.array(sorted(map(tuple, bars))), np.array(sorted(set(rates)))


if __name__ == "__main__":
    source, name = sys.argv[1:3]
    bars, rates = {"binance": binance, "lighter": lighter}[source](name)
    RAW.mkdir(exist_ok=True)
    np.savez_compressed(RAW / f"{source}_{name}.npz", bars=bars, funding=rates)
    when = lambda ms: dt.datetime.fromtimestamp(ms / 1000, dt.UTC).date()
    print(source, name, len(bars), "hours", when(bars[0, 0]), "to", when(bars[-1, 0]), "funding", len(rates))
