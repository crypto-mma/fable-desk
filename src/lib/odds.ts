import calibration from '../data/calibration.json';
import type { AssetId } from '../data/markets';
import printedRanges from '../data/printedRanges.json';
import { LAST_LISTED_YEAR, US_MARKET_HOLIDAYS } from '../data/usMarketHolidays';
import type { VolatilityView } from './volatility';
import { ENGINE_CLOCK, type LiquidationOdds } from './wasmRisk';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** Multipliers a reader can try. Only `measured` was tested. */
export const VOLATILITY_CHOICES = {
  measured: 1,
  calmer: 0.8,
  wilder: 1.35,
} as const;
export type VolatilityChoice = keyof typeof VOLATILITY_CHOICES;

export type HoldDays = 1 | 7;

/** Why the chances on screen are, or are not, the ones that were tested. */
export type OddsBasis =
  | 'tested'
  | 'whatIf'
  | 'oldVolatility'
  | 'entryMargin'
  | 'noFunding'
  /** At least one number carries a warning about the calendar. */
  | 'marked';

/** Something the engine's weekday calendar does not know about a holding time. Stocks only. */
export type CalendarGap =
  | {
      kind: 'holiday';
      dates: string[];
      /** 24 hours only: no trading session lies inside, so the number is too high. */
      isAllClosed: boolean;
    }
  | { kind: 'unlistedYear' }
  | { kind: 'fridayHours' }
  | { kind: 'sundayHours' };

export interface OddsView extends LiquidationOdds {
  volatility: VolatilityView;
  /** When the simulated position opens: the start of the current hour. */
  startMs: number;
  choice: VolatilityChoice;
  /** Yearly funding used, in percent. Null when funding was left out. */
  fundingAprPct: number | null;
  gaps: Record<HoldDays, CalendarGap | null>;
  basis: OddsBasis;
}

/** Yearly volatility the chances were calculated with, as a decimal. */
export function usedVolatility(odds: Pick<OddsView, 'volatility' | 'choice'>): number {
  return odds.volatility.annualVol * VOLATILITY_CHOICES[odds.choice];
}

/**
 * What the weekday calendar gets wrong between `startMs` and `days` later.
 * A holiday is its UTC day, the unit of the measured weekday shares. 24 hours from 21:00 UTC the day before to
 * 13:00 UTC on the holiday hold no trading session, whichever clock New York is on. Many other 24 hours that touch the
 * day hold part or all of one, so for all of them the page does not say which way the number is off. Next to a weekend
 * the closed stretch is longer, and that is not used. The Friday and Sunday
 * hours are the ones in which the 24-hour stock number missed in the test, because a day's share is spread evenly
 * over its hours.
 */
export function calendarGap(
  asset: AssetId,
  startMs: number,
  days: HoldDays,
): CalendarGap | null {
  if (!ENGINE_CLOCK[asset].hasMarketHours) return null;
  const endMs = startMs + days * DAY_MS;
  const midnight = (day: string) => Date.parse(`${day}T00:00:00Z`);
  const dates = US_MARKET_HOLIDAYS.filter(
    (day) => startMs < midnight(day) + DAY_MS && endMs > midnight(day),
  );
  if (dates.length > 0) {
    const hoursIn = (startMs - midnight(dates[0])) / HOUR_MS;
    return { kind: 'holiday', dates, isAllClosed: days === 1 && hoursIn >= -3 && hoursIn <= 13 };
  }
  if (endMs > Date.UTC(LAST_LISTED_YEAR + 1, 0, 1)) return { kind: 'unlistedYear' };
  if (days === 1) {
    const start = new Date(startMs);
    if (start.getUTCDay() === 5 && start.getUTCHours() >= 16) return { kind: 'fridayHours' };
    if (start.getUTCDay() === 0 && start.getUTCHours() >= 15) return { kind: 'sundayHours' };
  }
  return null;
}

export function resolveOddsBasis(input: {
  choice: VolatilityChoice;
  volatilityIsOld: boolean;
  entryMargin: boolean;
  fundingIncluded: boolean;
  gaps: Record<HoldDays, CalendarGap | null>;
}): OddsBasis {
  if (input.choice !== 'measured') return 'whatIf';
  if (input.volatilityIsOld) return 'oldVolatility';
  if (input.entryMargin) return 'entryMargin';
  if (!input.fundingIncluded) return 'noFunding';
  return input.gaps[1] || input.gaps[7] ? 'marked' : 'tested';
}

/** What the page prints for a chance: both ends are equal for a plain number. */
export interface PrintedChance {
  from: number;
  to: number;
}

/** Where the test showed that an exact number would be wrong, a range is printed that holds what happened. */
export function printedChance(asset: AssetId, pct: number): PrintedChance {
  const kind = ENGINE_CLOCK[asset].hasMarketHours ? 'stocks' : 'crypto';
  const range = printedRanges[kind].find((r) => pct >= r.from && pct < r.below);
  if (range) return { from: range.print[0], to: range.print[1] };
  const whole = Math.round(pct);
  return { from: whole, to: whole };
}

export type ChanceLevel = 'under10' | 'from10' | 'over30';

/** Colour follows the highest value printed. */
export function chanceLevel({ from, to }: PrintedChance): ChanceLevel {
  if (from < 10 && to <= 10) return 'under10';
  return to <= 30 ? 'from10' : 'over30';
}

export type ChanceNote =
  | { kind: 'rate'; happenedPct: number; of: 'coins' | 'pageStocks' | 'stocks' }
  | { kind: 'few' }
  /** Settings outside the test. The calendar can still push the number one way. */
  | { kind: 'untested'; gap: CalendarGap | null }
  | CalendarGap;

/** The line under a chance: what the calendar misses, or what happened to similar positions in the test. */
export function chanceNote(asset: AssetId, odds: OddsView, days: HoldDays): ChanceNote {
  const gap = odds.gaps[days];
  if (odds.basis !== 'tested' && odds.basis !== 'marked') return { kind: 'untested', gap };
  if (gap) return gap;
  const pct = days === 1 ? odds.within24hPct : odds.within7dPct;
  const groupIn = (kind: keyof typeof calibration.byHold) =>
    calibration.byHold[kind][days].filter((g) => pct >= g.from).pop()!;
  if (!ENGINE_CLOCK[asset].hasMarketHours) {
    const coins = groupIn('crypto');
    return coins.enough ? { kind: 'rate', happenedPct: coins.happened, of: 'coins' } : { kind: 'few' };
  }
  // The page's three stocks are part of the ten. Where both groups are large enough, the higher rate is shown.
  const pageStocks = groupIn('pageStocks');
  const stocks = groupIn('stocksNow');
  if (pageStocks.enough && pageStocks.happened >= stocks.happened) {
    return { kind: 'rate', happenedPct: pageStocks.happened, of: 'pageStocks' };
  }
  return stocks.enough ? { kind: 'rate', happenedPct: stocks.happened, of: 'stocks' } : { kind: 'few' };
}
