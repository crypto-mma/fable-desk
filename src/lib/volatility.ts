import type { AssetId } from '../data/markets';

const HOUR_MS = 3_600_000;
const WINDOW_HOURS = 720;
const MIN_COVERAGE = 0.95;
const FETCH_TIMEOUT_MS = 8_000;

/** A reading older than this is shown as old. Lighter closes a candle every hour. */
export const VOLATILITY_FRESH_MS = 3 * HOUR_MS;

/** Largest real hourly move in the tested prices is 0.21. A 3-for-2 stock split is 0.41. */
const SPLIT_LOG_MOVE = 0.4;

/** Over all tested windows the value was between 16% and 305% a year. A broken feed gives far less or far more. */
const BELIEVABLE_VOL = [0.05, 5] as const;

export const LIGHTER_CANDLES_URL =
  'https://mainnet.zklighter.elliot.ai/api/v1/markPriceCandles';

const LIGHTER_MARKET_ID: Record<AssetId, number> = {
  BTC: 1,
  NVDA: 110,
  MU: 164,
  SOXL: 197,
};

export interface HourlyClose {
  /** Opening time of the hour, UTC milliseconds. */
  t: number;
  close: number;
}

export interface VolatilityReading {
  /** Yearly volatility as a decimal, 0.42 for 42%. */
  annualVol: number;
  /** Closing time of the last hour used, UTC milliseconds. */
  asOfMs: number;
}

export interface VolatilityView extends VolatilityReading {
  isOld: boolean;
}

/**
 * The measure tested in research/calibration: square root of the sum of squared hourly log moves
 * over the 720 hours before `asOfMs`, scaled to a year by calendar time.
 */
export function trailingVolatility(
  bars: readonly HourlyClose[],
  asOfMs: number,
): number {
  const byHour = new Map(bars.map((bar) => [bar.t, bar.close]));
  let seen = 0;
  let sum = 0;
  let previous: number | null = null;
  for (let back = WINDOW_HOURS + 1; back >= 1; back -= 1) {
    const close = byHour.get(asOfMs - back * HOUR_MS);
    if (close === undefined) continue;
    if (!(close > 0)) throw new Error('Price is not positive');
    if (previous !== null) {
      const move = Math.log(close / previous);
      if (Math.abs(move) > SPLIT_LOG_MOVE) {
        throw new Error('Hourly jump looks like a stock split');
      }
      sum += move * move;
    }
    previous = close;
    seen += 1;
  }
  if (seen < MIN_COVERAGE * (WINDOW_HOURS + 1)) {
    throw new Error(`Only ${seen} hourly prices`);
  }
  const annualVol = Math.sqrt((sum * 365) / 30);
  if (!(annualVol >= BELIEVABLE_VOL[0] && annualVol <= BELIEVABLE_VOL[1])) {
    throw new Error(`Volatility ${annualVol} is not believable`);
  }
  return annualVol;
}

function parseCandles(payload: unknown): HourlyClose[] {
  const candles = (payload as { c?: unknown } | null)?.c;
  if (!Array.isArray(candles)) throw new Error('No candles in the answer');
  return candles.map((candle: { t: unknown; c: unknown }) => ({
    t: Number(candle.t),
    close: Number(candle.c),
  }));
}

/** Reads Lighter's hourly mark prices and measures volatility. Throws when they are missing, old or broken. */
export async function fetchVolatility(
  asset: AssetId,
  nowMs: number,
  fetchFn: typeof fetch = fetch,
): Promise<VolatilityReading> {
  const thisHour = Math.floor(nowMs / HOUR_MS) * HOUR_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  const page = async (fromHoursAgo: number, toHoursAgo: number) => {
    const query = new URLSearchParams({
      market_id: String(LIGHTER_MARKET_ID[asset]),
      resolution: '1h',
      start_timestamp: String(thisHour - fromHoursAgo * HOUR_MS),
      end_timestamp: String(thisHour - toHoursAgo * HOUR_MS - 1),
      count_back: String(fromHoursAgo - toHoursAgo),
    });
    const response = await fetchFn(`${LIGHTER_CANDLES_URL}?${query}`, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return parseCandles(await response.json());
  };
  try {
    const bars = (await Promise.all([page(724, 362), page(362, 0)]))
      .flat()
      .filter((bar) => bar.t < thisHour);
    const asOfMs = Math.max(...bars.map((bar) => bar.t)) + HOUR_MS;
    if (!(nowMs - asOfMs <= VOLATILITY_FRESH_MS)) {
      throw new Error('Latest price is old');
    }
    return { annualVol: trailingVolatility(bars, asOfMs), asOfMs };
  } finally {
    clearTimeout(timer);
  }
}

/** The newest value there is. Anything not measured in the last few hours is marked old. */
export function resolveVolatility(
  live: VolatilityReading | undefined,
  saved: VolatilityReading,
  nowMs: number,
): VolatilityView {
  if (!live) return { ...saved, isOld: true };
  return { ...live, isOld: nowMs - live.asOfMs > VOLATILITY_FRESH_MS };
}
