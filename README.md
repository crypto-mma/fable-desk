# Fable Desk

See how often a leveraged position gets liquidated within 24 hours and within 7 days, for BTC, NVDA, MU and SOXL. The method was tested against real past prices, and every miss is listed. No wallet connection and no backend server.

- **Live App:** https://crypto-mma.github.io/fable-desk/
- **Repository:** https://github.com/crypto-mma/fable-desk
- **How accurate is it:** [research/calibration/REPORT.md](./research/calibration/REPORT.md)

![Fable Desk OG Card](./public/og-card.png)

## What It Shows

- **Liquidation chance:** the next 24 hours and the next 7 days, from 10,000 simulated price paths, at 1x to 20x leverage, long or short. A chance under 1% is shown as "under 1%", because the test showed that an exact number there was too low.
- **Measured volatility:** the last 30 days of hourly mark prices, measured again every hour, shown with its value and date.
- **Funding and liquidation distance:** live funding from Pacifica, Arcus and Variational next to a RISEx reading dated 2026-12-18 (`d = (1/L - MM) / (1 - MM)`), with a freshness label on every venue.
- **Position size at your loss limit:** the size that loses your chosen amount at the stop distance (`R / s`, `s = min(2.0 x 1h ATR, 0.4 x liquidation distance)`). It uses price swings saved on 2026-12-18. It is arithmetic, not a suggested size.
- **Share:** PNG cards in `16:9` (`2400x1350`) and `4:5` (`2160x2700`), a link that restores the position, English and Korean.

## How Accurate Is It

We replayed 183,232 past positions (3x, 5x, 10x and 20x, held for 1 or 7 days) using only what was known when each one opened, then counted how many were really liquidated.

| Test | We said | Happened | Result |
| --- | --- | --- | --- |
| Crypto, 10 coins, 2020 to 2026 | 24,975 | 24,219 | Passed |
| Stocks, 10 stocks and ETFs, 13 months, closed markets counted as open | 4,171 | 3,240 | Failed, 7 of 10 groups missed |
| Stocks with each weekday's own share of the risk, 32 later weeks | 2,685 | 2,692 | Passed |
| Volatility typed in by hand, as this page used before | | | Failed for BTC and for stocks |
| Crypto held for 20 days | | | Failed. Said 4%, 11% happened |
| Crypto held for 60 days | | | Failed. Said 15%, 35% happened |

The page uses the two methods that passed. The 20-day and 60-day numbers were removed. A free textbook formula given the same volatility and weekdays is about as accurate as this simulation. The full method, every miss and the data are in [research/calibration](./research/calibration/REPORT.md).

## How the Chance Is Calculated

`crates/fable-risk-core` runs in the browser as WebAssembly (`48 KB`, `19 KB` gzipped). It draws Student-t daily steps (`nu = 5`) and checks for a touch of the liquidation price inside each day with a Brownian bridge. The seed is fixed, so the same inputs give the same answer.

| Input | Where it comes from | If it cannot be loaded |
| --- | --- | --- |
| Volatility | 30 days of hourly mark prices from Lighter's public API (`markPriceCandles`), one reading per asset, every hour | The last value, with its date and an `Old value` label. The values in `src/data/savedVolatility.json` are used on a first visit |
| Stock calendar | Each weekday's share of a week's movement, measured only on prices before 2026-05-11 (`research/calibration/data/weekday_share.json`) | Stored in the repository |
| Maintenance margin | The margins used in the test: BTC 1.2%, stocks and SOXL 3% | Stored in the repository |
| Funding | The marked live rate in the table below | Left out, and the page says so |

A chance is called tested only when it uses the measured volatility, funding and the tested margin. Any other choice on the page is labeled as not tested.

To refresh the saved volatility, run `npm run save:volatility` and commit the result.

## Live Funding and the Dated RISEx Reading

On load, manual `Refresh`, and a 60-second auto-refresh interval, the client fetches all 4 public venue endpoints concurrently via `Promise.allSettled` with a 5-second timeout per venue:

