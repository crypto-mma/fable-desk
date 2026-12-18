import type { AssetId, Direction } from '../data/markets';
import initWasm, {
  default_seed,
  initSync,
  simulate_position,
} from '../wasm/fable_risk_core.js';
import wasmUrl from '../wasm/fable_risk_core_bg.wasm?url';

export type VolPreset = 'default' | 'normal' | 'high';

export interface AssetMcProfile {
  stepsPerYear: number;
  annualVol: number;
  nu: number;
  isSoxl: boolean;
}

/**
 * Calibrated Fable 5.2 parametric Student-t(nu) + Brownian Bridge defaults.
 * SOXL uses a 1x semiconductor basket proxy vol with daily 3x reset inside Rust WASM.
 */
export const ASSET_MC_PROFILES: Record<AssetId, AssetMcProfile> = {
  BTC: {
    stepsPerYear: 365,
    annualVol: 0.62,
    nu: 5.0,
    isSoxl: false,
  },
  NVDA: {
    stepsPerYear: 252,
    annualVol: 0.43,
    nu: 5.0,
    isSoxl: false,
  },
  MU: {
    stepsPerYear: 252,
    annualVol: 0.85,
    nu: 4.5,
    isSoxl: false,
  },
  SOXL: {
    stepsPerYear: 252,
    annualVol: 0.45,
    nu: 5.0,
    isSoxl: true,
  },
};

export interface VolPresetParams {
  annualVol: number;
  nu: number;
  stepsPerYear: number;
  isSoxl: boolean;
}

export function resolveVolPresetParams(
  asset: AssetId,
  preset: VolPreset,
): VolPresetParams {
  const base = ASSET_MC_PROFILES[asset];
  if (preset === 'normal') {
    return {
      stepsPerYear: base.stepsPerYear,
      annualVol: Number((base.annualVol * 0.8).toFixed(4)),
      nu: 6.0,
      isSoxl: base.isSoxl,
    };
  }
  if (preset === 'high') {
    return {
      stepsPerYear: base.stepsPerYear,
      annualVol: Number((base.annualVol * 1.35).toFixed(4)),
      nu: 3.5,
      isSoxl: base.isSoxl,
    };
  }
  return {
    stepsPerYear: base.stepsPerYear,
    annualVol: base.annualVol,
    nu: base.nu,
    isSoxl: base.isSoxl,
  };
}

export function clampFundingAprDecimal(rawDecimal: number): number {
  if (!Number.isFinite(rawDecimal)) return 0;
  return Math.min(2.0, Math.max(-2.0, rawDecimal));
}

export interface WasmSimulationRequest {
  asset: AssetId;
  direction: Direction;
  leverage: number;
  mm: number;
  volPreset: VolPreset;
  fundingAprPct: number;
  includeFunding: boolean;
  seed?: bigint;
}

export interface WasmMonteCarloResult {
  liqProb5d: number;
  liqProb20d: number;
  liqProb60d: number;
  medianReturnPct: number;
  p05ReturnPct: number;
  p01ReturnPct: number;
  cvar95Pct: number;
  p95MaxDdPct: number;
  p99MaxDdPct: number;
  medianDaysToLiq: number | null;
  elapsedMs: number;
  seed: bigint;
  seedHex: string;
  paths: number;
  steps: number;
  stepsPerYear: number;
  annualVol: number;
  nu: number;
  isSoxl: boolean;
  fundingAprDecimal: number;
  includeFunding: boolean;
}

let wasmReady = false;
let wasmInitPromise: Promise<void> | null = null;

export function isWasmInitialized(): boolean {
  return wasmReady;
}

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
        const warm = simulate_position(
          365,
          0.62,
          5.0,
          5.0,
          0.01,
          false,
          false,
          0.0,
          false,
          default_seed(),
        );
        warm.free();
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

export function getDefaultWasmSeed(): bigint {
  if (!wasmReady) {
    throw new Error('Rust WASM engine not initialized');
  }
  return default_seed();
}

export function runWasmMonteCarlo(
  req: WasmSimulationRequest,
): WasmMonteCarloResult {
  if (!wasmReady) {
    throw new Error('Rust WASM engine not initialized');
  }
  const profile = resolveVolPresetParams(req.asset, req.volPreset);
  const rawFundingDecimal = Number.isFinite(req.fundingAprPct)
    ? req.fundingAprPct / 100
    : 0;
  const clampedFunding = clampFundingAprDecimal(rawFundingDecimal);
  const seed = req.seed ?? default_seed();

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const out = simulate_position(
    profile.stepsPerYear,
    profile.annualVol,
    profile.nu,
    req.leverage,
    req.mm,
    req.direction === 'SHORT',
    profile.isSoxl,
    clampedFunding,
    req.includeFunding,
    seed,
  );
  const outerMs =
    (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;

  try {
    const reportedMs =
      Number.isFinite(out.elapsed_ms) && out.elapsed_ms > 0
        ? out.elapsed_ms
        : Math.max(0, outerMs);
    const outSeed = out.seed;
    return {
      liqProb5d: out.liq_prob_5d,
      liqProb20d: out.liq_prob_20d,
      liqProb60d: out.liq_prob_60d,
      medianReturnPct: out.median_return_pct,
      p05ReturnPct: out.p05_return_pct,
      p01ReturnPct: out.p01_return_pct,
      cvar95Pct: out.cvar_95_pct,
      p95MaxDdPct: out.p95_max_dd_pct,
      p99MaxDdPct: out.p99_max_dd_pct,
      medianDaysToLiq:
        out.median_days_to_liq === undefined ? null : out.median_days_to_liq,
      elapsedMs: reportedMs,
      seed: outSeed,
      seedHex: `0x${outSeed.toString(16).toUpperCase()}`,
      paths: 10_000,
      steps: 60,
      stepsPerYear: profile.stepsPerYear,
      annualVol: profile.annualVol,
      nu: profile.nu,
      isSoxl: profile.isSoxl,
      fundingAprDecimal: clampedFunding,
      includeFunding: req.includeFunding,
    };
  } finally {
    out.free();
  }
}
