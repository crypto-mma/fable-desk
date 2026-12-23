import {
  ASSETS,
  type AssetId,
  type Lang,
  SNAPSHOT_TIMESTAMP_KST,
  VENUES,
  type VenueId,
} from '../data/markets';

export const LIVE_FETCH_TIMEOUT_MS = 5_000;
export const AUTO_REFRESH_INTERVAL_MS = 60_000;
export const MIN_AUTO_REFRESH_INTERVAL_MS = 30_000;
export const LIVE_FRESH_MAX_AGE_MS = 2 * 60_000;
export const STALE_MAX_AGE_MS = 10 * 60_000;
export const OUTLIER_FUNDING_APR_PCT = 200;
export const OUTLIER_SPREAD_BPS = 100;

export const VENUE_API_URLS: Record<VenueId, string> = {
  Pacifica: 'https://api.pacifica.fi/api/v1/info/prices',
  Arcus: 'https://api.arcus.xyz/v1/markets',
  Variational:
    'https://omni-client-api.prod.ap-northeast-1.variational.io/metadata/v2/stats',
  RISEx: 'https://api.rise.trade/v1/markets',
};

export type VenueFreshness = 'live' | 'stale' | 'snapshot';

export type OutlierReason =
  | 'funding_gt_200'
  | 'spread_gt_100bps'
  | 'non_positive_mark';

export interface LiveAssetQuote {
  asset: AssetId;
  fundingAprPct: number;
  funding8hPct: number;
  markPrice: number | null;
  spreadBps: number | null;
  mm: number | null;
  maxLeverage: number | null;
  isOutlier: boolean;
  outlierReasons: OutlierReason[];
  clampedFundingAprDecimal: number;
}

export interface VenueFeedState {
  venue: VenueId;
  url: string;
  source: 'live' | 'snapshot';
  fetchedAtMs: number | null;
  quotes: Partial<Record<AssetId, LiveAssetQuote>>;
  error: string | null;
}

export type LiveVenuesState = Record<VenueId, VenueFeedState>;

export function clampRefreshIntervalMs(intervalMs: number): number {
  if (!Number.isFinite(intervalMs)) return AUTO_REFRESH_INTERVAL_MS;
  return Math.max(MIN_AUTO_REFRESH_INTERVAL_MS, Math.round(intervalMs));
}

/** Converts an 8-hour funding decimal (e.g. 0.0001 = 0.01%/8h) to annualized APR%. */
export function annualizeFunding8hPct(rate8hDecimal: number): number {
  if (!Number.isFinite(rate8hDecimal)) return Number.NaN;
  return rate8hDecimal * 1095 * 100;
}

/** Converts a 1-hour funding decimal (e.g. 0.0000125 = 0.00125%/1h) to annualized APR%. */
export function annualizeFunding1hPct(rate1hDecimal: number): number {
  if (!Number.isFinite(rate1hDecimal)) return Number.NaN;
  return rate1hDecimal * 8760 * 100;
}

/** Clamps an APR% value into the Rust WASM decimal range [-2.0, +2.0], NaN/Inf -> 0. */
export function clampFundingAprPctForWasm(aprPct: number | null): number {
  if (aprPct === null || !Number.isFinite(aprPct)) return 0;
  return Math.min(2.0, Math.max(-2.0, aprPct / 100));
}

export function detectQuoteOutlier(input: {
  fundingAprPct: number | null;
  spreadBps: number | null;
  markPrice: number | null;
}): { isOutlier: boolean; reasons: OutlierReason[] } {
  const reasons: OutlierReason[] = [];
  if (
    input.fundingAprPct !== null &&
    (!Number.isFinite(input.fundingAprPct) ||
      Math.abs(input.fundingAprPct) > OUTLIER_FUNDING_APR_PCT)
  ) {
    reasons.push('funding_gt_200');
  }
  if (
    input.spreadBps !== null &&
    (!Number.isFinite(input.spreadBps) || input.spreadBps > OUTLIER_SPREAD_BPS)
  ) {
    reasons.push('spread_gt_100bps');
  }
  if (
    input.markPrice !== null &&
    (!Number.isFinite(input.markPrice) || input.markPrice <= 0)
  ) {
    reasons.push('non_positive_mark');
  }
  return { isOutlier: reasons.length > 0, reasons };
}

