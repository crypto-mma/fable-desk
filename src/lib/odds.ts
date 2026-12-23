import type { VolatilityView } from './volatility';
import type { LiquidationOdds } from './wasmRisk';

/** Multipliers a reader can try. Only `measured` was tested. */
export const VOLATILITY_CHOICES = {
  measured: 1,
  calmer: 0.8,
  wilder: 1.35,
} as const;
export type VolatilityChoice = keyof typeof VOLATILITY_CHOICES;

/** Why the chances on screen are, or are not, the ones that were tested. */
export type OddsBasis =
  | 'tested'
  | 'whatIf'
  | 'oldVolatility'
  | 'entryMargin'
  | 'noFunding';

export interface OddsView extends LiquidationOdds {
  volatility: VolatilityView;
  /** When the simulated position opens: the start of the current hour. */
  startMs: number;
  choice: VolatilityChoice;
  /** Yearly funding used, in percent. Null when funding was left out. */
  fundingAprPct: number | null;
  basis: OddsBasis;
}

export function resolveOddsBasis(input: {
  choice: VolatilityChoice;
  volatilityIsOld: boolean;
  entryMargin: boolean;
  fundingIncluded: boolean;
}): OddsBasis {
  if (input.choice !== 'measured') return 'whatIf';
  if (input.volatilityIsOld) return 'oldVolatility';
  if (input.entryMargin) return 'entryMargin';
  if (!input.fundingIncluded) return 'noFunding';
  return 'tested';
}
