# Are the liquidation odds right?

**Crypto: pass. Stocks: fail, and pass after one fix.** Measured on 183,232 past positions, each given only what was known when it opened.
A position is one market, one start, long or short, at 3x, 5x, 10x or 20x, held for 1 or 7 days.

| Mark, fixed before the test | Crypto, 360 weeks | Stocks as they were, 56 weeks | Stocks with the fix, 32 later weeks |
|---|---|---|---|
| 1. Error below the average rate, and not above the textbook formula | Pass: 0.0834 against 0.1306 and 0.0837 | Fail: 0.0769 against 0.1074 and 0.0726 | Pass: 0.0708 against 0.1221 and 0.0812 |
| 2. Every group of similar odds within 10 points of what happened | Pass: worst 7.3 | Fail: 7 of 10 miss, worst 18.9 | Pass: worst 6.6 |
| 3. Total liquidations within 25% | Pass: +7% | Fail: +33% | Pass: +3% |

The marks and the fix were written before their results, in a branch that is not public. This repository's history cannot prove that order.

![Predicted against real](chart.png)

**The old page failed both.** It used volatility typed in by hand, not measured from prices.

**Why stocks failed.** The engine ignored closed markets. For one-day holds from a Saturday it said 15%; 1.5% were liquidated. Weekends made 78% of the excess.

**The fix.** Each weekday gets its own share of the week's risk, measured on earlier prices and judged on later ones. The first scoring **failed** mark 2 by 0.6 points, because an 8-for-1 SNDK stock split had been read as a crash. Corrected, it passes, also without SNDK.
It was scored once more after the engine's distance to liquidation for shorts was corrected. Every verdict stayed the same.

**A free formula does about as well.** The textbook touch probability passes the crypto test too; the engine's error is only 0.3% lower. For stocks the two are level once both get the weekday shares.

**Low odds are too low.** The 10-point mark cannot see this. Said → happened:

| We said | Crypto, 24 hours | Crypto, 7 days | Stocks with the fix, 24 hours | Stocks with the fix, 7 days |
|---|---|---|---|---|
| under 1% | 0.2% → **0.6%** | 0.2% → **2.4%** | 0.1% → **0.3%** | 0.2% → too few (5) |
| 1 to 4% | 2.5% → **4.3%** | 2.7% → **5.8%** | 2.2% → 3.6% | 2.6% → 5.8% |
| 5 to 9% | 7.2% → 8.1% | 7.3% → **10.2%** | 7.3% → 12.0% | 7.2% → too few (7) |
| 10 to 19% | 14.7% → 14.5% | 14.7% → 15.0% | 14.8% → **19.3%** | 15.3% → 18.9% |

Bold: the whole 95% range lies above what we said. "Too few": under 10 liquidations or 30 weeks. We made this split after seeing the results.
The engine was not tuned. For these odds the page prints a range that holds what happened, such as "under 10%" or "5 to 20%". The ranges were also chosen after the results, so they passed no test.

**20 and 60 days fail on crypto, so the page no longer shows them.** At 20 days (125 separate periods) the engine scored 0.1731, just worse than the free formula's 0.1727; that gap is within the noise, but the rule was fixed first. The other two marks passed. Its low odds were too low too: 4% said, 10% happened.
At 60 days (41 periods) it failed two marks: when it said 15%, 32% happened. Nothing was tuned. Stocks have too little history to test either.

**Not at every starting hour.** Stock holds that start at 06:00, 12:00 or 18:00 UTC pass when all weekdays are pooled, worst 5.2 points. Two evenings alone do not.
At 18:00 on Sunday one group said 14.7% and 29.2% happened; on Friday one said 54.9% and 35.4% happened. The page does not call the 24-hour stock number tested on Friday from 16:00 or Sunday from 15:00 UTC.

**Period.** Crypto: 2020 to 2026, including the crashes of March 2020, May 2021 and October 2025. Stocks: 13 months, including a chip slump in November 2026 (SOXL down 51% in a week).

**US market holidays are not in the model.** For 24-hour stock holds that start at 00:00 UTC on the holiday we said 16.7% and 4.0% happened (5 holidays, too few to correct for). Starts on the trading day before were about right. The page marks both.

**Not verified.** Older margin rules, and margins other than Lighter's. Crypto uses Binance's mark price; Lighter's gave the same outcome 99.9% of the time.

Every table, the method and the corrections: [DETAILS.md](DETAILS.md). Rules: [PROTOCOL.md](PROTOCOL.md), [FIX.md](FIX.md), [PROTOCOL-LONG.md](PROTOCOL-LONG.md). Next test: [PROTOCOL-HOURS.md](PROTOCOL-HOURS.md). Data sources and licence: [DATA-NOTICE.md](DATA-NOTICE.md). Rebuild: `sh research/calibration/rebuild.sh`.
