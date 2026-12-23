# The one allowed fix, fixed before looking at held-back results

Written 2026-12-23 after the main test and before any fixed prediction was scored.

**Main cause found (measured, full stock history):** the engine has no calendar. One engine step is always one
trading day, so a 1-day hold that starts on a Saturday gets a full trading day of risk. It said 14.9%; 1.5% of those
positions were liquidated. Sunday: 14.5% said, 3.0% real. Seven-day holds were right in total (27.9% said, 28.2% real).

**Fix:** give each day its own share of the week. Engine code, trailing volatility, `nu` and funding stay the same.

- Share of a week's squared hourly mark-price moves on each UTC weekday, averaged over markets, measured only on
  prices before the held-back part (`weekday_share.py`, saved in `data/weekday_share.json`).
- Window variance = `vol^2 * (7/365) * share of the days in the window`, handed to the engine through its
  volatility input. 7-day windows use the whole week, so crypto 7-day answers do not change.
- Same recipe for crypto and stocks. Nothing else is tuned.

**Judged once** on crypto windows from 2024-12-23 and stock windows from 2026-05-11, with the three marks in
`PROTOCOL.md`. The textbook rival in mark 1 stays as defined there. The textbook given the same weekday shares is
reported next to it, because anyone can add a calendar to a free formula too.

**Added later.** The fix was scored three times, not once: again after the SNDK stock split was corrected, and again after the engine's short distance was corrected (2026-12-24). The fix itself never changed. See the corrections in `DETAILS.md`.