export function resolveVenueFreshness(
  feed: Pick<VenueFeedState, 'source' | 'fetchedAtMs'>,
  nowMs: number = Date.now(),
): VenueFreshness {
  if (feed.source !== 'live' || feed.fetchedAtMs === null) {
    return 'snapshot';
  }
  const ageMs = Math.max(0, nowMs - feed.fetchedAtMs);
  if (ageMs < LIVE_FRESH_MAX_AGE_MS) return 'live';
  if (ageMs <= STALE_MAX_AGE_MS) return 'stale';
  return 'snapshot';
}

export function createSnapshotVenuesState(): LiveVenuesState {
  return {
    Pacifica: {
      venue: 'Pacifica',
      url: VENUE_API_URLS.Pacifica,
      source: 'snapshot',
      fetchedAtMs: null,
      quotes: {},
      error: null,
    },
    Arcus: {
      venue: 'Arcus',
      url: VENUE_API_URLS.Arcus,
      source: 'snapshot',
      fetchedAtMs: null,
      quotes: {},
      error: null,
    },
    Variational: {
      venue: 'Variational',
      url: VENUE_API_URLS.Variational,
      source: 'snapshot',
      fetchedAtMs: null,
      quotes: {},
      error: null,
    },
    RISEx: {
      venue: 'RISEx',
      url: VENUE_API_URLS.RISEx,
      source: 'snapshot',
      fetchedAtMs: null,
      quotes: {},
      error: null,
    },
  };
}

function toFiniteNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function matchAssetSymbol(raw: unknown): AssetId | null {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  const base = upper.split(/[-/_]/)[0];
  return (ASSETS as readonly string[]).includes(base) ? (base as AssetId) : null;
}

function buildQuote(params: {
  asset: AssetId;
  fundingAprPct: number;
  markPrice: number | null;
  spreadBps: number | null;
  mm?: number | null;
  maxLeverage?: number | null;
}): LiveAssetQuote {
  const { isOutlier, reasons } = detectQuoteOutlier({
    fundingAprPct: params.fundingAprPct,
    spreadBps: params.spreadBps,
    markPrice: params.markPrice,
  });
  return {
    asset: params.asset,
    fundingAprPct: params.fundingAprPct,
    funding8hPct: params.fundingAprPct / 1095,
    markPrice: params.markPrice,
    spreadBps: params.spreadBps,
    mm: params.mm ?? null,
    maxLeverage: params.maxLeverage ?? null,
    isOutlier,
    outlierReasons: reasons,
    clampedFundingAprDecimal: clampFundingAprPctForWasm(params.fundingAprPct),
  };
}

/**
 * Pacifica /api/v1/info/prices parser:
 * funding is a 1-hour decimal rate -> APR% = funding * 8760 * 100.
 */
export function parsePacificaPayload(
  payload: unknown,
): Partial<Record<AssetId, LiveAssetQuote>> {
  const quotes: Partial<Record<AssetId, LiveAssetQuote>> = {};
  if (!payload || typeof payload !== 'object') return quotes;
  const items = (payload as { data?: unknown }).data;
  if (!Array.isArray(items)) return quotes;

  for (const row of items) {
    if (!row || typeof row !== 'object') continue;
    const rec = row as Record<string, unknown>;
    const asset = matchAssetSymbol(rec.symbol);
    if (!asset) continue;
    const funding1h = toFiniteNumber(rec.funding);
    if (funding1h === null) continue;
    const markPrice = toFiniteNumber(rec.mark);
    quotes[asset] = buildQuote({
      asset,
      fundingAprPct: annualizeFunding1hPct(funding1h),
      markPrice,
      spreadBps: null,
    });
  }
  return quotes;
}

/**
 * Arcus /v1/markets parser:
 * fundingRate is a 1-hour decimal rate -> APR% = fundingRate * 8760 * 100.
 */
