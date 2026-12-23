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
}

export interface AssetSpec {
  id: AssetId;
  nameEn: string;
  nameKo: string;
  /** Base 1h ATR stop distance s = 2.0 x 1h ATR, in percent. */
  baseStopPct: number;
  /** Maintenance margin behind the chances: Lighter's, the one used in research/calibration. */
  refMm: number;
  venues: Record<VenueId, VenueMarketData>;
}

export const MARKET_DATA: Record<AssetId, AssetSpec> = {
  BTC: {
    id: 'BTC',
    nameEn: 'BTC',
    nameKo: 'BTC',
    baseStopPct: 3.3,
    refMm: 0.012,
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
    baseStopPct: 3.0,
    refMm: 0.03,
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
        noteEn: 'Reported as a 35~49% APR range',
        noteKo: '35~49% APR 구간으로 공시',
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
    baseStopPct: 4.0,
    refMm: 0.03,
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
    baseStopPct: 6.0,
    refMm: 0.03,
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
      },
    },
  },
};
