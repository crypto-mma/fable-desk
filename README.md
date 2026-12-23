# Fable Desk

10,000-path Rust WASM liquidation simulator with live funding rates from Pacifica, Arcus, and Variational. RISEx cannot be read live from a browser, so it is shown as an old reading dated 2026-12-18 and is never ranked. Zero wallet connection, zero backend server, instant dark PNG share cards, and a RISEx Builder Code routing preview (no builder code is registered).

- **Live App:** https://crypto-mma.github.io/fable-desk/
- **Repository:** https://github.com/crypto-mma/fable-desk

![Fable Desk OG Card](./public/og-card.png)

## Features

- **3-Second No-Wallet Risk Calculator:** 5-day and 20-day liquidation risk from a past model result (Fable 5.2 historical barrier model, run 2026-12-18) for BTC, NVDA, MU, and SOXL across 1x to 20x leverage. These figures are fixed and do not follow current prices.
- **Compiled Rust->WASM 60-Day Stress Test:** `crates/fable-risk-core` runs 10,000 Student-t paths x 60 daily steps with Brownian Bridge intraday wick barriers directly in the browser, integrated into the Result Card with collapsible parameters and 5d / 20d / 60d / tail-loss details.
- **Funding & Liq-Distance Comparator:** Live funding from Pacifica, Arcus, and Variational next to a dated RISEx reading (`d = (1/L - MM) / (1 - MM)`) with honest per-venue freshness badges (`Live`, `Stale`, `Old reading`) and outlier filtering (`|funding| > 200% APR`, `spread > 100 bps`, `mark <= 0`). Max leverage and liquidation distance use venue rules saved on 2026-12-18.
- **Model Sizing & Variational MM Trap Toggle:** Fable 5.2 safe notional (`R / s`, `s = min(2.0 x 1h ATR, 0.4 x Liq Distance)`), using volatility saved on 2026-12-18, optional entry-price stop calculator, volatility presets (`Model default`, `Normal`, `High vol`), and Variational `0.5 / maxL` safe MM vs `0.5 / L` entry-leverage trap comparison.
- **Dark Shareable PNG Cards:** Client-side `16:9` (`2400x1350`) and `4:5` (`2160x2700`) PNG export via `html-to-image`, URL query state sharing, and EN / KO language toggle.
- **Opt-In RISEx Builder Routing (Preview):** Subtle collapsible preview panel below download actions showing FeeManager contract details, an example 1 bps fee that is not charged (10 bps hard cap), the `Builder code not registered` status, and how external-user-only routing would work, without any auto-connect or wallet popup.

## Rust->WASM Benchmark & Test Summary

`crates/fable-risk-core` compiles to `src/wasm/fable_risk_core_bg.wasm` via `wasm-pack --target web --release` with deterministic `Xoshiro256PlusPlus` seeding (`0xFAB1E520_20261218`), zero server calls, and zero JS mock fallback.

| Metric | Measured Result | Notes |
| --- | --- | --- |
| **WASM Binary Size** | `48 KB` raw (`19 KB` gzipped) | `src/wasm/fable_risk_core_bg.wasm` (`48.21 KB` bundled) |
| **Native Release (10,000 paths x 60d)** | `14.98ms` - `16.35ms` | `cargo test --release` best of 3 (`<30ms` target) |
| **Browser WASM (10,000 paths x 60d)** | `19ms` - `27ms` | Chromium `vite preview` warm steady-state across BTC / NVDA / MU / SOXL |
| **Rust Unit & Reverse Tests** | `11 / 11 PASS` | Anchors, funding drag unit math, clamping, bit-exact seed, `<30ms` perf |
| **Frontend Vitest Suite** | `40 / 40 PASS` | `calculator` (16), `risexBuilder` (14), `liveVenues` (7), `urlState` (3); 0 skipped |

### Per-Asset Calibration