export function parseArcusPayload(
  payload: unknown,
): Partial<Record<AssetId, LiveAssetQuote>> {
  const quotes: Partial<Record<AssetId, LiveAssetQuote>> = {};
  if (!payload || typeof payload !== 'object') return quotes;
  const markets = (payload as { markets?: unknown }).markets;
  if (!Array.isArray(markets)) return quotes;

  for (const row of markets) {
    if (!row || typeof row !== 'object') continue;
    const rec = row as Record<string, unknown>;
    const asset = matchAssetSymbol(rec.baseAsset ?? rec.marketDisplayName);
    if (!asset) continue;
    const funding1h = toFiniteNumber(rec.fundingRate);
    if (funding1h === null) continue;
    const markPrice = toFiniteNumber(rec.markPrice);
    const mm = toFiniteNumber(rec.maintenanceMarginFraction);
    const imf = toFiniteNumber(rec.initialMarginFraction);
    const maxLeverage = imf !== null && imf > 0 ? Math.round(1 / imf) : null;
    quotes[asset] = buildQuote({
      asset,
      fundingAprPct: annualizeFunding1hPct(funding1h),
      markPrice,
      spreadBps: null,
      mm,
      maxLeverage,
    });
  }
  return quotes;
}

/**
 * Variational /metadata/v2/stats parser (also compatible with v1 /metadata/stats).
 * Uses interval_rate scaled by interval_seconds (8h -> *1095, 1h -> *8760) or annualized_rate.
 */
export function parseVariationalPayload(
  payload: unknown,
): Partial<Record<AssetId, LiveAssetQuote>> {
  const quotes: Partial<Record<AssetId, LiveAssetQuote>> = {};
  if (!payload || typeof payload !== 'object') return quotes;
  const listings = (payload as { listings?: unknown }).listings;
  if (!Array.isArray(listings)) return quotes;

  for (const row of listings) {
    if (!row || typeof row !== 'object') continue;
    const rec = row as Record<string, unknown>;
    const rawTicker = typeof rec.ticker === 'string' ? rec.ticker.trim().toUpperCase() : '';
    // Match exact symbol or *-PERP (skip unrelated derivative tickers)
    const isDirectPerp =
      (ASSETS as readonly string[]).includes(rawTicker) ||
      ASSETS.some((a) => rawTicker === `${a}-PERP`);
    if (!isDirectPerp) continue;
    const asset = matchAssetSymbol(rawTicker);
    if (!asset) continue;

    let fundingAprPct: number | null = null;
    const fundingObj = rec.funding;
    if (fundingObj && typeof fundingObj === 'object') {
      const fRec = fundingObj as Record<string, unknown>;
      const lastObj =
        fRec.last && typeof fRec.last === 'object'
          ? (fRec.last as Record<string, unknown>)
          : null;
      const intervalSec = toFiniteNumber(fRec.interval_seconds);
      const intervalRate = lastObj ? toFiniteNumber(lastObj.interval_rate) : null;
      const annRate = lastObj ? toFiniteNumber(lastObj.annualized_rate) : null;

      if (intervalRate !== null && intervalSec === 28_800) {
        fundingAprPct = annualizeFunding8hPct(intervalRate);
      } else if (intervalRate !== null && intervalSec === 3_600) {
        fundingAprPct = annualizeFunding1hPct(intervalRate);
      } else if (annRate !== null) {
        fundingAprPct = annRate * 100;
      }
    } else {
      const legacyAnnual = toFiniteNumber(rec.funding_rate);
      if (legacyAnnual !== null) {
        fundingAprPct = legacyAnnual * 100;
      }
    }
    if (fundingAprPct === null) continue;

    const markPrice = toFiniteNumber(rec.mark_price);
    const spreadBps = toFiniteNumber(rec.base_spread_bps);
    quotes[asset] = buildQuote({
      asset,
      fundingAprPct,
      markPrice,
      spreadBps,
    });
  }
  return quotes;
}

/**
 * RISEx /v1/markets parser:
 * funding_rate_8h is an 8-hour decimal rate -> APR% = funding_rate_8h * 1095 * 100.
 */
