# Are the liquidation odds right?

**Crypto: pass. Stocks: fail, and pass after one fix.** Measured on 183,232 past positions, each given only what was known when it opened.
A position is one market, one start, long or short, at 3x, 5x, 10x or 20x, held for 1 or 7 days.

| Mark, fixed before the test | Crypto, 360 weeks | Stocks as they were, 56 weeks | Stocks with the fix, 32 later weeks |
|---|---|---|---|
| 1. Error below the average rate, and not above the textbook formula | Pass: 0.0832 against 0.1306 and 0.0837 | Fail: 0.0760 against 0.1074 and 0.0726 | Pass: 0.0708 against 0.1221 and 0.0812 |
| 2. Every group of similar odds within 10 points of what happened | Pass: worst 6.6 | Fail: 7 of 10 miss, worst 15.9 | Pass: worst 5.8 |
| 3. Total liquidations within 25% | Pass: +3% | Fail: +29% | Pass: +0% |

![Predicted against real](chart.png)

**The old page failed both.** It used volatility typed in by hand, not measured from prices.

**Why stocks failed.** The engine ignored closed markets. For one-day holds from a Saturday it said 14%; 1.5% were liquidated. Weekends made 86% of the excess.

**The fix.** Each weekday gets its own share of the week's risk, measured on earlier prices and judged once on later ones.
The first scoring of the fix **failed** mark 2 by 0.6 points, because an 8-for-1 SNDK stock split had been read as a crash. It passes with the split corrected, and with SNDK left out.

**A free formula does about as well.** The textbook touch probability passes the crypto test too; the engine's error is only 0.5% lower. For stocks the two are level once both get the weekday shares.

**Low odds were too low.** Crypto positions rated under 1% were given 0.16% on average; 0.70% were liquidated.

**20 and 60 days fail on crypto, so the page no longer shows them.** At 20 days (125 separate periods) the engine scored 0.1735, just worse than the free formula's 0.1727; that gap is within the noise, but the rule was fixed first. The other two marks passed. When it said 4%, 11% happened.
At 60 days (41 periods) it failed two marks: when it said 15%, 35% happened. Nothing was tuned. Stocks have too little history to test either.

**Any starting hour.** Stock holds that start at 06:00, 12:00 or 18:00 UTC also pass, worst 4.2 points.

**Period.** Crypto: 2020 to 2026, including the crashes of March 2020, May 2021 and October 2025. Stocks: 13 months, including a chip slump in November 2026 (SOXL down 51% in a week).

**Not verified.** Older margin rules, and US market holidays. Crypto uses Binance's mark price; Lighter's gave the same outcome 99.9% of the time.

Every table, the method and the corrections: [DETAILS.md](DETAILS.md). Rules: [PROTOCOL.md](PROTOCOL.md), [FIX.md](FIX.md), [PROTOCOL-LONG.md](PROTOCOL-LONG.md). Rebuild: `sh research/calibration/rebuild.sh`.
