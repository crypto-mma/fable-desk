# Fable Desk

See how often a leveraged position gets liquidated within 24 hours and within 7 days, for BTC, NVDA, MU and SOXL. The method was tested against real past prices, and the page says how often it was right and where it was not. No wallet connection and no backend server.

- **Live App:** https://crypto-mma.github.io/fable-desk/
- **Repository:** https://github.com/crypto-mma/fable-desk
- **How accurate is it:** [research/calibration/REPORT.md](./research/calibration/REPORT.md)

![Fable Desk OG Card](./public/og-card.png)

## What It Shows

- **Liquidation chance:** the next 24 hours and the next 7 days, from 10,000 simulated price paths, at 1x to 20x leverage, long or short. Where the test showed that an exact number would be wrong, the page prints a range instead (see [Printed Ranges](#printed-ranges)). Under each chance it says how often similar positions were liquidated in the test. For stocks that is the higher of two rates, NVDA, MU and SOXL or all ten stocks and ETFs, where both groups are large enough.
- **Measured volatility:** the last 30 days of hourly mark prices, measured again every hour, shown with its value and date.
- **Venue table:** live funding from Pacifica, Arcus and Variational next to a RISEx reading dated 2026-12-18, with a freshness label on every venue. Each venue shows its own maintenance margin, its distance to liquidation and its own 24-hour and 7-day chance. The order is fixed and is not a ranking.
- **Distance to liquidation:** `(1/L - MM) / (1 - MM)` for a long and `(1/L - MM) / (1 + MM)` for a short, in the table and in the engine.
- **Position size at your loss limit:** the size that loses your chosen amount at the stop distance (`R / s`, `s = min(2.0 x 1h ATR, 0.4 x liquidation distance)`). It uses price swings saved on 2026-12-18. It is arithmetic, not a suggested size.
- **Share:** PNG cards in `16:9` (`2400x1350`) and `4:5` (`2160x2700`), a link that restores the position, English and Korean.

## How Accurate Is It

We replayed 183,232 past positions (3x, 5x, 10x and 20x, held for 1 or 7 days) using only what was known when each one opened, then counted how many were really liquidated.

| Test | We said | Happened | Result |
| --- | --- | --- | --- |
| Crypto, 10 coins, 2020 to 2026 | 25,846 | 24,219 | Passed |
| Stocks, 10 stocks and ETFs, 13 months, closed markets counted as open | 4,307 | 3,240 | Failed, 7 of 10 groups missed |
| Stocks with each weekday's own share of the risk, 32 later weeks | 2,771 | 2,692 | Passed |
| Volatility typed in by hand, as this page used before | | | Failed for BTC and for stocks |
| Crypto held for 20 days | | | Failed: slightly less accurate than the free formula. Its low chances were too low too (4% said, 10% happened) |
| Crypto held for 60 days | | | Failed: groups of similar chances were more than 10 points off (15% said, 32% happened) |

A pass means that every group of similar chances was within 10 points of what happened. That rule cannot see errors in low chances, and those were too low: crypto positions held for 7 days were liquidated 2.4% of the time where we said under 1%. The page uses the two methods that passed. The 20-day and 60-day numbers were removed. A free textbook formula given the same volatility and weekdays is about as accurate as this simulation. The full method, every table and the data are in [research/calibration](./research/calibration/REPORT.md).

### Printed Ranges

Each range holds what happened in the test, for BTC, for the three stocks on the page and for all ten stocks together, wherever there were enough positions to judge. NVDA alone and starts on Monday 00:00 UTC are checked as well. NVDA is the reason for "10 to 30%": we said 16% and 26% happened (81 positions). The exception is a 24-hour stock hold that starts on Sunday evening UTC: 21% happened where the page prints "5 to 20%", so the page says beside the number that it is too low. A range is wider than a single number, not lower or higher. The ranges were chosen after seeing the results, so they have not passed a test of their own. They are in `src/data/printedRanges.json`, and `npm test` and the report both stop if a range misses a tested rate.

| The engine says | BTC | Stocks |
| --- | --- | --- |
| under 5% | under 10% | under 10% |
| 5 to 9% | 5 to 15% | 5 to 20% |
| 10 to 19% | the whole number | 10 to 30% |
| 20 to 79% | the whole number | the whole number |
| 80% or more | over 75% | over 75% |

## How the Chance Is Calculated

`crates/fable-risk-core` runs in the browser as WebAssembly (`48 KB`, `19 KB` gzipped). It draws Student-t daily steps (`nu = 5`) and checks for a touch of the liquidation price inside each day with a Brownian bridge. The seed is fixed, so the same inputs give the same answer.

| Input | Where it comes from | If it cannot be loaded |
| --- | --- | --- |
| Volatility | 30 days of hourly mark prices from Lighter's public API (`markPriceCandles`), one reading per asset, every hour | The last value, with its date and an `Old value` label. The values in `src/data/savedVolatility.json` are used on a first visit. A reading outside 5% to 500% a year is refused |
| Stock calendar | Each weekday's share of a week's movement, measured only on prices before 2026-05-11 (`research/calibration/data/weekday_share.json`) | Stored in the repository |
| Maintenance margin | The margins used in the test: BTC 1.2%, stocks and SOXL 3% | Stored in the repository |
| Funding | The marked live rate in the venue table. The test used the average of the 24 hours before | Left out, and the page says so |

A chance is called tested only when it uses the measured volatility, funding and the tested margin. Any other choice on the page is labeled as not tested. For stocks the 24-hour number is also not called tested from Friday 16:00 UTC (too high) and from Sunday 15:00 UTC (too low), each until the end of that UTC day, and when the 24 hours touch the UTC day of a US market holiday. The page says "too high" for a holiday only when no trading session lies inside the 24 hours: starts from 21:00 UTC the day before to 13:00 UTC on the holiday. Starts at 00:00 UTC on the holiday itself came out at 4.0% where we said 16.7% (5 holidays). Many other starts that touch a holiday hold part or all of a session, so for all of them the page only says that the number is not tested. When the holiday is next to a weekend the closed stretch is longer, and the page does not use that. The holidays of 2026 and 2027 are in `src/data/usMarketHolidays.ts`, from the [exchange's own page](https://www.nyse.com/trade/hours-calendars). Later dates are not called tested until someone adds them.

To refresh the saved volatility, run `npm run save:volatility` and commit the result.

## Live Funding and the Dated RISEx Reading

On load, manual `Refresh`, and a 60-second auto-refresh interval, the client fetches all 4 public venue endpoints concurrently via `Promise.allSettled` with a 5-second timeout per venue:

| Venue | Public Endpoint | Rate Normalization | Browser Behavior |
| --- | --- | --- | --- |
| **Pacifica** | `https://api.pacifica.fi/api/v1/info/prices` | 1h rate -> `rate * 8760 * 100` | Live in browser (`<2m` -> `Live`, `2-10m` -> `Minutes old`) |
| **Arcus** | `https://api.arcus.xyz/v1/markets` | 1h rate -> `rate * 8760 * 100` | Live in browser (`<2m` -> `Live`, `2-10m` -> `Minutes old`) |
| **Variational** | `https://omni-client-api.prod.ap-northeast-1.variational.io/metadata/v2/stats` | Interval-aware 8h/1h/annualized + spread bps | Live in browser (`<2m` -> `Live`, `2-10m` -> `Minutes old`) |
| **RISEx** | `https://api.rise.trade/v1/markets` | 8h rate -> `rate * 1095 * 100` | No third-party browser CORS headers; shown as an `Old reading` from `2026-12-18 KST` (never labeled `Live`, never ranked) |

### Dynamic Attribution & Fallback Snapshot Baseline (`2026-12-18 KST`)

Both the web footer disclaimer and the dark ShareCard footer dynamically reflect the live vs snapshot mix (for example: `Funding: 3 live (HH:MM KST), RISEx snapshot 2026-12-18`, or `Snapshot 2026-12-18 KST · Public venue data` when offline). Saved readings are never ranked, tagged or used in the simulation. A `Lowest live rate` (long) or `Highest live rate` (short) tag needs at least two live venues. The tag describes the rate and does not recommend a venue. The table below lists the saved values from 2026-12-18; they are not current rates.

| Venue | Listed Assets | Snapshot Funding APR | Max Leverage / MM | Notes |
| --- | --- | --- | --- | --- |
| **Pacifica** | BTC, NVDA, MU | BTC `10.95%`, NVDA `27.26%`, MU `0.00%` | BTC 50x (1.00%), NVDA 10x (5.00%), MU 10x (5.00%) | SOXL not listed |
| **Arcus** | BTC, NVDA, MU | BTC `10.95%`, NVDA `35~49%`, MU `~30%` | BTC 40x (1.67%), NVDA 20x (3.33%), MU 10x (6.67%) | Live API overrides when reachable |
| **Variational** | BTC, NVDA, MU, SOXL | BTC `10.95%`, NVDA `20.20%`, MU `0.00%`, SOXL `10.29%` | BTC 50x (1.00%), NVDA/MU/SOXL 20x (2.50%) | MM is `0.5 / maxL`. The half-margin rule in Advanced options uses `0.5 / L` instead |
| **RISEx** | BTC, NVDA, MU, SOXL | BTC `1.30%`, NVDA `0.00%`, MU `0.00%`, SOXL `-135.43%` | BTC 50x (1.20%), NVDA/MU 20x (3.00%), SOXL 10x (6.00%) | Read on `2026-12-18 KST`. Rates have moved since: on 2026-12-23 BTC was about `16%` and SOXL was `0%` |

## Scope and Limitations

- **Not a forecast of one trade:** a 20% chance means that about 20 of 100 such positions would be liquidated, not that yours will or will not be.
- **Stocks have a short history:** 13 months of prices, and only 32 weeks after the fix. US holidays are not in the model, so the page marks the numbers they touch. Days on which the US market closes early, such as December 24, are not in the model and are not marked.
- **BTC days are all counted the same:** in the test, Saturdays were quieter than that.
- **Only Lighter's margins were tested:** the chances in the venue table use other margins.
- **Not in the model:** fees, slippage, exchange outages, auto-deleveraging and cross-margin offsets.
- **Browser access:** `api.rise.trade` cannot be read from a browser, so RISEx is an old reading with its date. If a price or venue API refuses a visitor's browser, the page shows the last saved value with its date.
- **No custody or execution:** Fable Desk never asks for a wallet, holds keys or places trades. This is an estimate, not financial advice.

## Development and Verification

```bash
npm install

# Engine tests (13)
cargo test --release --manifest-path crates/fable-risk-core/Cargo.toml

# Rebuild the engine into src/wasm/
npm run build:wasm

# Web tests (93). calibrationGate checks that the page's own code gives the
# tested chances for 736 past positions, on an artificial price path, and takes about 30 seconds
npm test

# Type-check and production build
npm run build

# Browser check: phone and desktop, both tables on 360, 375 and 390 px phones, English and Korean, price
# source reachable and blocked, Christmas Day, New Year's Eve, two Sunday evenings and a Friday evening
python3 scripts/verify_e2e.py

# Rebuild the accuracy report from the saved test data
sh research/calibration/rebuild.sh
```

## License

The code is under the MIT License. See [LICENSE](./LICENSE).

The test data and tables are calculated from Binance Vision and Lighter prices and are shared under CC BY-NC-SA 4.0. See [DATA-NOTICE.md](./research/calibration/DATA-NOTICE.md).