| Asset | Annual Vol (`sigma`) | Student-t (`nu`) | Steps / Year | Calibration Notes |
| --- | --- | --- | --- | --- |
| **BTC** | `0.62` (62%) | `5.0` | `365` | 24/7 crypto regime; aligns with 5x 20d liquidation band (`~15%` MC vs `20%` 150d empirical) |
| **NVDA** | `0.43` (43%) | `5.0` | `252` | Equity trading-day grid; aligns closely with 5x 20d anchor (`~10.6%` MC vs `10%` 150d empirical) |
| **MU** | `0.85` (85%) | `4.5` | `252` | Heavier tails (`nu = 4.5`); stationary i.i.d. Student-t yields `~9.4%` 5d vs `17%` empirical 150d backtest, while 20d (`~42.9%` vs `38%`) stays closely aligned |
| **SOXL** | `0.45` (45%, 1x base) | `5.0` | `252` | Simulates a 1x semiconductor basket base with daily `3x` leveraged reset (`r_soxl = max(3 * r_base, -0.99)`) inside Rust WASM |

## Live Funding and the Dated RISEx Reading

On load, manual `Refresh`, and a 60-second auto-refresh interval, the client fetches all 4 public venue endpoints concurrently via `Promise.allSettled` with a 5-second timeout per venue:

| Venue | Public Endpoint | Rate Normalization | Browser Behavior |
| --- | --- | --- | --- |
| **Pacifica** | `https://api.pacifica.fi/api/v1/info/prices` | 1h rate -> `rate * 8760 * 100` | Live in browser (`<2m` -> `Live`, `2-10m` -> `Stale`) |
| **Arcus** | `https://api.arcus.xyz/v1/markets` | 1h rate -> `rate * 8760 * 100` | Live in browser (`<2m` -> `Live`, `2-10m` -> `Stale`) |
| **Variational** | `https://omni-client-api.prod.ap-northeast-1.variational.io/metadata/v2/stats` | Interval-aware 8h/1h/annualized + spread bps | Live in browser (`<2m` -> `Live`, `2-10m` -> `Stale`) |
| **RISEx** | `https://api.rise.trade/v1/markets` | 8h rate -> `rate * 1095 * 100` | No third-party browser CORS headers; shown as an `Old reading` from `2026-12-18 KST` (never labeled `Live`, never ranked) |

### Dynamic Attribution & Fallback Snapshot Baseline (`2026-12-18 KST`)

Both the web footer disclaimer and the dark ShareCard footer dynamically reflect the live vs snapshot mix (for example: `Funding: 3 live (HH:MM KST), RISEx snapshot 2026-12-18`, or `Snapshot 2026-12-18 KST · Public venue data` when offline). Saved readings are never ranked, tagged as lowest or best, or used in the simulation. A `Lowest live rate` / `Best live for short` tag needs at least two live venues. The table below lists the saved values from 2026-12-18; they are not current rates.

| Venue | Listed Assets | Snapshot Funding APR | Max Leverage / MM | Notes |
| --- | --- | --- | --- | --- |
| **Pacifica** | BTC, NVDA, MU | BTC `10.95%`, NVDA `27.26%`, MU `0.00%` | BTC 50x (1.00%), NVDA 10x (5.00%), MU 10x (5.00%) | SOXL not listed |
| **Arcus** | BTC, NVDA, MU | BTC `10.95%`, NVDA `35~49%`, MU `~30%` | BTC 40x (1.67%), NVDA 20x (3.33%), MU 10x (6.67%) | Live API overrides when reachable |
| **Variational** | BTC, NVDA, MU, SOXL | BTC `10.95%`, NVDA `20.20%`, MU `0.00%`, SOXL `10.29%` | BTC 50x (1.00%), NVDA/MU/SOXL 20x (2.50%) | `0.5 / maxL` safe MM vs `0.5 / L` entry-leverage trap |
| **RISEx** | BTC, NVDA, MU, SOXL | BTC `1.30%`, NVDA `0.00%`, MU `0.00%`, SOXL `-135.43%` | BTC 50x (1.20%), NVDA/MU 20x (3.00%), SOXL 10x (6.00%) | Read on `2026-12-18 KST`. Rates have moved since: on 2026-12-23 BTC was about `16%` and SOXL was `0%` |

## RISEx Builder Code Routing Preview (Not Registered)

