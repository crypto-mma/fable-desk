# Fable Desk

No-wallet liquidation risk and Fable 5.2 safe sizing calculator for perpetual markets across Pacifica, Arcus, Variational, and RISEx, with instant dark PNG share card export.

## Features

- Instant 5-day and 20-day liquidation risk estimates for BTC, NVDA, MU, and SOXL (1x to 20x)
- 4-venue funding (APR / 8h) and liquidation distance comparison (`d = (1/L - MM) / (1 - MM)`)
- Variational slider mode toggle comparing safe max-leverage maintenance margin (`0.5 / maxL`) against the entry-leverage trap (`MM = 0.5 / L`)
- Fable 5.2 safe sizing (`Safe Notional = R / s`, `s = min(2.0 x 1h ATR, 0.4 x Liq Distance)`)
- Dark shareable PNG card export (`16:9` at `2400x1350` and `4:5` at `1080x1350`) via `html-to-image`
- Shareable URL query state (`?asset=...&dir=...&capital=...&lev=...&risk=...&trap=...&lang=...`) and EN / KO language toggle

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

## Disclaimer

Snapshot data as of 2026-12-18 KST from public exchange APIs and the Fable 5.2 daily-bar model. Educational estimate only; not financial advice.
