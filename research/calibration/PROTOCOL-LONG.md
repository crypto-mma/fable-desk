# Protocol 2: 20- and 60-day holds, and stock holds that start at any hour

Written and committed before any prediction below was compared with any outcome.
Nothing below may change after results are seen. Deviations go in `DETAILS.md`, labelled as such.

Everything not named here is the same as arm A in [PROTOCOL.md](PROTOCOL.md): engine, trailing 30-day volatility, `nu = 5.0`,
funding input, markets, prices, margins, sides, leverages, liquidation rule, rivals, and the three pass marks.

## Part 1. Crypto, 20 and 60 days

- Windows: slots of 20 days and slots of 60 days, starting at 00:00 UTC, counted back from the last end, 2026-12-21.
  Slots of one length never overlap, and every market uses the same slots.
- Prediction: the engine's normal 10,000-path answer at step 20 and at step 60, one seed per row.
- **One slot counts as one independent sample**, whatever the number of markets, sides and leverages in it.
- 95% ranges: circular block bootstrap, blocks of 2 slots, 2,000 draws.
- The two lengths are judged separately, each on its own three marks. In mark 2 a bucket is judged when it is seen in at least 30 separate slots.
- A length with fewer than 5 judged buckets is "not judged", not a pass.
- 60 days gives about 41 slots since 2020. Even a pass there is weak evidence, and the page must say how few there are.

**No repair.** If a length fails, nothing is tuned. Its number comes off the page, or carries the failure next to it.

**Stocks are not tested at these lengths.** 13 months hold about 19 slots of 20 days and 6 of 60, under the 30 that mark 2 needs.
The page must say "not tested" beside them.

## Part 2. Stocks, one-day holds that do not start at 00:00 UTC

The first test only started holds at 00:00 UTC, but a reader opens the page at any hour.

- Page rule: a 1-day hold that starts `h` hours into a UTC day takes `(24 - h) / 24` of that weekday's share and `h / 24` of the next
  weekday's share. The shares are the ones already saved in `data/weekday_share.json`. Nothing is measured again.
- A 7-day hold always holds each weekday once, so it takes the whole week, as before.
- Judged once, on the held-back stock part (from 2026-05-11): 1-day holds every day and 7-day holds every Monday, starting at 06:00, 12:00
  and 18:00 UTC, pooled. Same three marks, one week is one sample, blocks of 4 weeks.
- If it fails, the page says that the one-day stock number was tested for holds that start at 00:00 UTC only.
