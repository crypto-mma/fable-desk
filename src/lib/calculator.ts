import {
  type AssetId,
  type Direction,
  MARKET_DATA,
  VENUES,
  type VenueId,
} from '../data/markets';
import {
  type LiveVenuesState,
  type OutlierReason,
  resolveVenueFreshness,
  type VenueFreshness,
} from './liveVenues';

export interface CalculatorInput {
  asset: AssetId;
  direction: Direction;
  capitalUsd: number;
  leverage: number;
  riskPct: number;
  variationalTrap: boolean;
  liveFeeds?: LiveVenuesState | null;
  nowMs?: number;
}

export type FundingTag = 'lowest' | 'highest' | null;

export interface VenueComparisonRow {
  venue: VenueId;
  listed: boolean;
  fundingAprPct: number | null;
  funding8hPct: number | null;
  fundingRangeLabel?: string;
  mmPct: number | null;
  maxLeverage: number | null;
  exceedsMaxLeverage: boolean;
  liqDistancePct: number | null;
  /** For Variational: comparison safe vs trap liquidation distance in percent. */
  variationalSafeLiqDistancePct?: number | null;
  variationalTrapLiqDistancePct?: number | null;
  /** Marks the lowest live rate for LONG and the highest for SHORT. */
  fundingTag: FundingTag;
  freshness: VenueFreshness;
  fetchedAtMs: number | null;
  isOutlier: boolean;
  outlierReasons: OutlierReason[];
  markPrice: number | null;
  spreadBps: number | null;
  noteEn?: string;
  noteKo?: string;
}

export interface StopSizingResult {
  riskBudgetUsd: number;
  baseStopPct: number;
  guardLimitPct: number;
  stopDistancePct: number;
  guardTriggered: boolean;
  notionalUsd: number;
  impliedLeverage: number;
}

export interface DeskCalculation {
  asset: AssetId;
  direction: Direction;
  capitalUsd: number;
  leverage: number;
  riskPct: number;
  variationalTrap: boolean;
  /** Maintenance margin behind the chances, as a decimal. */
  refMm: number;
  refLiqDistancePct: number;
  venues: VenueComparisonRow[];
  stopSizing: StopSizingResult;
}

const EPSILON = 1e-9;

/**
 * Exact liquidation distance as a decimal (0..1): (1/L - MM) / (1 - MM) for a long, (1/L - MM) / (1 + MM) for a short.
 * Returns null if leverage is invalid or exceeds maxLeverage.
 */
export function calcLiquidationDistance(
  leverage: number,
  mm: number,
  direction: Direction,
  maxLeverage?: number,
): number | null {
  if (!Number.isFinite(leverage) || leverage < 1) return null;
  if (!Number.isFinite(mm) || mm < 0 || mm >= 1) return null;
  if (maxLeverage !== undefined && leverage > maxLeverage) return null;
  const d = (1 / leverage - mm) / (direction === 'SHORT' ? 1 + mm : 1 - mm);
  if (d < 0) return null;
  return d;
}

/**
 * Effective maintenance margin for Variational.
 * Safe mode uses base MM (0.5 / maxLeverage); entry-leverage trap uses MM = 0.5 / L.
 */
export function getVariationalMm(
  baseMm: number,
  leverage: number,
  trapMode: boolean,
): number {
  if (!trapMode) return baseMm;
  return Math.max(baseMm, 0.5 / Math.max(1, leverage));
}

/**
 * Evaluates all 4 venues for the selected asset, leverage, Variational trap mode, and direction.
 * LONG marks the lowest funding APR; SHORT marks the highest.
 * Only live, non-outlier readings are ranked, and only when at least two exist. Saved snapshot rates never are.
 */
