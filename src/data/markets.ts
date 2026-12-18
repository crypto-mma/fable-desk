export type AssetId = 'BTC' | 'NVDA' | 'MU' | 'SOXL';
export type Direction = 'LONG' | 'SHORT';
export type VenueId = 'Pacifica' | 'Arcus' | 'Variational' | 'RISEx';
export type Lang = 'en' | 'ko';
export type CardAspect = '16:9' | '4:5';

export const ASSETS: readonly AssetId[] = ['BTC', 'NVDA', 'MU', 'SOXL'] as const;
export const VENUES: readonly VenueId[] = [
  'Pacifica',
  'Arcus',
  'Variational',
  'RISEx',
] as const;

export const SNAPSHOT_TIMESTAMP_KST = '2026-12-18 KST';
export const GITHUB_REPO_URL = 'https://github.com/crypto-mma/fable-desk';

export interface VenueMarketData {
  listed: boolean;
  /** Annualized funding rate in percent (e.g. 10.95 for 10.95% APR). */
  fundingAprPct: number | null;
  /** Maintenance margin as decimal (e.g. 0.01 for 1.00%). */
  mm: number | null;
  /** Maximum supported leverage on this venue for this asset. */
  maxLeverage: number | null;
  /** Optional concise factual note for this venue/asset pair. */
  noteEn?: string;
  noteKo?: string;
  /** Optional funding range display override label (e.g. "35~49%", "~30%"). */
  fundingRangeLabel?: string;
  /** Exclude range-only venues from lowest/best funding comparison. */
  excludeFromBestFunding?: boolean;
}

export interface RiskAnchor {
  /** Leverage at which this anchor applies. */
  leverage: number;
  /** Whether this anchor uses Variational entry-leverage trap MM = 0.5 / L. */
  trapMode: boolean;
  /** 5-day liquidation probability in percent (0-100). */
  risk5d: number;
  /** 20-day liquidation probability in percent (0-100). */
  risk20d: number;
}

export interface AssetSpec {
  id: AssetId;
  nameEn: string;
  nameKo: string;
  /** Daily ATR(14) in percent. */
  dailyAtr14Pct: number;
  /** Base 1h ATR stop distance s = 2.0 x 1h ATR, in percent. */
  baseStopPct: number;
  /** Reference safe maintenance margin (Variational max-leverage mode) for risk model. */
  refMm: number;
  /** Historical 150-trading-day 5x buy-and-hold liquidation date (YYYY-MM-DD). */
  backtest5xLiqDate: string;
  /** Optional proxy label for synthetic baskets such as SOXL. */
  proxyNoteEn?: string;
  proxyNoteKo?: string;
  /** Exact anchor points for barrier/log-distance probability model. */
  anchors: readonly RiskAnchor[];
  venues: Record<VenueId, VenueMarketData>;
}

