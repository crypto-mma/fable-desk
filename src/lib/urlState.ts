import {
  ASSETS,
  type AssetId,
  type Direction,
  type Lang,
} from '../data/markets';

export interface UrlDeskState {
  asset: AssetId;
  direction: Direction;
  capitalUsd: number;
  leverage: number;
  riskPct: number;
  variationalTrap: boolean;
  lang: Lang;
}

export const MAX_CAPITAL_USD = 100_000_000;

export const DEFAULT_DESK_STATE: UrlDeskState = {
  asset: 'BTC',
  direction: 'LONG',
  capitalUsd: 1000,
  leverage: 5,
  riskPct: 2,
  variationalTrap: false,
  lang: 'en',
};

export function sanitizeCapital(raw: string | number): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return 0;
    return Math.min(MAX_CAPITAL_USD, Math.round(raw));
  }
  const cleaned = raw.replace(/[^0-9.-]/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '.') return 0;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(MAX_CAPITAL_USD, Math.round(parsed));
}

export function serializeUrlState(state: UrlDeskState): string {
  const params = new URLSearchParams();
  params.set('asset', state.asset);
  params.set('dir', state.direction);
  params.set('capital', String(sanitizeCapital(state.capitalUsd)));
  params.set(
    'lev',
    String(Math.min(20, Math.max(1, Math.round(state.leverage)))),
  );
  const clampedRisk = Math.min(8, Math.max(1, state.riskPct));
  params.set('risk', String(Number(clampedRisk.toFixed(1))));
  params.set('trap', state.variationalTrap ? '1' : '0');
  params.set('lang', state.lang);
  return `?${params.toString()}`;
}

export function parseUrlState(search: string): UrlDeskState {
  const params = new URLSearchParams(search);

  const rawAsset = (params.get('asset') ?? '').toUpperCase();
  const asset: AssetId = (ASSETS as readonly string[]).includes(rawAsset)
    ? (rawAsset as AssetId)
    : DEFAULT_DESK_STATE.asset;

  const rawDir = (params.get('dir') ?? '').toUpperCase();
  const direction: Direction =
    rawDir === 'SHORT' || rawDir === 'LONG'
      ? rawDir
      : DEFAULT_DESK_STATE.direction;

  const rawCapital = params.get('capital');
  const capitalUsd =
    rawCapital !== null
      ? sanitizeCapital(rawCapital)
      : DEFAULT_DESK_STATE.capitalUsd;

  const rawLev = params.get('lev');
  let leverage = DEFAULT_DESK_STATE.leverage;
  if (rawLev !== null && rawLev.trim() !== '') {
    const parsedLev = Number(rawLev);
    if (Number.isFinite(parsedLev)) {
      leverage = Math.min(20, Math.max(1, Math.round(parsedLev)));
    }
  }

  const rawRisk = params.get('risk');
  let riskPct = DEFAULT_DESK_STATE.riskPct;
  if (rawRisk !== null && rawRisk.trim() !== '') {
    const parsedRisk = Number(rawRisk);
    if (Number.isFinite(parsedRisk)) {
      riskPct = Math.min(8, Math.max(1, Math.round(parsedRisk * 2) / 2));
    }
  }

  const rawTrap = (params.get('trap') ?? '').toLowerCase();
  const variationalTrap = rawTrap === '1' || rawTrap === 'true';

  const rawLang = (params.get('lang') ?? '').toLowerCase();
  const lang: Lang = rawLang === 'ko' ? 'ko' : 'en';

  return {
    asset,
    direction,
    capitalUsd,
    leverage,
    riskPct,
    variationalTrap,
    lang,
  };
}
