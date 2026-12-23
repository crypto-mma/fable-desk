import { useEffect, useRef, useState } from 'react';
import savedVolatility from '../data/savedVolatility.json';
import type { AssetId } from '../data/markets';
import {
  fetchVolatility,
  resolveVolatility,
  type VolatilityReading,
  type VolatilityView,
} from './volatility';

const HOUR_MS = 3_600_000;
const RETRY_MS = 5 * 60_000;

/**
 * Measured volatility for one asset, refreshed every hour. Null only while the first request runs.
 * When fresh prices cannot be loaded it returns the last value there is, marked old.
 * A higher `refreshes` asks again at once instead of waiting for the next try.
 */
export function useVolatility(
  asset: AssetId,
  nowMs: number,
  refreshes: number,
): VolatilityView | null {
  const [live, setLive] = useState<Partial<Record<AssetId, VolatilityReading>>>({});
  const [tried, setTried] = useState<Partial<Record<AssetId, boolean>>>({});
  const nextTryMs = useRef<Partial<Record<AssetId, number>>>({});
  const refreshesSeen = useRef(refreshes);

  useEffect(() => {
    if (refreshesSeen.current !== refreshes) {
      refreshesSeen.current = refreshes;
      nextTryMs.current = {};
    }
    if (nowMs < (nextTryMs.current[asset] ?? 0)) return;
    nextTryMs.current[asset] = nowMs + RETRY_MS;
    fetchVolatility(asset, nowMs)
      .then((reading) => {
        // The next candle closes one hour later. A minute gives Lighter time to publish it.
        // When it is late, that time has passed already; wait a minute between tries.
        nextTryMs.current[asset] = Math.max(
          reading.asOfMs + HOUR_MS + 60_000,
          nowMs + 60_000,
        );
        setLive((prev) => ({ ...prev, [asset]: reading }));
      })
      .catch(() => {
        // The view below keeps the last value and marks it old.
      })
      .finally(() => setTried((prev) => ({ ...prev, [asset]: true })));
  }, [asset, nowMs, refreshes]);

  if (!live[asset] && !tried[asset]) return null;
  return resolveVolatility(live[asset], savedVolatility[asset], nowMs);
}
