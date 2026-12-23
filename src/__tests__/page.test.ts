// @vitest-environment happy-dom
// @vitest-environment-options { "url": "http://localhost/" }
import { readFileSync } from 'node:fs';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { type AssetId, ASSETS, type Direction, MARKET_DATA } from '../data/markets';
import { COPY } from '../lib/i18n';
import { printedChance, VOLATILITY_CHOICES, type VolatilityChoice } from '../lib/odds';
import { initWasmFromBytes, runLiquidationOdds } from '../lib/wasmRisk';

/**
 * Renders the real page with made-up prices and funding, and compares what a reader sees with a direct engine call.
 * A wrong market id, a flipped side or a 7-day number in the 24-hour box must fail here.
 */
const HOUR_MS = 3_600_000;
const MONDAY = Date.UTC(2026, 11, 7, 3, 20); // no holiday within a week
/** Written out here, so that a wrong id in the page's code fails. 112 is TSLA. */
const LIGHTER: Record<string, { asset: AssetId | 'TSLA'; vol: number }> = {
  1: { asset: 'BTC', vol: 0.62 },
  110: { asset: 'NVDA', vol: 0.75 },
  112: { asset: 'TSLA', vol: 0.8 },
  164: { asset: 'MU', vol: 0.95 },
  197: { asset: 'SOXL', vol: 1.6 },
};
const volOf = (asset: AssetId) => Object.values(LIGHTER).find((m) => m.asset === asset)!.vol;
/** Percent a year. A long pays the lower one, a short is shown the higher one. */
const FUNDING = { Pacifica: 120, Variational: 20 };

let root: Root;
let host: HTMLElement;
let priceRequests: string[];
let priceAnswer: (url: URL) => Response | Promise<Response>;

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

/** Closes that step up and down by one size, which gives exactly the wanted yearly volatility. */
function candles(url: URL, vol: number): Response {
  const step = vol / Math.sqrt(720 * (365 / 30));
  const end = Math.floor(Number(url.searchParams.get('end_timestamp')) / HOUR_MS);
  const count = Number(url.searchParams.get('count_back'));
  return json({
    c: Array.from({ length: count }, (_, i) => {
      const hour = end - count + 1 + i;
      return { t: hour * HOUR_MS, c: 100 * Math.exp(hour % 2 === 0 ? 0 : step) };
    }),
  });
}

const fakeFetch = async (input: RequestInfo | URL): Promise<Response> => {
  const url = new URL(String(input));
  if (url.pathname.endsWith('/markPriceCandles')) {
    priceRequests.push(url.search);
    return priceAnswer(url);
  }
  if (url.host === 'api.pacifica.fi') {
    const funding = String(FUNDING.Pacifica / 876_000);
    return json({ data: ASSETS.map((symbol) => ({ symbol, funding, mark: '100' })) });
  }
  if (url.host.endsWith('variational.io')) {
    const funding_rate = String(FUNDING.Variational / 100);
    return json({ listings: ASSETS.map((ticker) => ({ ticker, funding_rate, mark_price: '100' })) });
  }
  return new Response('', { status: 503 });
};

const $ = (testId: string) => host.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
const text = (testId: string) => $(testId)?.textContent ?? '';
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

async function until(done: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !done(); i += 1) await settle();
  expect(done()).toBe(true);
}

async function open(query: string, atMs = MONDAY): Promise<void> {
  vi.setSystemTime(atMs);
  window.history.replaceState(null, '', `/${query}`);
  await act(async () => root.render(createElement(App)));
}

const venuesReady = () => text('venue-odds-variational').includes('7');
const pageReady = () => text('chance-7d-value') !== '-' && venuesReady();

