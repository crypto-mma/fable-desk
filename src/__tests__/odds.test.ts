import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import calibration from '../data/calibration.json';
import savedVolatility from '../data/savedVolatility.json';
import { ASSETS, MARKET_DATA } from '../data/markets';
import { COPY } from '../lib/i18n';
import { formatKst } from '../lib/kst';
import { resolveOddsBasis } from '../lib/odds';
import {
  fetchVolatility,
  type HourlyClose,
  resolveVolatility,
  trailingVolatility,
  VOLATILITY_FRESH_MS,
} from '../lib/volatility';
import {
  initWasmFromBytes,
  runLiquidationOdds,
  stockShareOfNext24h,
} from '../lib/wasmRisk';

const HOUR_MS = 3_600_000;
const NOW = Date.UTC(2026, 11, 23, 15);
const research = (name: string) =>
  JSON.parse(
    readFileSync(
      new URL(`../../research/calibration/data/${name}`, import.meta.url),
      'utf8',
    ),
  );

/** 721 closes that move by the same 1% up and down, ending at `asOfMs`. */
function zigzag(asOfMs: number): HourlyClose[] {
  return Array.from({ length: 721 }, (_, i) => ({
    t: asOfMs - (721 - i) * HOUR_MS,
    close: i % 2 === 0 ? 100 : 101,
  }));
}

const answer = (bars: HourlyClose[], status = 200) =>
  (async () =>
    new Response(JSON.stringify({ c: bars.map((b) => ({ t: b.t, c: b.close })) }), {
      status,
    })) as typeof fetch;

describe('measured volatility', () => {
  it('is the yearly root sum of squared hourly log moves over 30 days', () => {
    const expected = Math.sqrt(720 * Math.log(1.01) ** 2 * (365 / 30));
    expect(trailingVolatility(zigzag(NOW), NOW)).toBeCloseTo(expected, 12);
  });

  it('ignores the hour that is still open', async () => {
    const open = { t: NOW, close: 60 };
    const reading = await fetchVolatility(
      'BTC',
      NOW + 20 * 60_000,
      answer([...zigzag(NOW), open]),
    );
    expect(reading.asOfMs).toBe(NOW);
    expect(reading.annualVol).toBeCloseTo(trailingVolatility(zigzag(NOW), NOW), 12);
  });

  it('refuses missing, old, broken and split prices instead of guessing', async () => {
    const bars = zigzag(NOW);
    const split = bars.map((b, i) => (i < 400 ? b : { ...b, close: b.close / 8 }));
    const cases: [typeof fetch, RegExp][] = [
      [answer(bars, 403), /HTTP 403/],
      [answer(bars.slice(0, 1)), /old/],
      [answer(zigzag(NOW - 5 * HOUR_MS)), /old/],
      [answer(bars.filter((_, i) => i % 5 !== 0 || i > 700)), /hourly prices/],
      [answer(split), /split/],
      [answer(bars.map((b, i) => (i === 9 ? { ...b, close: 0 } : b))), /positive/],
      [(async () => new Response('{"message":"no"}')) as typeof fetch, /candles/],
      [(async () => Promise.reject(new TypeError('blocked'))) as typeof fetch, /blocked/],
    ];
    for (const [fetchFn, message] of cases) {
      await expect(fetchVolatility('NVDA', NOW, fetchFn)).rejects.toThrow(message);
    }
  });

  it('never shows a saved or outdated value as fresh', () => {
    const saved = { annualVol: 0.5, asOfMs: NOW };
    const live = { annualVol: 0.6, asOfMs: NOW };
    expect(resolveVolatility(undefined, saved, NOW)).toEqual({ ...saved, isOld: true });
    expect(resolveVolatility(live, saved, NOW + VOLATILITY_FRESH_MS).isOld).toBe(false);
    expect(resolveVolatility(live, saved, NOW + VOLATILITY_FRESH_MS + 1)).toEqual({
      ...live,
      isOld: true,
    });
  });

  it('has a dated saved value for every asset', () => {
    for (const asset of ASSETS) {
      expect(savedVolatility[asset].annualVol).toBeGreaterThan(0.05);
      expect(savedVolatility[asset].asOfMs % HOUR_MS).toBe(0);
    }
    expect(formatKst(NOW)).toBe('2026-12-24 00:00 KST');
  });
});

