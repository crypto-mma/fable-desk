# Protocol 3: 24-hour stock holds with a share for each hour of the week

Written 2026-12-24. Nothing here has been built or measured. All prices up to this date have already been looked at, so they cannot judge the idea.

**Why.** The engine spreads each weekday's share of the risk evenly over 24 hours. 24-hour stock odds came out too low for starts on Sunday evening UTC and too high for starts on Friday evening UTC (see DETAILS.md).

**Idea.** Replace the 7 weekday shares with 168 shares, one per hour of the week in UTC: each hour's part of the week's squared hourly mark-price moves, averaged over markets the way `weekday_share.py` does it. A US market holiday gets no special treatment. Everything else stays as in [PROTOCOL.md](PROTOCOL.md).

**Fitting.** Only on prices before 2026-12-25. The shares are committed before any later price is scored.

**Judging.** Only on holds that open on or after 2026-12-25 00:00 UTC, with the 10 stocks and ETFs of PROTOCOL.md, starts at every full hour, long and short, 3x, 5x, 10x and 20x. Holds that touch a US market holiday are scored and reported apart. Judged once, when 30 separate weeks are complete, not before.

**Pass marks.** All must hold:

1. The three marks of PROTOCOL.md on all starts pooled.
2. Mark 2, within 10 points in every group seen in at least 30 weeks, also for starts on Friday 16:00 to 23:00 UTC alone, for starts on Sunday 15:00 to 23:00 UTC alone, and for all other starts together.
3. An error score not above that of today's weekday shares on the same holds.

**If it passes**, the page uses the 168 shares and drops its Friday and Sunday notes. **If it fails**, nothing is tuned and the notes stay.
