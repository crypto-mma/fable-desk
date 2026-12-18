# Fable Desk

No-wallet liquidation risk, Rust->WASM 10,000-path Monte Carlo stress test, and Fable 5.2 model sizing calculator for perpetual markets across Pacifica, Arcus, Variational, and RISEx, with instant dark PNG share card export.

- **Live App:** https://crypto-mma.github.io/fable-desk/
- **Repository:** https://github.com/crypto-mma/fable-desk

## Features

- Instant 5-day and 20-day liquidation risk estimates (Fable 5.2 historical barrier model) for BTC, NVDA, MU, and SOXL (1x to 20x)
- Integrated 60-day Monte Carlo stress test powered by a compiled Rust->WASM engine (`crates/fable-risk-core`, 10,000 paths x 60 steps, Student-t fat tails + Brownian Bridge intraday wick barrier) with full parameters and 5d/20d/60d breakdown inside the collapsible "How it's calculated" accordion
- Live 4-venue funding and liquidation distance comparison (`d = (1/L - MM) / (1 - MM)`) with automatic per-venue `2026-12-18 KST` snapshot fallback
  - LONG highlights lowest funding APR (`Lowest funding`, or `Lowest (snapshot)` when a snapshot quote wins)
  - SHORT highlights highest funding APR (`Best for short`, or `Best for short (snapshot)` when a snapshot quote wins)
  - Outlier quotes (`|funding| > 200% APR`, `spread > 100 bps`, or `mark <= 0`) are flagged and excluded from best-funding ranking and MC reference funding whenever a non-outlier venue exists
- Collapsible Advanced options with Variational max-leverage MM toggle (`0.5 / maxL` safe default vs `0.5 / L` entry-leverage trap), volatility regime presets (`Model default`, `Normal`, `High vol`), funding drag toggle, and optional entry price stop calculator
- Fable 5.2 model sizing estimate (`Safe Notional = R / s`, `s = min(2.0 x 1h ATR, 0.4 x Liq Distance)`)
- Dark shareable PNG card export (`16:9` at `2400x1350` and `4:5` at `2160x2700`) via `html-to-image`
- Shareable URL query state (`?asset=...&dir=...&capital=...&lev=...&risk=...&trap=...&lang=...`) and EN / KO language toggle

## Rust->WASM Monte Carlo Engine (`crates/fable-risk-core`)

`crates/fable-risk-core` compiles to `src/wasm/fable_risk_core_bg.wasm` (`~48 KB` raw / `~19 KB` gzipped) via `wasm-pack --target web --release` and executes 10,000 Student-t paths across 60 daily steps directly in the browser with zero server dependency and zero JS mock fallback:

- **PRNG & Reproducibility:** Deterministic `Xoshiro256PlusPlus` seeded with `0xFAB1E520_20261218` for bit-exact outputs across runs.
- **Intraday Wick Barrier:** Each daily log-return step samples a standardized Student-t(`nu`) shock and applies a Brownian Bridge minimum/maximum draw to capture intraday liquidation wicks.
- **Isolated-Margin Funding Drag:** From `1 + L*(S - 1) - cf <= MM * L * S`, price-drop-basis funding deduction is `funding_d = (cf / L) / (1 - MM) = ((step + 1) * signed_funding / steps_per_year) / (1 - MM)`, while equity metrics (`p05`, `CVaR 95%`, `Max DD`) track margin-unit cumulative funding `cf`. Raw funding APR is clamped to `[-200%, +200%]` (`NaN`/`Inf` -> `0`).
- **Measured Performance (<30ms target):**
  - Native release (`cargo test --release`): `15.32ms` best of 3 (10,000 paths x 60 steps)
  - Chromium WASM (`vite preview` warm steady-state): `19ms - 27ms` across BTC / NVDA / MU / SOXL

### Per-Asset Calibration

| Asset | Annual Vol (`sigma`) | Student-t (`nu`) | Steps / Year | Calibration Notes |
| --- | --- | --- | --- | --- |
| **BTC** | `0.62` (62%) | `5.0` | `365` | 24/7 crypto regime; aligns with 5x 20d liquidation band (`~15%` MC vs `20%` 150d empirical) |
| **NVDA** | `0.43` (43%) | `5.0` | `252` | Equity trading-day grid; aligns closely with 5x 20d anchor (`~10.6%` MC vs `10%` 150d empirical) |
| **MU** | `0.85` (85%) | `4.5` | `252` | Heavier tails (`nu = 4.5`); stationary i.i.d. Student-t yields `~9.4%` 5d vs `17%` empirical 150-day backtest because stationary paths do not model multi-day volatility clustering, while 20d (`~42.9%` vs `38%`) stays closely aligned |
| **SOXL** | `0.45` (45%, 1x base) | `5.0` | `252` | Simulates a 1x semiconductor basket base with daily `3x` leveraged reset (`r_soxl = max(3 * r_base, -0.99)`) inside Rust WASM |

