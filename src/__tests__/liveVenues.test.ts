import { describe, expect, it } from 'vitest';
import { evaluateVenues, selectRefFundingAprPct } from '../lib/calculator';
import {
  AUTO_REFRESH_INTERVAL_MS,
  MIN_AUTO_REFRESH_INTERVAL_MS,
  annualizeFunding1hPct,
  annualizeFunding8hPct,
  clampFundingAprPctForWasm,
  clampRefreshIntervalMs,
  createSnapshotVenuesState,
  detectQuoteOutlier,
  fetchAllLiveVenues,
  formatKstHHMM,
  formatVenueSourceLine,
  parseArcusPayload,
  parsePacificaPayload,
  parseRisexPayload,
  parseVariationalPayload,
  resolveVenueFreshness,
  summarizeVenueSources,
} from '../lib/liveVenues';
import {
  getDefaultWasmSeed,
  initWasmFromBytes,
  runWasmMonteCarlo,
} from '../lib/wasmRisk';

describe('liveVenues funding annualization, outlier detection, and freshness', () => {
  it('annualizes 8h funding via * 1095 and 1h funding via * 8760', () => {
    // 0.01% per 8h = 0.0001 decimal -> 10.95% APR
    expect(annualizeFunding8hPct(0.0001)).toBeCloseTo(10.95, 6);
    expect(annualizeFunding8hPct(-0.0012368)).toBeCloseTo(-135.4296, 4);

    // 0.00125% per 1h = 0.0000125 decimal -> 10.95% APR
    expect(annualizeFunding1hPct(0.0000125)).toBeCloseTo(10.95, 6);
    expect(annualizeFunding1hPct(0)).toBe(0);

    const pacifica = parsePacificaPayload({
      success: true,
      data: [{ symbol: 'BTC', funding: '0.0000125', mark: '44589' }],
    });
    expect(pacifica.BTC?.fundingAprPct).toBeCloseTo(10.95, 6);

    const arcus = parseArcusPayload({
      markets: [
        {
          baseAsset: 'BTC',
          fundingRate: '0.0000125',
          markPrice: '44526.4',
          maintenanceMarginFraction: '0.016667',
          initialMarginFraction: '0.025',
        },
      ],
    });
    expect(arcus.BTC?.fundingAprPct).toBeCloseTo(10.95, 6);
    expect(arcus.BTC?.maxLeverage).toBe(40);

    const variational = parseVariationalPayload({
      listings: [
        {
          ticker: 'BTC-PERP',
          mark_price: '44622.46',
          base_spread_bps: '1.0',
          funding: {
            interval_seconds: 28800,
            last: { interval_rate: '0.0001', annualized_rate: '0.1095' },
          },
        },
      ],
    });
    expect(variational.BTC?.fundingAprPct).toBeCloseTo(10.95, 6);

    const risex = parseRisexPayload({
      data: {
        markets: [
          {
            base_asset_symbol: 'SOXL',
            funding_rate_8h: '-0.00123680365',
            mark_price: '41.19',
            config: {
              name: 'SOXL/USDC',
              max_leverage: '10',
              maintenance_margin_factor: '16.6666667',
            },
          },
        ],
      },
    });
    expect(risex.SOXL?.fundingAprPct).toBeCloseTo(-135.43, 2);
  });

  it('flags outliers for |funding_apr| > 200%, spread_bps > 100, or mark <= 0 and clamps WASM funding to [-2.0, +2.0]', () => {
    const highFunding = detectQuoteOutlier({
      fundingAprPct: 250,
      spreadBps: 5,
      markPrice: 44000,
    });
    expect(highFunding.isOutlier).toBe(true);
    expect(highFunding.reasons).toContain('funding_gt_200');

    const negFunding = detectQuoteOutlier({
      fundingAprPct: -205,
      spreadBps: 5,
      markPrice: 44000,
    });
    expect(negFunding.isOutlier).toBe(true);
    expect(negFunding.reasons).toContain('funding_gt_200');

    const wideSpread = detectQuoteOutlier({
      fundingAprPct: 12,
      spreadBps: 125,
      markPrice: 133,
    });
    expect(wideSpread.isOutlier).toBe(true);
    expect(wideSpread.reasons).toContain('spread_gt_100bps');

    const badMark = detectQuoteOutlier({
      fundingAprPct: 10,
      spreadBps: 2,
      markPrice: 0,
    });
    expect(badMark.isOutlier).toBe(true);
    expect(badMark.reasons).toContain('non_positive_mark');

    const clean = detectQuoteOutlier({
      fundingAprPct: 10.95,
      spreadBps: 7.5,
      markPrice: 41.32,
    });
    expect(clean.isOutlier).toBe(false);
    expect(clean.reasons).toEqual([]);

    expect(clampFundingAprPctForWasm(500)).toBe(2.0);
    expect(clampFundingAprPctForWasm(-500)).toBe(-2.0);
    expect(clampFundingAprPctForWasm(Number.NaN)).toBe(0);
    expect(clampFundingAprPctForWasm(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampFundingAprPctForWasm(null)).toBe(0);
  });

  it('classifies Live (<2m), Stale (2~10m), and Snapshot (>10m) freshness and enforces >=30s refresh', () => {
    const t0 = 1_700_000_000_000;
    expect(
      resolveVenueFreshness({ source: 'live', fetchedAtMs: t0 }, t0 + 30_000),
    ).toBe('live');
    expect(
      resolveVenueFreshness(
        { source: 'live', fetchedAtMs: t0 },
        t0 + 2 * 60_000,
      ),
    ).toBe('stale');
    expect(
      resolveVenueFreshness(
        { source: 'live', fetchedAtMs: t0 },
        t0 + 10 * 60_000,
      ),
    ).toBe('stale');
    expect(
      resolveVenueFreshness(
        { source: 'live', fetchedAtMs: t0 },
        t0 + 10 * 60_000 + 1,
      ),
    ).toBe('snapshot');
    expect(
      resolveVenueFreshness({ source: 'snapshot', fetchedAtMs: null }, t0),
    ).toBe('snapshot');

    expect(AUTO_REFRESH_INTERVAL_MS).toBe(60_000);
    expect(clampRefreshIntervalMs(5_000)).toBe(MIN_AUTO_REFRESH_INTERVAL_MS);
    expect(clampRefreshIntervalMs(60_000)).toBe(60_000);
  });

  it('handles CORS failure and timeout gracefully via Promise.allSettled without ever labeling blocked venues Live', async () => {
    const t0 = 1_700_000_000_000;
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url.includes('rise.trade')) {
        throw new TypeError('Failed to fetch');
      }
      if (url.includes('arcus.xyz')) {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const err = new Error('Aborted');
            err.name = 'AbortError';
            reject(err);
          });
        });
      }
      if (url.includes('pacifica.fi')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [{ symbol: 'BTC', funding: '0.0000125', mark: '44589' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('variational.io')) {
        return new Response(
          JSON.stringify({
            listings: [
              {
                ticker: 'BTC-PERP',
                mark_price: '44600',
                base_spread_bps: '150', // Outlier spread > 100 bps
                funding: {
                  interval_seconds: 28800,
                  last: { interval_rate: '0.00009', annualized_rate: '0.09855' },
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    };

    const feeds = await fetchAllLiveVenues({
      fetchFn: mockFetch,
      timeoutMs: 40,
      nowMs: t0,
    });

    expect(feeds.Pacifica.source).toBe('live');
    expect(resolveVenueFreshness(feeds.Pacifica, t0)).toBe('live');

    expect(feeds.Variational.source).toBe('live');
    expect(feeds.Variational.quotes.BTC?.isOutlier).toBe(true);
    expect(feeds.Variational.quotes.BTC?.outlierReasons).toContain(
      'spread_gt_100bps',
    );

    // CORS-blocked RISEx and timed-out Arcus MUST fall back to Snapshot
    expect(feeds.RISEx.source).toBe('snapshot');
    expect(resolveVenueFreshness(feeds.RISEx, t0)).toBe('snapshot');
    expect(feeds.Arcus.source).toBe('snapshot');
    expect(feeds.Arcus.error).toContain('Timeout');

    // Verify venue table evaluation preserves Snapshot fallback for blocked venues
    const rows = evaluateVenues('BTC', 5, false, 'LONG', feeds, t0);
    const byVenue = Object.fromEntries(rows.map((r) => [r.venue, r]));
    expect(byVenue.Pacifica.freshness).toBe('live');
    expect(byVenue.Variational.freshness).toBe('live');
    expect(byVenue.Variational.isOutlier).toBe(true);
    expect(byVenue.RISEx.freshness).toBe('snapshot');
    expect(byVenue.RISEx.fundingAprPct).toBeCloseTo(1.3, 4);
    expect(byVenue.Arcus.freshness).toBe('snapshot');
  });

  it('excludes isOutlier venues from isBestFunding and selectRefFundingAprPct whenever non-outlier venues exist', () => {
    const t0 = Date.UTC(2026, 11, 18, 5, 15, 0); // 14:15 KST
    const feeds = createSnapshotVenuesState();
    feeds.Pacifica = {
      ...feeds.Pacifica,
      source: 'live',
      fetchedAtMs: t0,
      quotes: parsePacificaPayload({
        success: true,
        data: [{ symbol: 'BTC', funding: '0.0000125', mark: '95000' }], // +10.95%
      }),
    };
    feeds.Variational = {
      ...feeds.Variational,
      source: 'live',
      fetchedAtMs: t0,
      quotes: parseVariationalPayload({
        listings: [
          {
            ticker: 'BTC-PERP',
            mark_price: '95000',
            base_spread_bps: '160', // Outlier spread > 100 bps with ultra-low -50% APR
            funding: {
              interval_seconds: 28800,
              last: { interval_rate: '-0.00045662', annualized_rate: '-0.50' },
            },
          },
        ],
      }),
    };
    feeds.Arcus = {
      ...feeds.Arcus,
      source: 'live',
      fetchedAtMs: t0,
      quotes: parseArcusPayload({
        markets: [
          {
            baseAsset: 'BTC',
            fundingRate: '0.0005', // +438% APR -> Outlier funding > 200%
            markPrice: '95000',
            maintenanceMarginFraction: '0.016667',
            initialMarginFraction: '0.025',
          },
        ],
      }),
    };

    // Only one trusted live reading: nothing is ranked, but it still feeds the simulation.
    const single = evaluateVenues('BTC', 5, false, 'LONG', feeds, t0);
    expect(single.some((r) => r.isBestFunding)).toBe(false);
    expect(selectRefFundingAprPct(single)).toBeCloseTo(10.95, 4);

    feeds.RISEx = {
      ...feeds.RISEx,
      source: 'live',
      fetchedAtMs: t0,
      quotes: parseRisexPayload({
        data: {
          markets: [
            {
              base_asset_symbol: 'BTC',
              funding_rate_8h: '0.0000118721', // +1.30%
              mark_price: '95000',
            },
          ],
        },
      }),
    };

    // LONG: Variational (-50%, outlier spread) must NOT win lowest funding; live RISEx (1.30%) wins.
    const longRows = evaluateVenues('BTC', 5, false, 'LONG', feeds, t0);
    const longByVenue = Object.fromEntries(longRows.map((r) => [r.venue, r]));
    expect(longByVenue.Variational.isOutlier).toBe(true);
    expect(longByVenue.Variational.isBestFunding).toBe(false);
    expect(longByVenue.Variational.isLowestFunding).toBe(false);
    expect(longByVenue.Variational.fundingTag).toBeNull();
    expect(longByVenue.RISEx.isBestFunding).toBe(true);
    expect(longByVenue.RISEx.fundingTag).toBe('lowest');
    expect(selectRefFundingAprPct(longRows)).toBeCloseTo(1.3, 4);

    // Every reading expired: no ranking and no reference rate.
    const expired = evaluateVenues('BTC', 5, false, 'LONG', feeds, t0 + 11 * 60_000);
    expect(expired.some((r) => r.isBestFunding)).toBe(false);
    expect(selectRefFundingAprPct(expired)).toBeNull();

    // SHORT: Arcus (+438%, outlier funding) must NOT win best_short; Pacifica (10.95%, non-outlier) wins.
    const shortRows = evaluateVenues('BTC', 5, false, 'SHORT', feeds, t0);
    const shortByVenue = Object.fromEntries(shortRows.map((r) => [r.venue, r]));
    expect(shortByVenue.Arcus.isOutlier).toBe(true);
    expect(shortByVenue.Arcus.isBestFunding).toBe(false);
    expect(shortByVenue.Arcus.fundingTag).toBeNull();
    expect(shortByVenue.Pacifica.isBestFunding).toBe(true);
    expect(shortByVenue.Pacifica.fundingTag).toBe('best_short');
    expect(selectRefFundingAprPct(shortRows)).toBeCloseTo(10.95, 4);
  });

  it('formats dynamic Live + Snapshot source summaries cleanly in EN and KO', () => {
    const tKst = Date.UTC(2026, 11, 18, 5, 25, 0); // 14:25 KST
    expect(formatKstHHMM(tKst)).toBe('14:25');

    const allSnapshot = summarizeVenueSources([
      { venue: 'Pacifica', listed: true, freshness: 'snapshot', fetchedAtMs: null },
      { venue: 'Arcus', listed: true, freshness: 'snapshot', fetchedAtMs: null },
      { venue: 'Variational', listed: true, freshness: 'snapshot', fetchedAtMs: null },
      { venue: 'RISEx', listed: true, freshness: 'snapshot', fetchedAtMs: null },
    ]);
    expect(allSnapshot.mode).toBe('all_snapshot');
    expect(formatVenueSourceLine(allSnapshot, 'en')).toBe(
      'Snapshot 2026-12-18 KST · Public venue data',
    );
    expect(formatVenueSourceLine(allSnapshot, 'ko')).toBe(
      '스냅샷 2026-12-18 KST · 거래소 공개 데이터',
    );

    const mixed = summarizeVenueSources([
      { venue: 'Pacifica', listed: true, freshness: 'live', fetchedAtMs: tKst },
      { venue: 'Arcus', listed: true, freshness: 'live', fetchedAtMs: tKst },
      { venue: 'Variational', listed: true, freshness: 'live', fetchedAtMs: tKst },
      { venue: 'RISEx', listed: true, freshness: 'snapshot', fetchedAtMs: null },
    ]);
    expect(mixed.mode).toBe('mixed');
    expect(formatVenueSourceLine(mixed, 'en')).toBe(
      'Funding: 3 live (14:25 KST), RISEx snapshot 2026-12-18',
    );
    expect(formatVenueSourceLine(mixed, 'ko')).toBe(
      '펀딩: 3곳 실시간 (14:25 KST), RISEx 스냅샷 2026-12-18',
    );

    const allLive = summarizeVenueSources([
      { venue: 'Pacifica', listed: true, freshness: 'live', fetchedAtMs: tKst },
      { venue: 'Arcus', listed: true, freshness: 'live', fetchedAtMs: tKst },
      { venue: 'Variational', listed: true, freshness: 'live', fetchedAtMs: tKst },
      { venue: 'RISEx', listed: true, freshness: 'live', fetchedAtMs: tKst },
    ]);
    expect(allLive.mode).toBe('all_live');
    expect(formatVenueSourceLine(allLive, 'en')).toBe(
      'Funding: 4 live (14:25 KST)',
    );
    expect(formatVenueSourceLine(allLive, 'ko')).toBe(
      '펀딩: 4곳 실시간 (14:25 KST)',
    );
  });
});

describe('real Rust WASM binary integration', () => {
  it('loads compiled fable_risk_core_bg.wasm, matches deterministic seed, clamps outliers, and respects SHORT negative funding', async () => {
    const fsSpecifier = 'node:fs';
    const nodeFs = (await import(/* @vite-ignore */ fsSpecifier)) as {
      readFileSync: (fileUrl: URL) => Uint8Array<ArrayBuffer>;
    };
    const wasmBytes = nodeFs.readFileSync(
      new URL('../wasm/fable_risk_core_bg.wasm', import.meta.url),
    );
    initWasmFromBytes(wasmBytes);

    const seed = getDefaultWasmSeed();
    expect(seed).toBe(0xfab1e52020261218n);

    const btcA = runWasmMonteCarlo({
      asset: 'BTC',
      direction: 'LONG',
      leverage: 5,
      mm: 0.01,
      volPreset: 'default',
      fundingAprPct: 0,
      includeFunding: false,
    });
    const btcB = runWasmMonteCarlo({
      asset: 'BTC',
      direction: 'LONG',
      leverage: 5,
      mm: 0.01,
      volPreset: 'default',
      fundingAprPct: 0,
      includeFunding: false,
    });

    // Bit-exact deterministic seed
    expect(btcA.liqProb5d).toBe(btcB.liqProb5d);
    expect(btcA.liqProb20d).toBe(btcB.liqProb20d);
    expect(btcA.liqProb60d).toBe(btcB.liqProb60d);
    expect(btcA.p95MaxDdPct).toBe(btcB.p95MaxDdPct);
    expect(btcA.liqProb5d).toBeLessThanOrEqual(btcA.liqProb20d);
    expect(btcA.liqProb20d).toBeLessThanOrEqual(btcA.liqProb60d);

    // Outlier +500% APR clamps identically to +200% APR in Rust WASM
    const clamped200 = runWasmMonteCarlo({
      asset: 'BTC',
      direction: 'LONG',
      leverage: 5,
      mm: 0.01,
      volPreset: 'default',
      fundingAprPct: 200,
      includeFunding: true,
    });
    const outlier500 = runWasmMonteCarlo({
      asset: 'BTC',
      direction: 'LONG',
      leverage: 5,
      mm: 0.01,
      volPreset: 'default',
      fundingAprPct: 500,
      includeFunding: true,
    });
    expect(outlier500.fundingAprDecimal).toBe(2.0);
    expect(outlier500.liqProb60d).toBe(clamped200.liqProb60d);

    // SHORT + negative funding increases liquidation probability
    const soxlShortZero = runWasmMonteCarlo({
      asset: 'SOXL',
      direction: 'SHORT',
      leverage: 5,
      mm: 0.025,
      volPreset: 'default',
      fundingAprPct: 0,
      includeFunding: true,
    });
    const soxlShortNeg = runWasmMonteCarlo({
      asset: 'SOXL',
      direction: 'SHORT',
      leverage: 5,
      mm: 0.025,
      volPreset: 'default',
      fundingAprPct: -135.43,
      includeFunding: true,
    });
    expect(soxlShortNeg.liqProb20d).toBeGreaterThan(soxlShortZero.liqProb20d);

    // High vol preset raises liquidation risk above normal preset
    const nvdaNormal = runWasmMonteCarlo({
      asset: 'NVDA',
      direction: 'LONG',
      leverage: 5,
      mm: 0.025,
      volPreset: 'normal',
      fundingAprPct: 0,
      includeFunding: false,
    });
    const nvdaHigh = runWasmMonteCarlo({
      asset: 'NVDA',
      direction: 'LONG',
      leverage: 5,
      mm: 0.025,
      volPreset: 'high',
      fundingAprPct: 0,
      includeFunding: false,
    });
    expect(nvdaHigh.liqProb20d).toBeGreaterThan(nvdaNormal.liqProb20d);
  });
});
