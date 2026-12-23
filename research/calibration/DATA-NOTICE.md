# Data notice

The code in this repository is under the MIT License. The data listed here is not.

## Derived data: CC BY-NC-SA 4.0

These files are calculated from exchange prices. They hold ratios, volatility, funding, simulated chances and counts, not price series.

- everything in `research/calibration/data/`
- the tables in `REPORT.md`, `DETAILS.md` and `FIX.md`, and `chart.png`
- `src/data/calibration.json`, and the positions in `src/__tests__/fixtures/calibrationGate.json` (its price path is artificial)

They are shared under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/): credit the sources below, no commercial use, and keep the same licence when you share something made from them.

## Sources

| Source | Used for | Terms |
|---|---|---|
| Binance Vision, <https://data.binance.vision>, and Binance's public API for the newest funding | Mark prices and funding of the 10 coins and of SNDK | [Binance Vision Dataset Terms v1.1](https://github.com/binance/binance-public-data/blob/master/TERMS_AND_CONDITIONS.md), which put the data and work derived from it under CC BY-NC-SA 4.0 |
| Lighter public API, <https://apidocs.lighter.xyz> | Mark prices and funding of the other stocks and ETFs, the cross-check of the coins, and the live volatility on the page | [Terms of Service](https://lighter.xyz/terms), read 2026-12-24. They name no data licence |

Changes made: hourly and one-minute prices were turned into volatility, the largest rise and fall of each window, and a yes or no for liquidation. No file on this branch, or in the commits that lead to it, holds the original prices. Two early commits of the pull request did: a test file held hourly prices. They were taken out of the branch, but GitHub may still serve them to someone who has their address. `fetch.py` downloads the prices again from the sources.

Neither source has reviewed or endorsed this work.
