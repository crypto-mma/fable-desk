# Protocol 3: 24-hour stock holds with a share for each hour of the week

Written 2026-12-24 (Korea time). The same day it was made stricter, and then its end was moved. Both changes came before the first hour it judges, 2026-12-25 00:00 UTC. The shares are fitted. Nothing has been scored with them and the page does not use them. All prices so far have already been looked at, so they cannot judge the idea.

**Why.** The engine spreads each weekday's share of the risk evenly over 24 hours. 24-hour stock odds came out too low for starts on Sunday evening UTC and too high for starts on Friday evening UTC (see DETAILS.md).

**Shares.** 168 shares replace the 7 weekday shares, one per hour of the week in UTC. They are fitted the way `weekday_share.py` does it: each hour's part of a market's squared hourly mark-price moves, then the plain average over the 10 stocks and ETFs of PROTOCOL.md. Every price from each market's listing to 2026-12-23 00:00 UTC is used, holidays included. Script: `hour_share.py`. Result: `data/hour_share.json`. They are not fitted again.

**How a hold uses them.** A hold that opens at a full hour adds up the shares of its 24 hours, across the end of the week if needed. That sum takes the place of the weekday's share in [FIX.md](FIX.md): variance = volatility² x 7/365 x sum, in one engine step. Everything else stays as in [PROTOCOL.md](PROTOCOL.md).

**Which holds.** The same 10 stocks and ETFs, a start at every full hour, long and short, 3x, 5x, 10x and 20x. The first opens on 2026-12-25 00:00 UTC, the last on 2027-09-26 23:00 UTC. A hold is holiday-free if it touches no UTC day listed in `src/data/usMarketHolidays.ts` as committed today. Only holiday-free holds are judged. The others are scored and reported apart.

**Three groups of starts**, each judged alone:

- Friday 16:00 to 23:00 UTC
- Sunday 15:00 to 23:00 UTC
- all other hours

**When.** Once, after 2027-09-27. By then Friday has 36 calendar weeks with a holiday-free hold, Sunday 35 and the other hours 40.

**Why the end was moved.** The first version ended with a hold on 2027-08-15. That left Friday and Sunday exactly 30 such weeks, and the bar below is also 30, so a group of odds missing in one single week could not have been judged. The end was moved on 2026-12-23 (UTC), before the first judged hour, so no price of the judged period existed yet. The bar stays at 30 weeks and nothing else changed.

**Enough to judge.** Before any outcome is opened, count from the predictions alone in how many weeks each 10-point group of odds was seen. Each group of starts needs at least 5 groups of odds seen in 30 or more holiday-free weeks. If one falls short, the result is "not judged": no outcome is scored, the page keeps its weekday shares and its notes, and this protocol ends.

**Pass marks.** All must hold:

1. The three marks of PROTOCOL.md on all holiday-free holds together.
2. Mark 2, within 10 points in every group of odds seen in at least 30 weeks, for each of the three groups of starts alone.
3. On the same holds, an error score below that of today's weekday shares, both rounded to 4 decimals. A tie is a fail.

**The clock change.** New York moves its clock on 2027-03-14, so the trading session starts one UTC hour earlier from then on. The shares stay in UTC and are not shifted, and every hour before and after the change is judged. The fitting period has both clocks in it. This can only make passing harder.

**Reported, but deciding nothing:** starts on Friday 10:00 to 13:00 UTC and on Monday 00:00 to 02:00 UTC, where a reviewer saw odds that were too low, and results before and after the clock change.

**If it passes**, the page uses the 168 shares and drops its Friday and Sunday notes. **If it fails**, nothing is tuned and the notes stay.
