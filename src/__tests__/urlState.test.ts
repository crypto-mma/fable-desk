import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DESK_STATE,
  MAX_CAPITAL_USD,
  parseUrlState,
  sanitizeCapital,
  serializeUrlState,
} from '../lib/urlState';

describe('URL query parameter serialization & resilience', () => {
  it('round-trips a full desk state cleanly', () => {
    const original = {
      asset: 'SOXL' as const,
      direction: 'SHORT' as const,
      capitalUsd: 25000,
      leverage: 7,
      riskPct: 3.5,
      variationalTrap: true,
      lang: 'ko' as const,
    };

    const query = serializeUrlState(original);
    expect(query).toBe(
      '?asset=SOXL&dir=SHORT&capital=25000&lev=7&risk=3.5&trap=1&lang=ko',
    );
    expect(parseUrlState(query)).toEqual(original);
  });

  it('falls back to safe defaults on missing or invalid parameters', () => {
    expect(parseUrlState('')).toEqual(DEFAULT_DESK_STATE);
    expect(
      parseUrlState('?asset=DOGE&dir=SIDEWAYS&capital=abc&lev=999&risk=-5&trap=nope&lang=jp'),
    ).toEqual({
      asset: 'BTC',
      direction: 'LONG',
      capitalUsd: 0,
      leverage: 20,
      riskPct: 1,
      variationalTrap: false,
      lang: 'en',
    });
  });

  it('clamps zero, negative, empty, NaN, and extreme capital safely', () => {
    expect(sanitizeCapital('')).toBe(0);
    expect(sanitizeCapital('0')).toBe(0);
    expect(sanitizeCapital('-1000')).toBe(0);
    expect(sanitizeCapital(Number.NaN)).toBe(0);
    expect(sanitizeCapital(Number.POSITIVE_INFINITY)).toBe(0);
    expect(sanitizeCapital('999999999999')).toBe(MAX_CAPITAL_USD);
    expect(sanitizeCapital('$12,345')).toBe(12345);
  });
});
