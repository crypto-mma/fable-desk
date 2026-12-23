# Protocol: are the liquidation odds right?

Written and committed 2026-12-23, before any prediction was compared with any outcome.
Nothing below may change after results are seen. Deviations go in `REPORT.md`, labelled as such.

## What is tested

| Arm | Volatility given to the engine | Why |
|---|---|---|
| **A, main** | 30-day trailing realised volatility, known at the start time | The task's rule: only data from before the start |
| **B, live page** | The hand-typed values the page ships (BTC 0.62, NVDA 0.43, MU 0.85, SOXL 0.45 with the 3x flag) | What the site really does today, and it has values for four assets only |

- Engine: `crates/fable-risk-core`, source unmodified, linked natively. 10,000 paths, as the page uses.
- The engine only reports 5, 20 and 60 steps. To read day 1 and day 7 without touching it, it is called
  10,000 times with `paths = 1` and seeds `DEFAULT_SEED + i`. Each call returns that path's liquidation day.
  A test checks that this reproduces the normal 10,000-path answer at 5, 20 and 60 steps within sampling noise.
- Settings as on the page: 365 steps a year for crypto, 252 for stocks, `nu = 5.0` (arm B uses each asset's own),
  funding on. SOXL uses the 3x flag, with one third of its own trailing volatility in arm A.
- 1 day = 1 step. 7 days = 7 steps for crypto and 5 steps (one trading week) for stocks.
- Realised volatility: square root of the sum of squared hourly log returns of the mark price over the previous
  30 days, scaled to a year by calendar time.
- Funding input: average rate over the 24 hours before the start, annualised.

## Markets

Ranked by Lighter plus Hyperliquid notional volume over the 30 full days to 2026-12-22, read 2026-12-23.
"Enough history" = at least 182 days of free 1-minute mark price since the perp was listed.

- Crypto: BTC, ETH, HYPE, ZEC, SOL, NEAR, XRP, XMR, LIT, ENA.
- Stocks and ETFs: NVDA, SOXL, MU, SNDK, SPCX, GOOGL, TSLA, AAPL, NBIS, META.
- Skipped by rule: Nasdaq-100 and S&P 500 index perps (indexes, not a stock or ETF); ANT (listed 2026-11);
  SK Hynix, its US ADR, Samsung, EWY, KORU (Korea); DRAM ETF (45 to 49% Samsung and SK Hynix, sourced).

## Prices and outcome

- Crypto: Binance USDT perpetual **mark price, 1-minute** high and low (public bulk files, from 2020).
  LIT only from the 2026 listing, because the ticker belonged to another coin before.
- Stocks: **Lighter's own mark price** since each perp was listed. SNDK: Binance mark price, because
  Lighter listed it 2026-11. Pre-listing prices are used only to warm up volatility.
- Bars of 15 minutes and 1 hour keep the 1-minute highs and lows exactly, so they lose nothing here.
- Cross-check: crypto outcomes are recomputed on Lighter's own mark price where it exists (from 2025-08-25).
- Entry = mark price at the start. Isolated margin, no fees, no added margin.
- Liquidation price = the venue's formula with Lighter's current maintenance margin:
  long `(1 - 1/L + f) / (1 - m)`, short `(1 + 1/L + f) / (1 + m)`, `f` = funding really paid by longs so far.
- Liquidated = high or low reaches that price inside the window. A leverage the venue does not allow is skipped.
- A window with under 95% of its bars is dropped and counted.

## Windows

- 1-day windows start every day at 00:00 UTC. 7-day windows start every Monday at 00:00 UTC. Last end: 2026-12-21.
- Windows of the same length never overlap. All windows lie inside one Monday-to-Monday week.
- **One week counts as one independent sample**, whatever the number of markets, sides and leverages in it.
- 95% ranges: circular block bootstrap, blocks of 4 weeks, 2,000 draws, all markets of a week kept together.
- Also reported: effective sample size, `p(1-p) / variance of p` from that bootstrap.

## Rivals

- Average rate: one number for the whole class, the rate that really happened. This helps the rival.
- Textbook: chance that a driftless geometric Brownian motion touches the true liquidation price,
  closed form, same volatility, calendar time (1/365 and 7/365 of a year), no funding.
- Extra, not part of the marks: average rate per side, leverage and holding time; textbook on the engine's 252-day clock.

## Pass marks, for crypto and for stocks separately

1. Brier score lower than the average-rate rival **and** not higher than the textbook. Point estimates decide.
2. Ten equal prediction buckets. In every bucket seen in at least 30 separate weeks, the real rate is within
   10 percentage points of the mean prediction.
3. Total predicted liquidations divided by real ones is between 0.75 and 1.25.

A class passes only if all three pass. All sides, leverages and holding times are pooled.

## If it fails

One fix, same recipe for both classes, tuned only on the earlier part, judged once on the held-back part:
- Crypto held back: 2024-12-23 to 2026-12-21. Stocks held back: 2026-05-11 to 2026-12-21 (32 weeks).

## Known before starting

- Markets are chosen by today's volume, so past winners are over-represented. That favours longs.
- Lighter's margin rules are today's; past values are not public here.
- The page's hand-typed volatilities were set around 2026-12-18, so arm B has seen the period it is tested on.
- The engine uses `(1/L - m) / (1 - m)` for shorts; the venue's formula divides by `1 + m`. The outcome uses the venue's.

## Added later

2026-12-24, after the results: the last point above no longer holds. The engine now uses the venue's formula for shorts, and all short predictions were made again. Scores before and after: `DETAILS.md`, correction 3. No rule above was changed.
