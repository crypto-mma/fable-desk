import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DESK_STATE,
  MAX_CAPITAL_USD,
  parseUrlState,
  readAmount,
  readTypedAmount,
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
      volChoice: 'wilder' as const,
      includeFunding: false,
      lang: 'ko' as const,
    };

    const query = serializeUrlState(original);
    expect(query).toBe(
      '?asset=SOXL&dir=SHORT&capital=25000&lev=7&risk=3.5&trap=1&vol=wilder&funding=0&lang=ko',
    );
    expect(parseUrlState(query)).toEqual(original);
  });

  it('leaves the default volatility and funding out, so links stay as they were', () => {
    expect(serializeUrlState(DEFAULT_DESK_STATE)).toBe(
      '?asset=BTC&dir=LONG&capital=1000&lev=5&risk=2&trap=0&lang=en',
    );
    const old = parseUrlState('?asset=NVDA&dir=LONG&capital=1000&lev=8&risk=2&trap=0&lang=en');
    expect([old.volChoice, old.includeFunding]).toEqual(['measured', true]);
    for (const name of ['constructor', 'toString', '2']) {
      expect(parseUrlState(`?vol=${name}`).volChoice).toBe('measured');
    }
  });

  it('reads plain amounts only and never guesses', () => {
    for (const [raw, amount] of [
      ['2500', 2500],
      ['2,500', 2500],
      ['$12,345.50', 12345.5],
      ['0', 0],
      ['1e5', null],
      ['1.000,50', null],
      ['2,50', null],
      ['-5', null],
      ['abc', null],
      ['', null],
    ] as const) {
      expect(readAmount(raw)).toBe(amount);
    }
    expect(sanitizeCapital('1e9')).toBe(0);
  });

  it('lets a reader type 2,500 or delete a digit from it without a false alarm', () => {
    for (const raw of ['2,', '2,5', '2,50']) expect(readTypedAmount(raw, false)).toBe('unfinished');
    expect(readTypedAmount('2,500', false)).toBe(2500);
    expect(readTypedAmount('2,50', true)).toBe(250); // our own 2,500 with one digit deleted
    expect(readTypedAmount('', true)).toBe(0);
    expect(readTypedAmount('1.000,50', true)).toBeNull();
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
      volChoice: 'measured',
      includeFunding: true,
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
