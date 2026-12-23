import {
  ASSETS,
  type AssetId,
  type Direction,
  type Lang,
} from '../data/markets';
import { VOLATILITY_CHOICES, type VolatilityChoice } from './odds';

export interface UrlDeskState {
  asset: AssetId;
  direction: Direction;
  capitalUsd: number;
  leverage: number;
  riskPct: number;
  variationalTrap: boolean;
  volChoice: VolatilityChoice;
  includeFunding: boolean;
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
  volChoice: 'measured',
  includeFunding: true,
  lang: 'en',
};

/** Reads 2500, 2,500, $2,500 or 2500.50. Anything else is null, never a guess: 1e5 is not 15. */
export function readAmount(raw: string): number | null {
  const text = raw.trim().replace(/^\$\s*/, '');
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d*)?$/.test(text)) return null;
  return Number(text.replace(/,/g, ''));
}

/**
 * The same for a field that is being edited. `ownCommas` means that the page wrote the commas, so a deleted digit may
 * leave one in the wrong place. 'unfinished' is a number like 2,5 on its way to 2,500.
 */
export function readTypedAmount(raw: string, ownCommas: boolean): number | null | 'unfinished' {
  const text = raw.trim().replace(/^\$\s*/, '');
  if (text === '') return 0;
  if (ownCommas && /^[\d,]*\d[\d,]*$/.test(text)) return Number(text.replace(/,/g, ''));
  if (/^\d{1,3}(,\d{3})*,\d{0,2}$/.test(text)) return 'unfinished';
  return readAmount(text);
}

export function sanitizeCapital(raw: string | number): number {
  const amount = typeof raw === 'number' ? raw : readAmount(raw);
  if (amount === null || !Number.isFinite(amount) || amount < 0) return 0;
  return Math.min(MAX_CAPITAL_USD, Math.round(amount));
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
  // Written only when changed, so a plain link stays the same as before these two existed.
  if (state.volChoice !== DEFAULT_DESK_STATE.volChoice) params.set('vol', state.volChoice);
  if (!state.includeFunding) params.set('funding', '0');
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

  const rawVol = (params.get('vol') ?? '').toLowerCase();
  const volChoice = Object.keys(VOLATILITY_CHOICES).includes(rawVol)
    ? (rawVol as VolatilityChoice)
    : DEFAULT_DESK_STATE.volChoice;
  const includeFunding = params.get('funding') !== '0';

  const rawLang = (params.get('lang') ?? '').toLowerCase();
  const lang: Lang = rawLang === 'ko' ? 'ko' : 'en';

  return {
    asset,
    direction,
    capitalUsd,
    leverage,
    riskPct,
    variationalTrap,
    volChoice,
    includeFunding,
    lang,
  };
}