export const MARKET_DATA: Record<AssetId, AssetSpec> = {
  BTC: {
    id: 'BTC',
    nameEn: 'BTC',
    nameKo: 'BTC',
    dailyAtr14Pct: 8.1,
    baseStopPct: 3.3,
    refMm: 0.01,
    backtest5xLiqDate: '2026-12-03',
    anchors: [
      { leverage: 5, trapMode: false, risk5d: 3, risk20d: 20 },
      { leverage: 7, trapMode: false, risk5d: 7, risk20d: 23 },
    ],
    venues: {
      Pacifica: {
        listed: true,
        fundingAprPct: 10.95,
        mm: 0.01,
        maxLeverage: 50,
      },
      Arcus: {
        listed: true,
        fundingAprPct: 10.95,
        mm: 0.0167,
        maxLeverage: 40,
      },
      Variational: {
        listed: true,
        fundingAprPct: 10.95,
        mm: 0.01,
        maxLeverage: 50,
      },
      RISEx: {
        listed: true,
        fundingAprPct: 1.3,
        mm: 0.012,
        maxLeverage: 50,
      },
    },
  },
  NVDA: {
    id: 'NVDA',
    nameEn: 'NVDA',
    nameKo: 'NVDA',
    dailyAtr14Pct: 7.1,
    baseStopPct: 3.0,
    refMm: 0.025,
    backtest5xLiqDate: '2026-11-09',
    anchors: [
      { leverage: 5, trapMode: false, risk5d: 3, risk20d: 10 },
      { leverage: 7, trapMode: false, risk5d: 7, risk20d: 16 },
    ],
    venues: {
      Pacifica: {
        listed: true,
        fundingAprPct: 27.26,
        mm: 0.05,
        maxLeverage: 10,
      },
      Arcus: {
        listed: true,
        fundingAprPct: 42.0,
        mm: 0.0333,
        maxLeverage: 20,
        fundingRangeLabel: '35~49%',
        excludeFromBestFunding: true,
        noteEn: 'Reported as 35~49% APR range; excluded from funding rank',
        noteKo: '35~49% APR 구간 공시로 펀딩 비교에서 제외',
      },
      Variational: {
        listed: true,
        fundingAprPct: 20.2,
        mm: 0.025,
        maxLeverage: 20,
      },
      RISEx: {
        listed: true,
        fundingAprPct: 0.0,
        mm: 0.03,
        maxLeverage: 20,
      },
    },
  },
  MU: {
    id: 'MU',
    nameEn: 'MU',
    nameKo: 'MU',
    dailyAtr14Pct: 9.4,
    baseStopPct: 4.0,
    refMm: 0.025,
    backtest5xLiqDate: '2026-06-24',
    anchors: [
      { leverage: 5, trapMode: false, risk5d: 17, risk20d: 38 },
      { leverage: 7, trapMode: false, risk5d: 31, risk20d: 50 },
    ],
    venues: {
      Pacifica: {
        listed: true,
        fundingAprPct: 0.0,
        mm: 0.05,
        maxLeverage: 10,
      },
      Arcus: {
        listed: true,
        fundingAprPct: 30.0,
        mm: 0.0667,
        maxLeverage: 10,
        fundingRangeLabel: '~30%',
      },
      Variational: {
        listed: true,
        fundingAprPct: 0.0,
        mm: 0.025,
        maxLeverage: 20,
      },
      RISEx: {
        listed: true,
        fundingAprPct: 0.0,
        mm: 0.03,
        maxLeverage: 20,
      },
    },
  },
  SOXL: {
    id: 'SOXL',
    nameEn: 'SOXL',
    nameKo: 'SOXL',
    dailyAtr14Pct: 20.0,
    baseStopPct: 6.0,
    refMm: 0.025,
    backtest5xLiqDate: '2026-06-23',
    proxyNoteEn: 'SOXL proxy (NVDA · MU · AMD 3x basket, upper-bound estimate)',
    proxyNoteKo: 'SOXL 대용 (NVDA · MU · AMD 3x 바스켓, 상한 추정)',
    anchors: [
      { leverage: 7, trapMode: true, risk5d: 65, risk20d: 80 },
      { leverage: 5, trapMode: true, risk5d: 53, risk20d: 72 },
      { leverage: 7, trapMode: false, risk5d: 50, risk20d: 71 },
      { leverage: 5, trapMode: false, risk5d: 34, risk20d: 59 },
      { leverage: 3, trapMode: false, risk5d: 15, risk20d: 40 },
      { leverage: 2, trapMode: false, risk5d: 14, risk20d: 37 },
    ],
    venues: {
      Pacifica: {
        listed: false,
        fundingAprPct: null,
        mm: null,
        maxLeverage: null,
      },
      Arcus: {
        listed: false,
        fundingAprPct: null,
        mm: null,
        maxLeverage: null,
      },
      Variational: {
        listed: true,
        fundingAprPct: 10.29,
        mm: 0.025,
        maxLeverage: 20,
        noteEn: 'Spread 7.41-7.67 bps',
        noteKo: '스프레드 7.41-7.67 bps',
      },
      RISEx: {
        listed: true,
        fundingAprPct: -135.43,
        mm: 0.06,
        maxLeverage: 10,
        noteEn: 'Negative funding: longs receive, shorts pay at snapshot',
        noteKo: '음수 펀딩: 스냅샷 기준 롱 수취, 숏 지불',
      },
    },
  },
};