describe('stock calendar', () => {
  const at = (day: number, hour: number) => Date.UTC(2026, 11, day, hour);

  it('uses the weekday shares that were tested', () => {
    expect(calibration.stockWeekdayShare).toEqual(
      research('weekday_share.json').stocks,
    );
  });

  it('gives a closed day little risk and splits a day that starts mid-way', () => {
    const [mon, , , , fri, sat] = calibration.stockWeekdayShare;
    expect(stockShareOfNext24h(at(21, 0))).toBeCloseTo(mon, 12); // Monday
    expect(stockShareOfNext24h(at(19, 0))).toBeCloseTo(sat, 12); // Saturday
    expect(stockShareOfNext24h(at(18, 18))).toBeCloseTo(0.25 * fri + 0.75 * sat, 12);
  });
});

describe('chances', () => {
  beforeAll(() => {
    initWasmFromBytes(
      readFileSync(new URL('../wasm/fable_risk_core_bg.wasm', import.meta.url)),
    );
  });

  it('rise with leverage, and 7 days are never safer than 24 hours', () => {
    for (const asset of ASSETS) {
      for (const direction of ['LONG', 'SHORT'] as const) {
        let previous = 0;
        for (const leverage of [1, 2, 5, 10, 20]) {
          const odds = runLiquidationOdds({
            asset,
            direction,
            leverage,
            mm: MARKET_DATA[asset].refMm,
            annualVol: savedVolatility[asset].annualVol,
            fundingAprPct: 10,
            startMs: NOW,
          });
          expect(odds.within7dPct).toBeGreaterThanOrEqual(odds.within24hPct);
          expect(odds.within7dPct).toBeGreaterThanOrEqual(previous);
          previous = odds.within7dPct;
        }
        expect(previous).toBeGreaterThan(30);
      }
    }
  });

  it('refuses to run without a volatility', () => {
    expect(() =>
      runLiquidationOdds({
        asset: 'BTC',
        direction: 'LONG',
        leverage: 5,
        mm: 0.012,
        annualVol: Number.NaN,
        fundingAprPct: 0,
        startMs: NOW,
      }),
    ).toThrow(/Volatility/);
  });

  it('never prints an exact number under 1%', () => {
    for (const pct of [0, 0.16, 0.99]) {
      expect(COPY.en.chance(pct)).toBe('under 1%');
      expect(COPY.ko.chance(pct)).toBe('1% 미만');
    }
    expect(COPY.en.chance(1)).toBe('1%');
    expect(COPY.en.chance(33.4)).toBe('33%');
    expect(COPY.en.chance(99.6)).toBe('over 99%');
  });

  it('says "tested" only when nothing differs from the test', () => {
    const tested = {
      choice: 'measured',
      volatilityIsOld: false,
      entryMargin: false,
      fundingIncluded: true,
    } as const;
    expect(resolveOddsBasis(tested)).toBe('tested');
    expect(resolveOddsBasis({ ...tested, choice: 'calmer' })).toBe('whatIf');
    expect(resolveOddsBasis({ ...tested, volatilityIsOld: true })).toBe('oldVolatility');
    expect(resolveOddsBasis({ ...tested, entryMargin: true })).toBe('entryMargin');
    expect(resolveOddsBasis({ ...tested, fundingIncluded: false })).toBe('noFunding');
  });
});

describe('what the page says', () => {
  /** Every string the page can show in one language, with functions called on sample values. */
  function allCopy(value: unknown): string[] {
    if (typeof value === 'string') return [value];
    if (typeof value === 'function') {
      const run = value as (...args: unknown[]) => string;
      return ['LONG', 'SHORT'].map((side) => run(side, side, side, side, side));
    }
    return Object.values(value as object).flatMap(allCopy);
  }

  it('does not recommend a size, a side or a venue', () => {
    for (const text of allCopy({ ...COPY.en, chance: '' })) {
      expect(text).not.toMatch(/\bsafe|\bbest\b|recommend|builder|you should/i);
    }
    for (const text of allCopy({ ...COPY.ko, chance: '' })) {
      expect(text).not.toMatch(/안전|유리|추천|빌더/);
    }
  });

  it('shows the scored result, misses included', () => {
    const results = research('results.json');
    for (const [page, scored] of [
      ['crypto', 'crypto'],
      ['stocksBefore', 'stocks'],
      ['stocksNow', 'stocks_fix'],
      ['crypto20d', 'crypto_20d'],
      ['crypto60d', 'crypto_60d'],
    ] as const) {
      const shown = calibration[page];
      const real = results[scored];
      expect(shown.happened).toBe(real.real);
      expect(shown.said).toBe(Math.round(real.predicted));
      expect(shown.groups.map((g) => g.miss)).toEqual(
        real.buckets.map((b: { ok: boolean }) => !b.ok),
      );
    }
    expect(calibration.stocksBefore.groups.filter((g) => g.miss)).toHaveLength(7);
  });
});