function expected(
  asset: AssetId,
  direction: Direction,
  leverage: number,
  options: { mm?: number; funding?: number; choice?: VolatilityChoice; atMs?: number } = {},
) {
  const listed = MARKET_DATA[asset].venues.Pacifica.listed;
  const odds = runLiquidationOdds({
    asset,
    direction,
    leverage,
    mm: options.mm ?? MARKET_DATA[asset].refMm,
    annualVol: volOf(asset) * VOLATILITY_CHOICES[options.choice ?? 'measured'],
    fundingAprPct:
      options.funding ??
      (direction === 'SHORT' && listed ? FUNDING.Pacifica : FUNDING.Variational),
    startMs: Math.floor((options.atMs ?? MONDAY) / HOUR_MS) * HOUR_MS,
  });
  const print = (pct: number) => COPY.en.chance(printedChance(asset, pct));
  return { day: print(odds.within24hPct), week: print(odds.within7dPct) };
}

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  initWasmFromBytes(readFileSync('src/wasm/fable_risk_core_bg.wasm'));
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  priceRequests = [];
  priceAnswer = (url) => {
    const market = LIGHTER[url.searchParams.get('market_id')!];
    return market ? candles(url, market.vol) : json({ c: [] });
  };
  vi.stubGlobal('fetch', vi.fn(fakeFetch));
  host = document.createElement('div');
  document.body.replaceChildren(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('the page shows the numbers it was asked for', () => {
  it.each(ASSETS.flatMap((asset) => (['LONG', 'SHORT'] as const).map((side) => [asset, side] as const)))(
    '%s %s: headline, both boxes, venue rows and share card',
    async (asset, direction) => {
      const leverage = 8;
      const want = expected(asset, direction, leverage);
      expect(want.day).not.toBe(want.week); // so that swapped boxes are noticed
      if (asset !== 'SOXL') {
        const flipped = expected(asset, direction === 'LONG' ? 'SHORT' : 'LONG', leverage);
        expect(flipped.week).not.toBe(want.week); // so that a flipped side is noticed
      }
      await open(`?asset=${asset}&dir=${direction}&lev=${leverage}`);
      await until(pageReady);

      expect(text('chance-24h-value')).toBe(want.day);
      expect(text('chance-7d-value')).toBe(want.week);
      expect(text('verdict-line')).toBe(COPY.en.verdictLine(leverage, asset, direction, want.week));
      expect(text('volatility-line')).toContain(`${Math.round(100 * volOf(asset))}% a year`);
      expect($('odds-basis')?.dataset.basis).toBe('tested');
      expect(text('margin-line')).toContain(`${(MARKET_DATA[asset].refMm * 100).toFixed(1)}%`);

      // Each venue row uses the venue's own margin and its own live funding.
      const mm = MARKET_DATA[asset].venues.Variational.mm!;
      const venue = expected(asset, direction, leverage, { mm, funding: FUNDING.Variational });
      expect(text('venue-odds-variational')).toBe(
        COPY.en.venueOdds(`${(mm * 100).toFixed(1)}%`, venue.day, venue.week),
      );

      const card = text('share-card-root');
      for (const part of [want.day, want.week, COPY.en.shareCard.marginLine(`${(MARKET_DATA[asset].refMm * 100).toFixed(1)}%`, false)]) {
        expect(card).toContain(part);
      }
    },
    60_000,
  );

  it('keeps the what-if and funding choices in the link, on the page and on the card', async () => {
    const want = expected('NVDA', 'LONG', 8, { choice: 'wilder', funding: 0 });
    expect(want.week).not.toBe(expected('NVDA', 'LONG', 8).week);
    await open('?asset=NVDA&lev=8&vol=wilder&funding=0');
    await until(pageReady);
    expect(text('chance-7d-value')).toBe(want.week);
    expect($('odds-basis')?.dataset.basis).toBe('whatIf');
    expect(text('chance-7d-value-note')).toBe('Not tested with these settings.');
    for (const place of ['volatility-line', 'share-card-volatility']) {
      expect(text(place)).toContain('101% a year: 1.35x the 75%');
    }

    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await act(async () => $('copy-link-btn')!.click());
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/&vol=wilder&funding=0&/));
    expect(text('copy-link-btn')).toBe('Link copied');
  }, 60_000);

  it('says so and shows the link when the browser does not copy', async () => {
    await open('?asset=BTC&lev=8');
    await until(pageReady);
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('no')) } });
    await act(async () => $('copy-link-btn')!.click());
    expect(text('copy-link-btn')).toBe('Copy share link');
    expect($('copy-link-fallback')).toHaveProperty('value', expect.stringContaining('asset=BTC&dir=LONG'));
  }, 60_000);

  it('sets the page language', async () => {
    await open('?lang=ko');
    expect(document.documentElement.lang).toBe('ko');
    await act(async () => $('lang-toggle-btn')!.click());
    expect(document.documentElement.lang).toBe('en');
  });
});

