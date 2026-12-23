import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { ASSETS, type AssetId, type Direction, MARKET_DATA } from '../data/markets';
import { fetchVolatility } from '../lib/volatility';
import { initWasmFromBytes, runLiquidationOdds } from '../lib/wasmRisk';

/**
 * The page must say what was tested. An artificial price path, stretched to each position's tested volatility, goes
 * in through the page's own fetch, volatility, calendar and engine code. Out must come the predictions that were
 * scored in research/calibration. Both sides are 10,000 simulated paths with different seeds, so they may differ by
 * sampling noise only.
 */
interface GatePosition {
  startMs: number;
  days: number;
  side: Direction;
  leverage: number;
  fundingAprPct: number;
  vol30d: number;
  tested: number;
}
interface Gate {
  /** Candles in `path` that opened before the position did. */
  hoursBefore: number;
  /** Log prices for a volatility of 1. Null where the source skipped an hour. */
  path: (number | null)[];
  positions: Record<AssetId, GatePosition[]>;
}

const HOUR_MS = 3_600_000;
const PATHS = 10_000;
const gate: Gate = JSON.parse(
  readFileSync(new URL('./fixtures/calibrationGate.json', import.meta.url), 'utf8'),
);

/** The markets on Lighter, written out here so that a wrong id in the page's code fails. */
const LIGHTER_MARKET_ID: Record<AssetId, string> = { BTC: '1', NVDA: '110', MU: '164', SOXL: '197' };

/** Answers like Lighter, for one asset only: the last `count_back` candles that opened by `end_timestamp`. */
function lighterServing(asset: AssetId, position: GatePosition): typeof fetch {
  return async (input) => {
    const query = new URL(String(input)).searchParams;
    if (query.get('market_id') !== LIGHTER_MARKET_ID[asset]) {
      return new Response(JSON.stringify({ code: 200, r: '1h', c: [] }));
    }
    const end = Number(query.get('end_timestamp'));
    const c = gate.path
      .map((log, i) => ({
        t: position.startMs + (i - gate.hoursBefore) * HOUR_MS,
        c: log === null ? null : 100 * Math.exp(position.vol30d * log),
      }))
      .filter((bar) => bar.c !== null && bar.t <= end)
      .slice(-Number(query.get('count_back')));
    return new Response(JSON.stringify({ code: 200, r: '1h', c }));
  };
}

function pageChance(asset: AssetId, position: GatePosition, annualVol: number): number {
  const odds = runLiquidationOdds({
    asset,
    direction: position.side,
    leverage: position.leverage,
    mm: MARKET_DATA[asset].refMm,
    annualVol,
    fundingAprPct: position.fundingAprPct,
    startMs: position.startMs,
  });
  return (position.days === 1 ? odds.within24hPct : odds.within7dPct) / 100;
}

/** Gap in standard errors of the difference between two independent 10,000-path answers. */
function noiseUnits(page: number, tested: number): number {
  const p = Math.max((page + tested) / 2, 5 / PATHS);
  return (page - tested) / Math.sqrt((2 * p * (1 - p)) / PATHS);
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

describe('the page reproduces the tested predictions', () => {
  beforeAll(() => {
    initWasmFromBytes(
      readFileSync(new URL('../wasm/fable_risk_core_bg.wasm', import.meta.url)),
    );
  });

  it('covers at least 200 past positions, every page asset, weekday, side and leverage', () => {
    const all = ASSETS.flatMap((asset) => gate.positions[asset]);
    expect(all.length).toBeGreaterThanOrEqual(200);
    for (const asset of ASSETS) {
      const positions = gate.positions[asset];
      expect(positions.length).toBeGreaterThanOrEqual(100);
      expect(new Set(positions.map((p) => new Date(p.startMs).getUTCDay())).size).toBe(7);
      expect(new Set(positions.map((p) => `${p.side}${p.leverage}${p.days}`)).size).toBe(16);
    }
  });

  it.each([...ASSETS])(
    '%s: volatility and chances match within sampling noise',
    async (asset) => {
      const units: number[] = [];
      const gaps: number[] = [];
      const volatility = new Map<number, number>();
      for (const position of gate.positions[asset]) {
        if (!volatility.has(position.startMs)) {
          const reading = await fetchVolatility(
            asset,
            position.startMs,
            lighterServing(asset, position),
          );
          expect(reading.asOfMs).toBe(position.startMs);
          expect(Math.abs(reading.annualVol - position.vol30d)).toBeLessThan(2e-5);
          volatility.set(position.startMs, reading.annualVol);
        }
        const page = pageChance(asset, position, volatility.get(position.startMs)!);
        units.push(noiseUnits(page, position.tested));
        gaps.push(page - position.tested);
      }
      const worst = Math.max(...units.map(Math.abs));
      const spread = Math.sqrt(mean(units.map((u) => u * u)));
      console.log(
        `${asset}: ${units.length} positions, mean gap ${(100 * mean(gaps)).toFixed(2)} points, largest ${(100 * Math.max(...gaps.map(Math.abs))).toFixed(2)} points = ${worst.toFixed(1)} standard errors, spread ${spread.toFixed(2)} (1 is pure noise)`,
      );
      expect(worst).toBeLessThan(4.5);
      expect(spread).toBeLessThan(1.4);
      expect(Math.abs(mean(gaps))).toBeLessThan(0.005);
    },
    120_000,
  );

  it('notices a wrong recipe: the old typed-in NVDA volatility does not pass', () => {
    const worst = Math.max(
      ...gate.positions.NVDA
        .slice(0, 40)
        .map((p) => Math.abs(noiseUnits(pageChance('NVDA', p, 0.43), p.tested))),
    );
    expect(worst).toBeGreaterThan(10);
  }, 60_000);
});
