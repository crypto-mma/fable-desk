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

export type RiskTier = 'low' | 'caution' | 'high';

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

export type FundingTag = 'lowest' | 'best_short' | null;

export interface VenueComparisonRow {
  venue: VenueId;
  listed: boolean;
  fundingAprPct: number | null;
  funding8hPct: number | null;
  fundingRangeLabel?: string;
  excludeFromBestFunding: boolean;
  mmPct: number | null;
  maxLeverage: number | null;
  exceedsMaxLeverage: boolean;
  liqDistancePct: number | null;
  /** For Variational: comparison safe vs trap liquidation distance in percent. */
  variationalSafeLiqDistancePct?: number | null;
  variationalTrapLiqDistancePct?: number | null;
  /** True when venue is most favorable for the active direction (lowest APR for LONG, highest APR for SHORT). */
  isBestFunding: boolean;
  /** Backwards-compatible alias: true only when LONG and lowest funding. */
  isLowestFunding: boolean;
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

export interface SafeSizingResult {
  riskBudgetUsd: number;
  baseStopPct: number;
  guardLimitPct: number;
  stopDistancePct: number;
  guardTriggered: boolean;
  safeNotionalUsd: number;
  impliedLeverage: number;
}

export interface DeskCalculation {
  asset: AssetId;
  direction: Direction;
  capitalUsd: number;
  leverage: number;
  riskPct: number;
  variationalTrap: boolean;
  risk5d: number;
  risk20d: number;
  tier5d: RiskTier;
  tier20d: RiskTier;
  refLiqDistancePct: number;
  venues: VenueComparisonRow[];
  safeSizing: SafeSizingResult;
  dailyAtr14Pct: number;
  backtest5xLiqDate: string;
}

const EPSILON = 1e-9;

/**
 * Complementary error function erfc(x) for x >= 0 (Abramowitz & Stegun 7.1.26).
 * Strictly decreasing on [0, +infinity) with erfc(0) = 1.
 */
export function erfc(x: number): number {
  if (x <= 0) return 1;
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    t *
    (0.254829592 +
      t *
        (-0.284496736 +
          t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return poly * Math.exp(-x * x);
}

/**
 * Inverse of erfc(u) = p for p in (0, 1].
 */
export function invErfc(p: number): number {
  if (p >= 1) return 0;
  if (p <= 1e-12) return 6;
  let lo = 0;
  let hi = 6;
  for (let i = 0; i < 64; i += 1) {
    const mid = (lo + hi) * 0.5;
    if (erfc(mid) > p) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) * 0.5;
}

/**
 * Exact liquidation distance formula: d = (1 / L - MM) / (1 - MM), as decimal (0..1).
 * Returns null if leverage is invalid or exceeds maxLeverage.
 */
export function calcLiquidationDistance(
  leverage: number,
  mm: number,
  maxLeverage?: number,
): number | null {
  if (!Number.isFinite(leverage) || leverage < 1) return null;
  if (!Number.isFinite(mm) || mm < 0 || mm >= 1) return null;
  if (maxLeverage !== undefined && leverage > maxLeverage) return null;
  const d = (1 / leverage - mm) / (1 - mm);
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
 * Risk tier mapping per spec:
 * Low: < 10%, Caution: 10% - 29%, High: >= 30%.
 */
export function getRiskTier(probabilityPct: number): RiskTier {
  if (probabilityPct < 10) return 'low';
  if (probabilityPct < 30) return 'caution';
  return 'high';
}

function logBarrierDistance(d: number): number {
  if (d >= 0.999999) return 12;
  if (d <= 0) return 0;
  return -Math.log(1 - d);
}

interface Knot {
  b: number;
  u: number;
}

function buildBarrierKnots(
  points: ReadonlyArray<{ b: number; prob: number }>,
): Knot[] {
  const sorted = [...points].sort((a, b) => a.b - b.b);
  const knots: Knot[] = [{ b: 0, u: 0 }];
  for (const pt of sorted) {
    knots.push({ b: pt.b, u: invErfc(pt.prob) });
  }
  return knots;
}

function evalBarrierProb(b: number, knots: readonly Knot[]): number {
  if (b <= 0) return 1;
  for (let i = 0; i < knots.length - 1; i += 1) {
    const k0 = knots[i];
    const k1 = knots[i + 1];
    if (b <= k1.b) {
      const span = k1.b - k0.b;
      const t = span > EPSILON ? (b - k0.b) / span : 0;
      const u = k0.u + t * (k1.u - k0.u);
      return erfc(u);
    }
  }
  const last = knots[knots.length - 1];
  const tailSlope = last.b > EPSILON ? last.u / last.b : 1;
  const u = last.u + tailSlope * (b - last.b);
  return erfc(u);
}

/**
 * Computes 5-day and 20-day liquidation probabilities (%) using a barrier/log-distance
 * model calibrated to exact asset anchors. Strictly monotonic across 1x..20x.
 */
export function calcLiquidationProbabilities(
  asset: AssetId,
  leverage: number,
  variationalTrap: boolean,
): { risk5d: number; risk20d: number; refLiqDistancePct: number } {
  const spec = MARKET_DATA[asset];
  const clampedLev = Math.min(50, Math.max(1, leverage));
  const effMm = getVariationalMm(spec.refMm, clampedLev, variationalTrap);
  const rawD = calcLiquidationDistance(clampedLev, effMm) ?? 0;
  const b = logBarrierDistance(rawD);

  const pts5: Array<{ b: number; prob: number }> = [];
  const pts20: Array<{ b: number; prob: number }> = [];

  for (const anchor of spec.anchors) {
    const anchorMm = getVariationalMm(spec.refMm, anchor.leverage, anchor.trapMode);
    const anchorD = calcLiquidationDistance(anchor.leverage, anchorMm) ?? 0;
    const anchorB = logBarrierDistance(anchorD);
    pts5.push({ b: anchorB, prob: anchor.risk5d / 100 });
    pts20.push({ b: anchorB, prob: anchor.risk20d / 100 });
  }

  const knots5 = buildBarrierKnots(pts5);
  const knots20 = buildBarrierKnots(pts20);

  const risk5d = Math.min(100, Math.max(0, Math.round(evalBarrierProb(b, knots5) * 100)));
  const risk20d = Math.min(
    100,
    Math.max(risk5d, Math.round(evalBarrierProb(b, knots20) * 100)),
  );

  return {
    risk5d,
    risk20d,
    refLiqDistancePct: rawD * 100,
  };
}

/**
 * Evaluates all 4 venues for the selected asset, leverage, Variational trap mode, and direction.
 * LONG highlights lowest funding APR; SHORT highlights highest funding APR (shorts receive most / pay least).
 * Venues marked excludeFromBestFunding (e.g. range-only Arcus NVDA) are excluded from best-funding comparison.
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
        effectiveExcludeFromBest: Boolean(base.excludeFromBestFunding),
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
        effectiveExcludeFromBest: false,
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
      effectiveExcludeFromBest: Boolean(base.excludeFromBestFunding),
    };
  });

  // Whenever at least one non-outlier eligible listed venue exists, exclude outlier quotes from ranking.
  const hasNonOutlierEligible = resolvedPerVenue.some(
    (item) =>
      item.base.listed &&
      item.effectiveFundingAprPct !== null &&
      !item.effectiveExcludeFromBest &&
      !(item.liveQuote?.isOutlier ?? false),
  );

  let bestFundingApr: number | null = null;
  for (const item of resolvedPerVenue) {
    const isOutlier = item.liveQuote?.isOutlier ?? false;
    const excludedForRank =
      item.effectiveExcludeFromBest || (hasNonOutlierEligible && isOutlier);
    if (
      item.base.listed &&
      item.effectiveFundingAprPct !== null &&
      !excludedForRank
    ) {
      if (bestFundingApr === null) {
        bestFundingApr = item.effectiveFundingAprPct;
      } else if (
        direction === 'LONG' &&
        item.effectiveFundingAprPct < bestFundingApr
      ) {
        bestFundingApr = item.effectiveFundingAprPct;
      } else if (
        direction === 'SHORT' &&
        item.effectiveFundingAprPct > bestFundingApr
      ) {
        bestFundingApr = item.effectiveFundingAprPct;
      }
    }
  }

  return resolvedPerVenue.map((item) => {
    const { venue, base: data, freshness, fetchedAtMs, liveQuote } = item;
    const isOutlier = liveQuote?.isOutlier ?? false;
    const excluded =
      item.effectiveExcludeFromBest || (hasNonOutlierEligible && isOutlier);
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
        excludeFromBestFunding: item.effectiveExcludeFromBest,
        mmPct: null,
        maxLeverage: null,
        exceedsMaxLeverage: false,
        liqDistancePct: null,
        isBestFunding: false,
        isLowestFunding: false,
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
      : calcLiquidationDistance(leverage, effectiveMm, data.maxLeverage);

    const safeDist =
      isVariational && !exceedsMax
        ? calcLiquidationDistance(leverage, data.mm, data.maxLeverage)
        : null;
    const trapDist =
      isVariational && !exceedsMax
        ? calcLiquidationDistance(
            leverage,
            getVariationalMm(data.mm, leverage, true),
            data.maxLeverage,
          )
        : null;

    const isBest =
      !excluded &&
      bestFundingApr !== null &&
      Math.abs(fundingAprPct - bestFundingApr) < EPSILON;

    const fundingTag: FundingTag = isBest
      ? direction === 'SHORT'
        ? 'best_short'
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
      excludeFromBestFunding: item.effectiveExcludeFromBest,
      mmPct: effectiveMm * 100,
      maxLeverage: data.maxLeverage,
      exceedsMaxLeverage: exceedsMax,
      liqDistancePct: liqDist === null ? null : liqDist * 100,
      variationalSafeLiqDistancePct: safeDist === null ? null : safeDist * 100,
      variationalTrapLiqDistancePct: trapDist === null ? null : trapDist * 100,
      isBestFunding: isBest,
      isLowestFunding: fundingTag === 'lowest',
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

/**
 * Selects reference funding APR% for Monte Carlo simulation.
 * Excludes outlier quotes whenever at least one non-outlier listed venue exists.
 */
export function selectRefFundingAprPct(
  venues: readonly VenueComparisonRow[],
): number {
  const nonOutlierListed = venues.filter(
    (v) => v.listed && v.fundingAprPct !== null && !v.isOutlier,
  );
  if (nonOutlierListed.length > 0) {
    const best = nonOutlierListed.find((v) => v.isBestFunding);
    if (best && best.fundingAprPct !== null) return best.fundingAprPct;
    const rankable = nonOutlierListed.find((v) => !v.excludeFromBestFunding);
    if (rankable && rankable.fundingAprPct !== null) {
      return rankable.fundingAprPct;
    }
    return nonOutlierListed[0].fundingAprPct ?? 0;
  }

  const bestAny = venues.find(
    (v) => v.listed && v.isBestFunding && v.fundingAprPct !== null,
  );
  if (bestAny && bestAny.fundingAprPct !== null) return bestAny.fundingAprPct;
  const anyListed = venues.find((v) => v.listed && v.fundingAprPct !== null);
  return anyListed?.fundingAprPct ?? 0;
}

/**
 * Fable 5.2 safe sizing:
 *   R = capital * (riskPct / 100)
 *   s = min(baseStopPct, 0.4 * refLiqDistancePct)
 *   Safe Notional = R / (s / 100)
 */
export function calcSafeSizing(
  asset: AssetId,
  capitalUsd: number,
  riskPct: number,
  refLiqDistancePct: number,
): SafeSizingResult {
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
  const safeNotionalUsd =
    stopDistancePct > 0 && riskBudgetUsd > 0
      ? riskBudgetUsd / (stopDistancePct / 100)
      : 0;
  const impliedLeverage =
    safeCapital > 0 && safeNotionalUsd > 0 ? safeNotionalUsd / safeCapital : 0;

  return {
    riskBudgetUsd,
    baseStopPct,
    guardLimitPct,
    stopDistancePct,
    guardTriggered,
    safeNotionalUsd,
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

  const probs = calcLiquidationProbabilities(
    input.asset,
    leverage,
    input.variationalTrap,
  );
  const venues = evaluateVenues(
    input.asset,
    leverage,
    input.variationalTrap,
    input.direction,
    input.liveFeeds,
    input.nowMs,
  );
  const safeSizing = calcSafeSizing(
    input.asset,
    capitalUsd,
    riskPct,
    probs.refLiqDistancePct,
  );

  return {
    asset: input.asset,
    direction: input.direction,
    capitalUsd,
    leverage,
    riskPct,
    variationalTrap: input.variationalTrap,
    risk5d: probs.risk5d,
    risk20d: probs.risk20d,
    tier5d: getRiskTier(probs.risk5d),
    tier20d: getRiskTier(probs.risk20d),
    refLiqDistancePct: probs.refLiqDistancePct,
    venues,
    safeSizing,
    dailyAtr14Pct: spec.dailyAtr14Pct,
    backtest5xLiqDate: spec.backtest5xLiqDate,
  };
}