| Venue | Public Endpoint | Rate Normalization | Browser Behavior |
| --- | --- | --- | --- |
| **Pacifica** | `https://api.pacifica.fi/api/v1/info/prices` | 1h rate -> `rate * 8760 * 100` | Live in browser (`<2m` -> `Live`, `2-10m` -> `Stale`) |
| **Arcus** | `https://api.arcus.xyz/v1/markets` | 1h rate -> `rate * 8760 * 100` | Live in browser (`<2m` -> `Live`, `2-10m` -> `Stale`) |
| **Variational** | `https://omni-client-api.prod.ap-northeast-1.variational.io/metadata/v2/stats` | Interval-aware 8h/1h/annualized + spread bps | Live in browser (`<2m` -> `Live`, `2-10m` -> `Stale`) |
| **RISEx** | `https://api.rise.trade/v1/markets` | 8h rate -> `rate * 1095 * 100` | No third-party browser CORS headers; shown as an `Old reading` from `2026-12-18 KST` (never labeled `Live`, never ranked) |

### Dynamic Attribution & Fallback Snapshot Baseline (`2026-12-18 KST`)

Both the web footer disclaimer and the dark ShareCard footer dynamically reflect the live vs snapshot mix (for example: `Funding: 3 live (HH:MM KST), RISEx snapshot 2026-12-18`, or `Snapshot 2026-12-18 KST · Public venue data` when offline). Saved readings are never ranked, tagged or used in the simulation. A `Lowest live rate` (long) or `Highest live rate` (short) tag needs at least two live venues. The tag describes the rate and does not recommend a venue. The table below lists the saved values from 2026-12-18; they are not current rates.

| Venue | Listed Assets | Snapshot Funding APR | Max Leverage / MM | Notes |
| --- | --- | --- | --- | --- |
| **Pacifica** | BTC, NVDA, MU | BTC `10.95%`, NVDA `27.26%`, MU `0.00%` | BTC 50x (1.00%), NVDA 10x (5.00%), MU 10x (5.00%) | SOXL not listed |
| **Arcus** | BTC, NVDA, MU | BTC `10.95%`, NVDA `35~49%`, MU `~30%` | BTC 40x (1.67%), NVDA 20x (3.33%), MU 10x (6.67%) | Live API overrides when reachable |
| **Variational** | BTC, NVDA, MU, SOXL | BTC `10.95%`, NVDA `20.20%`, MU `0.00%`, SOXL `10.29%` | BTC 50x (1.00%), NVDA/MU/SOXL 20x (2.50%) | `0.5 / maxL` safe MM vs `0.5 / L` entry-leverage trap |
| **RISEx** | BTC, NVDA, MU, SOXL | BTC `1.30%`, NVDA `0.00%`, MU `0.00%`, SOXL `-135.43%` | BTC 50x (1.20%), NVDA/MU 20x (3.00%), SOXL 10x (6.00%) | Read on `2026-12-18 KST`. Rates have moved since: on 2026-12-23 BTC was about `16%` and SOXL was `0%` |

## Scope and Limitations

- **Not a forecast of one trade:** a 20% chance means that about 20 of 100 such positions were liquidated in the test, not that yours will or will not be.
- **Stocks have a short history:** 13 months of prices, and only 32 weeks after the fix. US holidays are not included.
- **Not in the model:** fees, slippage, exchange outages, auto-deleveraging and cross-margin offsets.
- **Browser access:** `api.rise.trade` cannot be read from a browser, so RISEx is an old reading with its date. If a price or venue API refuses a visitor's browser, the page shows the last saved value with its date.
- **No custody or execution:** Fable Desk never asks for a wallet, holds keys or places trades. This is an estimate, not financial advice.

## Development and Verification

```bash
npm install

# Engine tests (12)
cargo test --release --manifest-path crates/fable-risk-core/Cargo.toml

# Rebuild the engine into src/wasm/
npm run build:wasm

# Web tests (42). calibrationGate checks that the page's own code gives the
# tested chances on 736 past positions, and takes about 40 seconds
npm test

# Type-check and production build
npm run build

# Browser check: phone and desktop, English and Korean, price source reachable and blocked
python3 scripts/verify_e2e.py

# Rebuild the accuracy report from the saved test data
sh research/calibration/rebuild.sh
```

## License

MIT License. See [LICENSE](./LICENSE).