export function parseRisexPayload(
  payload: unknown,
): Partial<Record<AssetId, LiveAssetQuote>> {
  const quotes: Partial<Record<AssetId, LiveAssetQuote>> = {};
  if (!payload || typeof payload !== 'object') return quotes;
  const data = (payload as { data?: unknown }).data;
  const markets =
    data && typeof data === 'object'
      ? (data as { markets?: unknown }).markets
      : null;
  if (!Array.isArray(markets)) return quotes;

  for (const row of markets) {
    if (!row || typeof row !== 'object') continue;
    const rec = row as Record<string, unknown>;
    const cfg =
      rec.config && typeof rec.config === 'object'
        ? (rec.config as Record<string, unknown>)
        : null;
    const asset = matchAssetSymbol(rec.base_asset_symbol ?? cfg?.name);
    if (!asset) continue;
    const funding8h = toFiniteNumber(rec.funding_rate_8h);
    if (funding8h === null) continue;
    const markPrice = toFiniteNumber(rec.mark_price);
    const mmFactor = cfg ? toFiniteNumber(cfg.maintenance_margin_factor) : null;
    const mm = mmFactor !== null && mmFactor > 0 ? 1 / mmFactor : null;
    const maxLeverage = cfg ? toFiniteNumber(cfg.max_leverage) : null;

    quotes[asset] = buildQuote({
      asset,
      fundingAprPct: annualizeFunding8hPct(funding8h),
      markPrice,
      spreadBps: null,
      mm,
      maxLeverage,
    });
  }
  return quotes;
}

const PARSERS: Record<
  VenueId,
  (payload: unknown) => Partial<Record<AssetId, LiveAssetQuote>>
> = {
  Pacifica: parsePacificaPayload,
  Arcus: parseArcusPayload,
  Variational: parseVariationalPayload,
  RISEx: parseRisexPayload,
};

