import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import calibration from '../data/calibration.json';
import savedVolatility from '../data/savedVolatility.json';
import { ASSETS, MARKET_DATA } from '../data/markets';
import { US_MARKET_HOLIDAYS } from '../data/usMarketHolidays';
import { COPY } from '../lib/i18n';
import { formatKst } from '../lib/kst';
import { calendarGap, type ChanceNote, resolveOddsBasis } from '../lib/odds';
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

  it('refuses a volatility that no market has', async () => {
    const steps = (size: number) =>
      zigzag(NOW).map((b, i) => ({ ...b, close: i % 2 === 0 ? 100 : 100 * Math.exp(size) }));
    const yearly = Math.sqrt(8760);
    for (const wrong of [0, 0.04 / yearly, 5.2 / yearly]) {
      await expect(fetchVolatility('NVDA', NOW, answer(steps(wrong)))).rejects.toThrow(/believable/);
    }
    for (const right of [0.16, 3.05]) {
      const reading = await fetchVolatility('NVDA', NOW, answer(steps(right / yearly)));
      expect(reading.annualVol).toBeCloseTo(right, 9);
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

describe('what the stock calendar misses', () => {
  const at = (iso: string) => Date.parse(`${iso}:00Z`);
  const kind = (iso: string, days: 1 | 7, asset: 'NVDA' | 'BTC' = 'NVDA') =>
    calendarGap(asset, at(iso), days)?.kind ?? null;

  it('marks 24 hours that touch a US market holiday, and 7 days that hold one', () => {
    expect(kind('2026-12-24T00:00', 1)).toBeNull();
    expect(calendarGap('NVDA', at('2026-12-24T01:00'), 1)).toEqual({ kind: 'holiday', date: '2026-12-25' });
    expect(kind('2026-12-25T23:00', 1)).toBe('holiday');
    expect(kind('2026-12-26T00:00', 1)).toBeNull();
    expect(kind('2026-12-24T00:00', 7)).toBe('holiday');
    expect(calendarGap('MU', at('2026-12-26T00:00'), 7)).toEqual({ kind: 'holiday', date: '2027-01-01' });
    expect(kind('2027-01-02T00:00', 7)).toBeNull();
    expect(kind('2026-12-25T12:00', 1, 'BTC')).toBeNull();
  });

  it('marks 24 hours from Friday 16:00 and Sunday 15:00 UTC until the end of that day', () => {
    expect(['15:00', '16:00', '23:00'].map((h) => kind(`2026-12-11T${h}`, 1))).toEqual([null, 'fridayHours', 'fridayHours']);
    expect(['14:00', '15:00', '23:00'].map((h) => kind(`2026-12-13T${h}`, 1))).toEqual([null, 'sundayHours', 'sundayHours']);
    expect(['2026-12-12T00:00', '2026-12-14T00:00', '2026-12-09T18:00'].map((iso) => kind(iso, 1))).toEqual([null, null, null]);
    expect(kind('2026-12-13T18:00', 7)).toBeNull();
    expect(kind('2026-12-13T18:00', 1, 'BTC')).toBeNull();
  });

  it('lists the full closures of 2026 and 2027, all on weekdays, and treats later years as unknown', () => {
    expect(US_MARKET_HOLIDAYS).toHaveLength(20);
    for (const day of US_MARKET_HOLIDAYS) {
      expect([1, 2, 3, 4, 5]).toContain(new Date(`${day}T00:00:00Z`).getUTCDay());
    }
    expect(kind('2027-12-20T00:00', 1)).toBeNull();
    expect(kind('2027-12-28T00:00', 7)).toBe('unlistedYear');
    expect(kind('2028-03-01T00:00', 1)).toBe('unlistedYear');
  });

  it('says which way the number is off, in both languages', () => {
    const notes = (lang: 'en' | 'ko') => [
      COPY[lang].chanceNote({ kind: 'holiday', date: '2026-12-25' }, 1),
      COPY[lang].chanceNote({ kind: 'fridayHours' }, 1),
      COPY[lang].chanceNote({ kind: 'sundayHours' }, 1),
      COPY[lang].chanceNote({ kind: 'holiday', date: '2026-12-25' }, 7),
    ];
    ['too high', 'too high', 'too low', 'slightly high'].forEach((way, i) => expect(notes('en')[i]).toContain(way));
    ['보다 높게', '보다 높게', '보다 낮게', '조금 높게'].forEach((way, i) => expect(notes('ko')[i]).toContain(way));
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
  }, 60_000);

  it('liquidate a short at the price of the short rule', () => {
    // One 24-hour step on a stock, no funding: compare with a long whose margin gives the same distance.
    const chance = (direction: 'LONG' | 'SHORT', mm: number) =>
      runLiquidationOdds({
        asset: 'NVDA', direction, leverage: 5, mm, annualVol: 1.2, fundingAprPct: 0, startMs: NOW,
      }).within24hPct;
    const mm = 0.1;
    const distance = (1 / 5 - mm) / (1 + mm);
    const longMm = (1 / 5 - distance) / (1 - distance);
    expect(Math.abs(chance('SHORT', mm) - chance('LONG', longMm))).toBeLessThan(1.5);
    expect(chance('SHORT', mm) - chance('LONG', mm)).toBeGreaterThan(3);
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

  it('says "tested" only when nothing differs from the test', () => {
    const tested = {
      choice: 'measured',
      volatilityIsOld: false,
      entryMargin: false,
      fundingIncluded: true,
      gaps: { 1: null, 7: null },
    } as const;
    const holiday = { kind: 'holiday', date: '2026-12-25' } as const;
    expect(resolveOddsBasis(tested)).toBe('tested');
    expect(resolveOddsBasis({ ...tested, choice: 'calmer' })).toBe('whatIf');
    expect(resolveOddsBasis({ ...tested, volatilityIsOld: true })).toBe('oldVolatility');
    expect(resolveOddsBasis({ ...tested, entryMargin: true })).toBe('entryMargin');
    expect(resolveOddsBasis({ ...tested, fundingIncluded: false })).toBe('noFunding');
    expect(resolveOddsBasis({ ...tested, gaps: { 1: holiday, 7: holiday } })).toBe('holiday');
    expect(resolveOddsBasis({ ...tested, gaps: { 1: null, 7: holiday } })).toBe('holiday');
    expect(resolveOddsBasis({ ...tested, gaps: { 1: { kind: 'sundayHours' }, 7: null } })).toBe('weekendHours');
    expect(resolveOddsBasis({ ...tested, gaps: { 1: null, 7: { kind: 'unlistedYear' } } })).toBe('unlistedYear');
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

  /** Everything in one language, with the note under a chance written out for each case. */
  const everything = (lang: 'en' | 'ko') => {
    const notes: ChanceNote[] = [
      { kind: 'rate', happenedPct: 5 },
      ...(['few', 'untested', 'unlistedYear', 'fridayHours', 'sundayHours'] as const).map((kind) => ({ kind })),
      { kind: 'holiday', date: '2026-12-25' },
    ];
    const chanceNote = notes.flatMap((note) => ([1, 7] as const).map((days) => COPY[lang].chanceNote(note, days)));
    return allCopy({ ...COPY[lang], chance: '', chanceNote });
  };

  it('does not recommend a size, a side or a venue', () => {
    for (const text of everything('en')) {
      expect(text).not.toMatch(/\bsafe|\bbest\b|recommend|builder|you should|\blow risk|every miss/i);
    }
    for (const text of everything('ko')) {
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
