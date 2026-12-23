import calibration from '../data/calibration.json';
import type { AssetId, Direction } from '../data/markets';
import initWasm, {
  initSync,
  simulate_position,
} from '../wasm/fable_risk_core.js';
import wasmUrl from '../wasm/fable_risk_core_bg.wasm?url';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** Heavier tails than a bell curve. The tested value, the same for every asset. */
export const STUDENT_T_NU = 5;

interface EngineClock {
  stepsPerYear: number;
  /** Engine steps in seven calendar days. */
  weekSteps: number;
  /** Closed markets move little, so each weekday gets its measured share of a week's movement. */
  hasMarketHours: boolean;
  /** The engine simulates the 1x basket and resets 3x every day. */
  isDaily3x: boolean;
}

const STOCK: EngineClock = {
  stepsPerYear: 252,
  weekSteps: 5,
  hasMarketHours: true,
  isDaily3x: false,
};

export const ENGINE_CLOCK: Record<AssetId, EngineClock> = {
  BTC: { stepsPerYear: 365, weekSteps: 7, hasMarketHours: false, isDaily3x: false },
  NVDA: STOCK,
  MU: STOCK,
  SOXL: { ...STOCK, isDaily3x: true },
};

/** Share of a stock's weekly movement that falls in the 24 hours from `startMs`. */
export function stockShareOfNext24h(startMs: number): number {
  const share = calibration.stockWeekdayShare; // Monday first, UTC days
  const today = (new Date(startMs).getUTCDay() + 6) % 7;
  const elapsed = (startMs % DAY_MS) / DAY_MS;
  return (1 - elapsed) * share[today] + elapsed * share[(today + 1) % 7];
}

export function clampFundingAprDecimal(rawDecimal: number): number {
  if (!Number.isFinite(rawDecimal)) return 0;
  return Math.min(2.0, Math.max(-2.0, rawDecimal));
}

export interface OddsRequest {
  asset: AssetId;
  direction: Direction;
  leverage: number;
  /** Maintenance margin as a decimal. */
  mm: number;
  /** Yearly volatility as a decimal, measured by trailingVolatility(). */
  annualVol: number;
  /** Yearly funding in percent. Zero leaves funding out. */
  fundingAprPct: number;
  /** When the position opens. */
  startMs: number;
}

export interface LiquidationOdds {
  within24hPct: number;
  within7dPct: number;
  elapsedMs: number;
}

let wasmReady = false;
let wasmInitPromise: Promise<void> | null = null;

/**
 * Loads and instantiates the real compiled Rust .wasm binary in the browser.
 * Never falls back to a JS mock; throws if WASM initialization fails.
 */
export async function ensureWasmReady(): Promise<void> {
  if (wasmReady) return;
  if (!wasmInitPromise) {
    wasmInitPromise = initWasm({ module_or_path: wasmUrl })
      .then(() => {
        // Trigger browser WASM JIT tier-up once so user-facing runs reflect steady-state latency.
        simulate_position(365, 0.6, 5, 5, 0.012, false, false, 0, false).free();
        wasmReady = true;
      })
      .catch((err) => {
        wasmInitPromise = null;
        throw err;
      });
  }
  await wasmInitPromise;
}

/**
 * Synchronous initialization from raw .wasm bytes (for Node/Vitest integration tests).
 */
export function initWasmFromBytes(wasmBytes: BufferSource): void {
  if (wasmReady) return;
  initSync({ module: wasmBytes });
  wasmReady = true;
}

/** Chance of liquidation within 24 hours and within 7 days, by the recipe tested in research/calibration. */
export function runLiquidationOdds(req: OddsRequest): LiquidationOdds {
  if (!wasmReady) throw new Error('Rust WASM engine not initialized');
  if (!(req.annualVol > 0)) throw new Error('Volatility is missing');
  const clock = ENGINE_CLOCK[req.asset];
  const funding = clampFundingAprDecimal(req.fundingAprPct / 100);

  const simulate = (engineVol: number) =>
    simulate_position(
      clock.stepsPerYear,
      clock.isDaily3x ? engineVol / 3 : engineVol,
      STUDENT_T_NU,
      req.leverage,
      req.mm,
      req.direction === 'SHORT',
      clock.isDaily3x,
      funding,
      funding !== 0,
    );
  // The engine only knows trading days, so the volatility carries the calendar:
  // variance of the window = annualVol^2 * (7 / 365) * share of the week, spread over its steps.
  const calendarVol = (shareOfWeek: number, steps: number) =>
    req.annualVol *
    Math.sqrt(((7 / 365) * shareOfWeek * clock.stepsPerYear) / steps);

  const week = simulate(
    clock.hasMarketHours ? calendarVol(1, clock.weekSteps) : req.annualVol,
  );
  const day = clock.hasMarketHours
    ? simulate(calendarVol(stockShareOfNext24h(req.startMs), 1))
    : week;
  try {
    return {
      within24hPct: day.liq_prob_at(1),
      within7dPct: week.liq_prob_at(clock.weekSteps),
      elapsedMs: week.elapsed_ms + (day === week ? 0 : day.elapsed_ms),
    };
  } finally {
    week.free();
    if (day !== week) day.free();
  }
}
