# Fable Desk

No-wallet liquidation risk and Fable 5.2 model sizing calculator for perpetual markets across Pacifica, Arcus, Variational, and RISEx, with instant dark PNG share card export.

- **Live App:** https://crypto-mma.github.io/fable-desk/
- **Repository:** https://github.com/crypto-mma/fable-desk

## Features

- Instant 5-day and 20-day liquidation risk estimates for BTC, NVDA, MU, and SOXL (1x to 20x)
- Direction-aware 4-venue funding and liquidation distance comparison (`d = (1/L - MM) / (1 - MM)`)
  - LONG highlights lowest funding APR (`Lowest funding`)
  - SHORT highlights highest funding APR (`Best for short`)
- Collapsible Advanced options with Variational max-leverage MM toggle (`0.5 / maxL` safe default vs `0.5 / L` entry-leverage trap) and optional entry price stop calculator
- Fable 5.2 model sizing estimate (`Safe Notional = R / s`, `s = min(2.0 x 1h ATR, 0.4 x Liq Distance)`)
- Dark shareable PNG card export (`16:9` at `2400x1350` and `4:5` at `2160x2700`) via `html-to-image`
- Shareable URL query state (`?asset=...&dir=...&capital=...&lev=...&risk=...&trap=...&lang=...`) and EN / KO language toggle

## Snapshot Data & Public Sources

- **Snapshot Timestamp:** `2026-12-18 KST` (static public venue snapshot; no live streaming API)
- **Risk Model:** Fable 5.2 daily-bar barrier model (LONG-basis 150-trading-day historical liquidation reference)

| Venue | Listed Assets | Snapshot Funding APR | Max Leverage / MM | Public Source & Notes |
| --- | --- | --- | --- | --- |
| **Pacifica** | BTC, NVDA, MU | BTC `10.95%`, NVDA `27.26%`, MU `0.00%` | BTC 50x (1.00%), NVDA 10x (5.00%), MU 10x (5.00%) | Public venue market parameters (SOXL not listed) |
| **Arcus** | BTC, NVDA, MU | BTC `10.95%`, NVDA `35~49%`, MU `~30%` | BTC 40x (1.67%), NVDA 20x (3.33%), MU 10x (6.67%) | Public venue specs; NVDA reported as `35~49%` range and excluded from funding rank; MU reported as approx. `~30%` (SOXL not listed) |
| **Variational** | BTC, NVDA, MU, SOXL | BTC `10.95%`, NVDA `20.20%`, MU `0.00%`, SOXL `10.29%` | BTC 50x (1.00%), NVDA/MU/SOXL 20x (2.50%) | Public venue quotes (`0.5 / maxL` safe MM vs `0.5 / L` entry-leverage trap); SOXL spread 7.41-7.67 bps |
| **RISEx** | BTC, NVDA, MU, SOXL | BTC `1.30%`, NVDA `0.00%`, MU `0.00%`, SOXL `-135.43%` | BTC 50x (1.20%), NVDA/MU 20x (3.00%), SOXL 10x (6.00%) | `https://api.rise.trade/v1/markets` snapshot; SOXL negative funding means longs receive and shorts pay |

### Data Integrity Notes

- **RISEx NVDA / MU `0.00%`:** This is NOT missing data. At the `2026-12-18 KST` snapshot, `https://api.rise.trade/v1/markets` returned live measured `funding_rate_8h: "0"` for both NVDA and MU.
- **Arcus NVDA `35~49%` & MU `~30%`:** Displayed directly as reported range / approximation without fabricating 8-hour decimal precision. Arcus NVDA is excluded from lowest/best funding ranking.
- **SOXL Proxy:** Liquidation probabilities use a 3-stock 3x semiconductor basket proxy (`NVDA · MU · AMD`) as an upper-bound estimate.

## Development

```bash
npm install
npm run dev
```

## Verification

```bash
npm test
npm run build
python3 scripts/verify_e2e.py
```

## License

MIT License. See [LICENSE](./LICENSE).

## Disclaimer

Snapshot 2026-12-18 KST · Public venue data · Fable 5.2 daily-bar model. Educational estimate only; not financial advice.