## Live 4-Venue APIs & Snapshot Fallback

On load, on manual `Refresh`, and on a 60-second auto-refresh interval, the client fetches all 4 public venue endpoints concurrently via `Promise.allSettled` with a 5-second timeout per venue:

- **Pacifica:** `https://api.pacifica.fi/api/v1/info/prices` (1h funding rate -> `rate * 8760 * 100`)
- **Arcus:** `https://api.arcus.xyz/v1/markets` (1h funding rate -> `rate * 8760 * 100`)
- **Variational:** `https://omni-client-api.prod.ap-northeast-1.variational.io/metadata/v2/stats` (interval-aware 8h/1h/annualized funding + base spread bps)
- **RISEx:** `https://api.rise.trade/v1/markets` (8h funding rate -> `rate * 1095 * 100`)

### Freshness, CORS Fallback & Transparency

- **Freshness Tiers:** `< 2 min` -> `Live` (subtle neutral pill), `2-10 min` -> `Stale`, `> 10 min` or fetch failure -> `Snapshot` (`2026-12-18 KST`).
- **RISEx Browser CORS Fallback:** Because `api.rise.trade` does not expose browser CORS headers for third-party origins, browser fetches to RISEx fail cleanly and fall back to the verified `2026-12-18 KST` public snapshot. Blocked venues are never labeled `Live`.
- **Dynamic Source Attribution:** Both the web disclaimer line and dark ShareCard footer reflect the live vs snapshot mix in real time (for example: `Funding: 3 live (HH:MM KST), RISEx snapshot 2026-12-18`, or `Snapshot 2026-12-18 KST · Public venue data` when all external feeds fall back).
- **Fallback Snapshot Baseline (`2026-12-18 KST`):**

| Venue | Listed Assets | Snapshot Funding APR | Max Leverage / MM | Notes |
| --- | --- | --- | --- | --- |
| **Pacifica** | BTC, NVDA, MU | BTC `10.95%`, NVDA `27.26%`, MU `0.00%` | BTC 50x (1.00%), NVDA 10x (5.00%), MU 10x (5.00%) | SOXL not listed |
| **Arcus** | BTC, NVDA, MU | BTC `10.95%`, NVDA `35~49%`, MU `~30%` | BTC 40x (1.67%), NVDA 20x (3.33%), MU 10x (6.67%) | Snapshot NVDA range excluded from rank; live API overrides when reachable (SOXL not listed) |
| **Variational** | BTC, NVDA, MU, SOXL | BTC `10.95%`, NVDA `20.20%`, MU `0.00%`, SOXL `10.29%` | BTC 50x (1.00%), NVDA/MU/SOXL 20x (2.50%) | `0.5 / maxL` safe MM vs `0.5 / L` entry-leverage trap |
| **RISEx** | BTC, NVDA, MU, SOXL | BTC `1.30%`, NVDA `0.00%`, MU `0.00%`, SOXL `-135.43%` | BTC 50x (1.20%), NVDA/MU 20x (3.00%), SOXL 10x (6.00%) | Verified `2026-12-18 KST` snapshot (`funding_rate_8h: "0"` for NVDA/MU); SOXL negative funding means longs receive and shorts pay |

## Development & Build

```bash
# Install frontend dependencies
npm install

# Run Rust Monte Carlo release unit tests & <30ms benchmark
cargo test --release --manifest-path crates/fable-risk-core/Cargo.toml

# Rebuild Rust -> WASM package into src/wasm/
npm run build:wasm

# Start local dev server
npm run dev
```

## Verification

```bash
cargo test --release --manifest-path crates/fable-risk-core/Cargo.toml
npm test
npm run build
python3 scripts/verify_e2e.py
```

## License

MIT License. See [LICENSE](./LICENSE).

## Disclaimer

Live venue funding quotes with `2026-12-18 KST` snapshot fallback · Fable 5.2 daily-bar model & Rust WASM Monte Carlo simulation. Educational estimate only; not financial advice.