describe('days and hours the test does not cover', () => {
  it('Christmas Day: a note beside the number, and not called tested', async () => {
    await open('?asset=NVDA&lev=10', Date.UTC(2026, 11, 25, 3, 20));
    await until(pageReady);
    expect($('odds-basis')?.dataset.basis).toBe('marked');
    expect(text('chance-24h-value-note')).toBe('US market holiday (Dec 25): this number is too high.');
    expect(text('chance-7d-value-note')).toBe('US market holidays inside (Dec 25 and Jan 1): this number may be too high.');
    expect(text('venue-gap-note')).toBe(
      'The 24-hour chances here were not tested. On a US market holiday (Dec 25) chances tend to come out too high.',
    );
    expect(text('share-card-root')).toContain('US market holiday (Dec 25): this number is too high.');
  }, 60_000);

  it('the day before New Year: the last session of the year is inside, so the number is only called not tested', async () => {
    await open('?asset=NVDA&lev=20', Date.UTC(2026, 11, 31, 12, 20));
    await until(pageReady);
    expect($('odds-basis')?.dataset.basis).toBe('marked');
    const neutral = 'US market holiday (Jan 1) in this time: this number is not tested.';
    expect(text('chance-24h-value-note')).toBe(neutral);
    expect(text('share-card-root')).toContain(neutral);
    expect(text('venue-gap-note')).not.toContain('too high');
  }, 60_000);

  it('Sunday evening: the 24-hour number is marked too low, the 7-day one keeps its rate', async () => {
    await open('?asset=NVDA&lev=10', Date.UTC(2026, 11, 6, 18, 20));
    await until(pageReady);
    expect($('odds-basis')?.dataset.basis).toBe('marked');
    expect(text('chance-24h-value-note')).toMatch(/Sunday 15:00 to 24:00 UTC.*too low/);
    expect(text('chance-7d-value-note')).toBe('In our test, 44% of similar positions in 10 stocks and ETFs were liquidated.');
  }, 60_000);

  it('a Sunday evening with a holiday later that week: one sentence covers both marked numbers', async () => {
    await open('?asset=NVDA&lev=10', Date.UTC(2026, 11, 27, 16, 20));
    await until(pageReady);
    expect(text('chance-24h-value-note')).toMatch(/too low/);
    expect(text('chance-7d-value-note')).toMatch(/holiday inside \(Jan 1\)/);
    expect(text('odds-basis')).toMatch(/^A number with an orange note under it does not count as tested\./);
    expect(text('share-card-basis')).toMatch(/^Numbers with an orange note do not count as tested/);
  }, 60_000);

  it('a what-if volatility on a Friday evening: "not tested" comes first, on the page and on the card', async () => {
    await open('?asset=SOXL&lev=10&vol=calmer', Date.UTC(2026, 11, 11, 17, 20));
    await until(pageReady);
    const note = 'Not tested with these settings. At this hour chances tend to come out too high.';
    expect(text('chance-24h-value-note')).toBe(note);
    expect(text('chance-7d-value-note')).toBe('Not tested with these settings.');
    expect(text('share-card-root')).toContain(note);
    expect(text('venue-gap-note')).toBe(
      'The 24-hour chances here were not tested. At this hour chances tend to come out too high.',
    );
    for (const place of ['odds-basis', 'share-card-root', 'venue-gap-note']) {
      expect(text(place)).not.toMatch(/in our test/i);
    }
  }, 60_000);

  it('crypto trades every day, so it gets no such note', async () => {
    await open('?asset=BTC&lev=8', Date.UTC(2026, 11, 25, 18, 20));
    await until(pageReady);
    expect($('odds-basis')?.dataset.basis).toBe('tested');
    expect($('venue-gap-note')).toBeNull();
  }, 60_000);
});

describe('missing and broken prices', () => {
  it('never draws a missing chance as a low number, on the page or on the card', async () => {
    priceAnswer = () => new Promise(() => {});
    await open('?asset=SOXL&lev=10');
    await settle();
    expect(text('chance-24h-value')).toBe('-');
    expect(text('chance-7d-value')).toBe('-');
    expect(text('share-card-root')).toContain('Next 24 hours-Next 7 days-');
    expect(text('share-card-root')).not.toContain('chance of liquidation');
    expect($('save-png-btn')).toHaveProperty('disabled', true);
  });

  it('falls back to the old value when prices stand still, instead of going blank', async () => {
    priceAnswer = (url) => candles(url, 0);
    await open('?asset=NVDA&lev=10');
    await until(pageReady);
    expect(text('volatility-freshness')).toBe('Old value');
    expect($('odds-basis')?.dataset.basis).toBe('oldVolatility');
  }, 60_000);

  it('Refresh asks for the prices again at once', async () => {
    priceAnswer = () => new Response('', { status: 503 });
    await open('?asset=NVDA&lev=10');
    await until(pageReady);
    expect(text('volatility-freshness')).toBe('Old value');
    const before = priceRequests.length;
    priceAnswer = (url) => candles(url, volOf('NVDA'));
    await act(async () => $('refresh-venues-btn')!.click());
    await until(() => text('volatility-freshness') === 'Fresh');
    expect(priceRequests.length).toBe(before + 2);
  }, 60_000);

  it('waits a minute between tries when the newest candle is late', async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    priceAnswer = (url) => {
      const late = new URL(url);
      late.searchParams.set('end_timestamp', String(Number(url.searchParams.get('end_timestamp')) - HOUR_MS));
      return candles(late, 0.62);
    };
    await open('?asset=BTC&lev=8');
    await until(pageReady);
    for (let quarter = 0; quarter < 8; quarter += 1) {
      await act(async () => vi.advanceTimersByTime(15_000));
      await settle();
    }
    expect(priceRequests.length).toBeLessThanOrEqual(3 * 2); // the first try and one a minute, two requests each
  }, 60_000);
});

describe('amounts', () => {
  async function type(value: string): Promise<void> {
    const input = host.querySelector<HTMLInputElement>('#capital-input')!;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }

  it('refuses an amount it cannot read and says so', async () => {
    await open('?asset=BTC&lev=8');
    for (const value of ['1e5', '1.000,50', '-20']) {
      await type(value);
      expect(text('capital-hint')).toBe(COPY.en.amountUnreadable);
      expect(text('stop-size-value')).toBe('$0');
    }
    await type('2,500');
    expect($('capital-hint')).toBeNull();
    await type('999999999999');
    expect(text('capital-hint')).toBe(COPY.en.capitalLimitHint);
    await type('0');
    expect(text('capital-hint')).toBe(COPY.en.capitalZeroHint);
    expect(text('share-card-root')).toContain(COPY.en.capitalZeroHint);
    expect(text('share-card-root')).not.toContain('$0 position');
  });
});