export function evaluateVenues(
  asset: AssetId,
  leverage: number,
  variationalTrap: boolean,
  direction: Direction = 'LONG',
  liveFeeds?: LiveVenuesState | null,
  nowMs: number = Date.now(),
): VenueComparisonRow[] {
  const spec = MARKET_DATA[asset];

  const resolvedPerVenue = VENUES.map((venue) => {
    const base = spec.venues[venue];
    const feed = liveFeeds?.[venue];
    const freshness: VenueFreshness = feed
      ? resolveVenueFreshness(feed, nowMs)
      : 'snapshot';
    const liveQuote =
      freshness !== 'snapshot' ? feed?.quotes[asset] ?? null : null;

    if (!base.listed) {
      return {
        venue,
        base,
        freshness,
        fetchedAtMs: null,
        liveQuote: null,
        effectiveFundingAprPct: null,
        effectiveRangeLabel: undefined,
      };
    }

    if (liveQuote) {
      return {
        venue,
        base,
        freshness,
        fetchedAtMs: feed?.fetchedAtMs ?? null,
        liveQuote,
        effectiveFundingAprPct: liveQuote.fundingAprPct,
        effectiveRangeLabel: undefined,
      };
    }

    return {
      venue,
      base,
      freshness: 'snapshot' as VenueFreshness,
      fetchedAtMs: null,
      liveQuote: null,
      effectiveFundingAprPct: base.fundingAprPct,
      effectiveRangeLabel: base.fundingRangeLabel,
    };
  });

  // Rank live, non-outlier readings only; one reading alone is not a comparison.
  const isRankable = (item: (typeof resolvedPerVenue)[number]) =>
    item.freshness === 'live' && item.liveQuote !== null && !item.liveQuote.isOutlier;
  const rankedAprs = resolvedPerVenue
    .filter(isRankable)
    .map((item) => item.liveQuote!.fundingAprPct);
  const taggedFundingApr =
    rankedAprs.length < 2
      ? null
      : direction === 'LONG'
        ? Math.min(...rankedAprs)
        : Math.max(...rankedAprs);

  return resolvedPerVenue.map((item) => {
    const { venue, base: data, freshness, fetchedAtMs, liveQuote } = item;
    const isOutlier = liveQuote?.isOutlier ?? false;
    if (
      !data.listed ||
      data.mm === null ||
      data.maxLeverage === null ||
      item.effectiveFundingAprPct === null
    ) {
      return {
        venue,
        listed: false,
        fundingAprPct: null,
        funding8hPct: null,
        mmPct: null,
        maxLeverage: null,
        exceedsMaxLeverage: false,
        liqDistancePct: null,
        fundingTag: null,
        freshness,
        fetchedAtMs: null,
        isOutlier: false,
        outlierReasons: [],
        markPrice: null,
        spreadBps: null,
      };
    }

    const fundingAprPct = item.effectiveFundingAprPct;
    const exceedsMax = leverage > data.maxLeverage;
    const isVariational = venue === 'Variational';
    const effectiveMm = isVariational
      ? getVariationalMm(data.mm, leverage, variationalTrap)
      : data.mm;

    const liqDist = exceedsMax
      ? null
      : calcLiquidationDistance(leverage, effectiveMm, direction, data.maxLeverage);

    const safeDist =
      isVariational && !exceedsMax
        ? calcLiquidationDistance(leverage, data.mm, direction, data.maxLeverage)
        : null;
    const trapDist =
      isVariational && !exceedsMax
        ? calcLiquidationDistance(
            leverage,
            getVariationalMm(data.mm, leverage, true),
            direction,
            data.maxLeverage,
          )
        : null;

    const isTagged =
      isRankable(item) &&
      taggedFundingApr !== null &&
      Math.abs(fundingAprPct - taggedFundingApr) < EPSILON;

    const fundingTag: FundingTag = isTagged
      ? direction === 'SHORT'
        ? 'highest'
        : 'lowest'
      : null;

    const funding8hPct = item.effectiveRangeLabel
      ? null
      : fundingAprPct / 1095;

    return {
      venue,
      listed: true,
      fundingAprPct,
      funding8hPct,
      fundingRangeLabel: item.effectiveRangeLabel,
      mmPct: effectiveMm * 100,
      maxLeverage: data.maxLeverage,
      exceedsMaxLeverage: exceedsMax,
      liqDistancePct: liqDist === null ? null : liqDist * 100,
      variationalSafeLiqDistancePct: safeDist === null ? null : safeDist * 100,
      variationalTrapLiqDistancePct: trapDist === null ? null : trapDist * 100,
      fundingTag,
      freshness,
      fetchedAtMs,
      isOutlier,
      outlierReasons: liveQuote?.outlierReasons ?? [],
      markPrice: liveQuote?.markPrice ?? null,
      spreadBps: liveQuote?.spreadBps ?? null,
      noteEn: liveQuote ? undefined : data.noteEn,
      noteKo: liveQuote ? undefined : data.noteKo,
    };
  });
}