No RISEx builder code is registered for Fable Desk and no registration has been submitted. Only a local dry run was done, and no builder fee is charged or earned.

Fable Desk pre-implements RISEx Builder Code attribution in `src/lib/risexBuilder.ts` (pure TypeScript, zero private keys, zero wallet auto-connect) with a local read-and-encode dry-run helper at `scripts/prepare-risex-builder.mjs`.

- **Contract & Calldata Encoding:** Targets RISEx `FeeManager` (`0x11541dc387b9C307043ea732127DF92b80bab52b`) using real ABI encoding for `registerBuilderCode(address)` (4-byte Keccak-256 selector `0x95c94111` + 32-byte left-padded recipient address). Zero addresses (`0x0000...0000`) and malformed hex inputs are hard-rejected.
- **Fee Cap & Denominator:** Uses `feeDenominator = 1,000,000` with a default of `100 ppm` (`1 bps (0.01%)`). Any value `< 0`, `> 1,000 ppm` (`> 10 bps`), or non-integer throws a `RangeError`.
- **Safe Unregistered Preview Mode:** Reads `VITE_RISEX_BUILDER_ID`, `VITE_RISEX_BUILDER_SLUG`, and `VITE_RISEX_BUILDER_FEE_PPM`. When ID or slug is unset, `isConfigured` is `false` (`Preview only · Builder code not registered`), live order submission is blocked, and the UI never presents the integration as active.
- **Status Lookup with Honest CORS Fallback:** `fetchRisexBuilderStatus(slug, account?)` queries `GET https://api.rise.trade/v1/builders/{slug}` and returns an explicit `cors_fallback` state when blocked in the browser.
- **Anti-Wash-Trading & External-User-Only Policy:**
  - External user routing only: Fable Desk never stores private keys, never signs or broadcasts transactions, and never routes self-owned or linked internal accounts.
  - No self-referral and no wash-trading: if a builder code were registered, external users would independently approve the builder max fee on RISEx FeeManager and submit orders from their own wallets with `builderId` + `feePpm`.

### Local Dry-Run CLI (Read + Encode Only)

```bash
# Validates recipient, encodes FeeManager.registerBuilderCode(address) calldata,
# and queries live GET https://api.rise.trade/v1/builders for slug availability.
# Never accepts private keys and never broadcasts transactions.
node scripts/prepare-risex-builder.mjs \
  --fee-recipient 0x1111111111111111111111111111111111111111 \
  --slug fabledesk
```

## Scope & Limitations

- **Educational Model Only:** Historical 150-day barrier figures and Student-t Monte Carlo paths are educational estimates, not financial advice and not a guarantee of future execution outcomes.
- **Stationary Volatility Assumption:** The Rust WASM engine uses stationary i.i.d. Student-t shocks with Brownian Bridge intraday wicks; it does not model regime-switching GARCH volatility clustering, order-book slippage, exchange ADL, or cross-margin portfolio offsets.
- **LONG-Basis Historical Model:** The 150-day backtest and liquidation barrier anchors use a LONG basis; switching to SHORT flips funding comparison highlights and notes the LONG-basis model assumption transparently.
- **Browser CORS Boundary:** Direct client-side fetches to `api.rise.trade` are blocked by browser CORS policy; Fable Desk does not run a proxy server and shows an old reading with its date instead.
- **No Custody or Execution:** Fable Desk never requests wallet connection on load, never holds keys, and does not execute trades on behalf of users.

## Development & Verification

```bash
# Install dependencies
npm install

# Run Rust Monte Carlo release tests & <30ms benchmark (11/11)
cargo test --release --manifest-path crates/fable-risk-core/Cargo.toml

# Rebuild Rust -> WASM artifact into src/wasm/
npm run build:wasm

# Run Vitest unit & reverse tests (40/40)
npm test

# Type-check & production build
npm run build

# Run Playwright E2E verification (desktop 1440, mobile 390 EN/KO/fallback, ShareCard PNG)
python3 scripts/verify_e2e.py
```

## License

MIT License. See [LICENSE](./LICENSE).