async function fetchVenueWithTimeout(
  venue: VenueId,
  fetchFn: typeof fetch,
  timeoutMs: number,
  nowMs: number,
): Promise<VenueFeedState> {
  const url = VENUE_API_URLS[venue];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const json = await response.json();
    const quotes = PARSERS[venue](json);
    if (Object.keys(quotes).length === 0) {
      throw new Error('No supported markets parsed');
    }
    return {
      venue,
      url,
      source: 'live',
      fetchedAtMs: nowMs,
      quotes,
      error: null,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === 'AbortError'
          ? `Timeout after ${timeoutMs}ms`
          : err.message
        : String(err);
    return {
      venue,
      url,
      source: 'snapshot',
      fetchedAtMs: null,
      quotes: {},
      error: message,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches all 4 public venue APIs concurrently with Promise.allSettled and a 5s timeout.
 * CORS-blocked, timed-out, or errored venues fall back cleanly to Snapshot (2026-12-18 KST)
 * or retain a previous live quote only while within the 10-minute stale window.
 */
export async function fetchAllLiveVenues(options?: {
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  nowMs?: number;
  previous?: LiveVenuesState;
}): Promise<LiveVenuesState> {
  const fetchFn = options?.fetchFn ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = options?.timeoutMs ?? LIVE_FETCH_TIMEOUT_MS;
  const nowMs = options?.nowMs ?? Date.now();
  const previous = options?.previous;

  const settled = await Promise.allSettled(
    VENUES.map((venue) =>
      fetchVenueWithTimeout(venue, fetchFn, timeoutMs, nowMs),
    ),
  );

  const next = createSnapshotVenuesState();
  VENUES.forEach((venue, idx) => {
    const outcome = settled[idx];
    if (outcome.status === 'fulfilled' && outcome.value.source === 'live') {
      next[venue] = outcome.value;
      return;
    }

    const prevFeed = previous?.[venue];
    if (
      prevFeed &&
      prevFeed.source === 'live' &&
      resolveVenueFreshness(prevFeed, nowMs) !== 'snapshot'
    ) {
      next[venue] = {
        ...prevFeed,
        error:
          outcome.status === 'fulfilled'
            ? outcome.value.error
            : String(outcome.reason),
      };
      return;
    }

    next[venue] =
      outcome.status === 'fulfilled'
        ? outcome.value
        : {
            venue,
            url: VENUE_API_URLS[venue],
            source: 'snapshot',
            fetchedAtMs: null,
            quotes: {},
            error: String(outcome.reason),
          };
  });

  return next;
}

export const SNAPSHOT_DATE_ISO = '2026-12-18';

export function getSnapshotBadgeDate(): string {
  return SNAPSHOT_TIMESTAMP_KST;
}

/** Formats a UTC epoch ms timestamp into KST (UTC+9) HH:MM string deterministically. */
export function formatKstHHMM(timestampMs: number): string {
  const kstDate = new Date(timestampMs + 9 * 60 * 60 * 1000);
  const hh = String(kstDate.getUTCHours()).padStart(2, '0');
  const mm = String(kstDate.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export type VenueSourceMode = 'all_live' | 'mixed' | 'all_snapshot';

export interface VenueSourceSummary {
  mode: VenueSourceMode;
  liveCount: number;
  /** Last read 2 to 10 minutes ago, because newer requests failed. */
  staleVenues: VenueId[];
  snapshotVenues: VenueId[];
  latestFetchedAtMs: number | null;
  latestTimeKst: string | null;
}

export function summarizeVenueSources(
  venues: ReadonlyArray<{
    venue: VenueId;
    listed: boolean;
    freshness: VenueFreshness;
    fetchedAtMs: number | null;
  }>,
): VenueSourceSummary {
  const listed = venues.filter((v) => v.listed);
  let liveCount = 0;
  const staleVenues: VenueId[] = [];
  const snapshotVenues: VenueId[] = [];
  let latestFetchedAtMs: number | null = null;

  for (const row of listed) {
    if (row.freshness !== 'snapshot') {
      if (row.freshness === 'live') liveCount += 1;
      else staleVenues.push(row.venue);
      if (
        row.fetchedAtMs !== null &&
        (latestFetchedAtMs === null || row.fetchedAtMs > latestFetchedAtMs)
      ) {
        latestFetchedAtMs = row.fetchedAtMs;
      }
    } else {
      snapshotVenues.push(row.venue);
    }
  }

  const mode: VenueSourceMode =
    snapshotVenues.length === listed.length
      ? 'all_snapshot'
      : liveCount === listed.length
        ? 'all_live'
        : 'mixed';

  return {
    mode,
    liveCount,
    staleVenues,
    snapshotVenues,
    latestFetchedAtMs,
    latestTimeKst:
      latestFetchedAtMs !== null ? formatKstHHMM(latestFetchedAtMs) : null,
  };
}

export function formatVenueSourceLine(
  summary: VenueSourceSummary,
  lang: Lang,
): string {
  if (summary.mode === 'all_snapshot') {
    return lang === 'ko'
      ? `스냅샷 ${SNAPSHOT_TIMESTAMP_KST} · 거래소 공개 데이터`
      : `Snapshot ${SNAPSHOT_TIMESTAMP_KST} · Public venue data`;
  }
  const timeLabel = summary.latestTimeKst
    ? `${summary.latestTimeKst} KST`
    : SNAPSHOT_TIMESTAMP_KST;
  if (summary.mode === 'all_live') {
    return lang === 'ko'
      ? `펀딩: ${summary.liveCount}곳 실시간 (${timeLabel})`
      : `Funding: ${summary.liveCount} live (${timeLabel})`;
  }
  const stale = summary.staleVenues.join(', ');
  const old = summary.snapshotVenues.join(', ');
  const parts =
    lang === 'ko'
      ? [
          summary.liveCount > 0 && `${summary.liveCount}곳 실시간 (${timeLabel})`,
          stale && `${stale} 몇 분 전 값`,
          old && `${old} 스냅샷 ${SNAPSHOT_DATE_ISO}`,
        ]
      : [
          summary.liveCount > 0 && `${summary.liveCount} live (${timeLabel})`,
          stale && `${stale} a few minutes old`,
          old && `${old} snapshot ${SNAPSHOT_DATE_ISO}`,
        ];
  return `${lang === 'ko' ? '펀딩' : 'Funding'}: ${parts.filter(Boolean).join(', ')}`;
}