/** A rate fit for a calculation: read in the last two minutes and not an outlier. */
export function usableFundingAprPct(row: VenueComparisonRow): number | null {
  return row.listed && row.freshness === 'live' && !row.isOutlier ? row.fundingAprPct : null;
}

/**
 * The funding rate behind the headline chances: the marked live rate, or the only live one.
 * Null when no venue has a usable reading; funding is then left out and the page says so.
 */
export function selectRefFundingAprPct(
  venues: readonly VenueComparisonRow[],
): number | null {
  const live = venues.filter((v) => usableFundingAprPct(v) !== null);
  const ref = live.find((v) => v.fundingTag !== null) ?? live[0];
  return ref?.fundingAprPct ?? null;
}

/**
 * Position size whose loss at the stop equals the entered loss limit:
 *   R = capital * (riskPct / 100)
 *   s = min(baseStopPct, 0.4 * refLiqDistancePct)
 *   Size = R / (s / 100)
 */
export function calcStopSizing(
  asset: AssetId,
  capitalUsd: number,
  riskPct: number,
  refLiqDistancePct: number,
): StopSizingResult {
  const spec = MARKET_DATA[asset];
  const safeCapital =
    Number.isFinite(capitalUsd) && capitalUsd > 0 ? capitalUsd : 0;
  const safeRiskPct =
    Number.isFinite(riskPct) && riskPct > 0 ? Math.min(100, riskPct) : 0;

  const baseStopPct = spec.baseStopPct;
  const guardLimitPct =
    Number.isFinite(refLiqDistancePct) && refLiqDistancePct > 0
      ? 0.4 * refLiqDistancePct
      : 0;
  const guardTriggered = guardLimitPct > 0 && guardLimitPct < baseStopPct;
  const stopDistancePct = guardTriggered ? guardLimitPct : baseStopPct;

  const riskBudgetUsd = safeCapital * (safeRiskPct / 100);
  const notionalUsd =
    stopDistancePct > 0 && riskBudgetUsd > 0
      ? riskBudgetUsd / (stopDistancePct / 100)
      : 0;
  const impliedLeverage =
    safeCapital > 0 && notionalUsd > 0 ? notionalUsd / safeCapital : 0;

  return {
    riskBudgetUsd,
    baseStopPct,
    guardLimitPct,
    stopDistancePct,
    guardTriggered,
    notionalUsd,
    impliedLeverage,
  };
}

export function calculateDeskResult(input: CalculatorInput): DeskCalculation {
  const spec = MARKET_DATA[input.asset];
  const capitalUsd =
    Number.isFinite(input.capitalUsd) && input.capitalUsd >= 0
      ? input.capitalUsd
      : 0;
  const leverage = Math.min(
    20,
    Math.max(1, Math.round(Number.isFinite(input.leverage) ? input.leverage : 5)),
  );
  const riskPct = Math.min(
    8,
    Math.max(1, Number.isFinite(input.riskPct) ? input.riskPct : 2),
  );

  const refMm = getVariationalMm(spec.refMm, leverage, input.variationalTrap);
  const refLiqDistancePct =
    (calcLiquidationDistance(leverage, refMm, input.direction) ?? 0) * 100;
  const venues = evaluateVenues(
    input.asset,
    leverage,
    input.variationalTrap,
    input.direction,
    input.liveFeeds,
    input.nowMs,
  );
  const stopSizing = calcStopSizing(
    input.asset,
    capitalUsd,
    riskPct,
    refLiqDistancePct,
  );

  return {
    asset: input.asset,
    direction: input.direction,
    capitalUsd,
    leverage,
    riskPct,
    variationalTrap: input.variationalTrap,
    refMm,
    refLiqDistancePct,
    venues,
    stopSizing,
  };
}
