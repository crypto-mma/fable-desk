/**
 * Days the US stock market is closed all day, from the exchange's own page:
 * https://www.nyse.com/trade/hours-calendars (read 2026-12-24).
 * Early closes (13:00 New York time on 2026-11-27, 2026-12-24 and 2027-11-26) are not in the list.
 */
export const US_MARKET_HOLIDAYS: readonly string[] = [
  '2026-01-01',
  '2026-01-19',
  '2026-02-16',
  '2026-04-03',
  '2026-05-25',
  '2026-06-19',
  '2026-07-03',
  '2026-09-07',
  '2026-11-26',
  '2026-12-25',
  '2027-01-01',
  '2027-01-18',
  '2027-02-15',
  '2027-03-26',
  '2027-05-31',
  '2027-06-18',
  '2027-07-05',
  '2027-09-06',
  '2027-11-25',
  '2027-12-24',
];

/** The list ends with this year. Later dates are treated as unknown, not as free of holidays. */
export const LAST_LISTED_YEAR = 2027;
