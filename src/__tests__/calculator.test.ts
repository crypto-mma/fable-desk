import { describe, expect, it } from 'vitest';
import { ASSETS, MARKET_DATA } from '../data/markets';
import {
  calcLiquidationDistance,
  calcLiquidationProbabilities,
  calcSafeSizing,
  calculateDeskResult,
  evaluateVenues,
  getRiskTier,
  getVariationalMm,
} from '../lib/calculator';
import { COPY, getNegativeFundingLabel } from '../lib/i18n';

describe('liquidation distance & venue evaluation', () => {
  it('computes exact (1/L - MM) / (1 - MM) across all 4 venues for BTC 5x', () => {
    const rows = evaluateVenues('BTC', 5, false, 'LONG');
    const byVenue = Object.fromEntries(rows.map((r) => [r.venue, r]));

    expect(byVenue.Pacifica.liqDistancePct).toBeCloseTo(
      ((1 / 5 - 0.01) / (1 - 0.01)) * 100,
      6,
    );
    expect(byVenue.Arcus.liqDistancePct).toBeCloseTo(
      ((1 / 5 - 0.0167) / (1 - 0.0167)) * 100,
      6,
    );
    expect(byVenue.Variational.liqDistancePct).toBeCloseTo(
      ((1 / 5 - 0.01) / (1 - 0.01)) * 100,
      6,
    );
    expect(byVenue.RISEx.liqDistancePct).toBeCloseTo(
      ((1 / 5 - 0.012) / (1 - 0.012)) * 100,
      6,
    );
  });

  it('marks unlisted SOXL venues honestly without fabricating numbers', () => {
    const rows = evaluateVenues('SOXL', 5, false, 'LONG');
    const byVenue = Object.fromEntries(rows.map((r) => [r.venue, r]));

    expect(byVenue.Pacifica.listed).toBe(false);
    expect(byVenue.Pacifica.fundingAprPct).toBeNull();
    expect(byVenue.Pacifica.liqDistancePct).toBeNull();
    expect(byVenue.Arcus.listed).toBe(false);
    expect(byVenue.Arcus.fundingAprPct).toBeNull();
    expect(byVenue.Arcus.liqDistancePct).toBeNull();

    expect(byVenue.Variational.listed).toBe(true);
    expect(byVenue.Variational.fundingAprPct).toBeCloseTo(10.29, 6);
    expect(byVenue.RISEx.listed).toBe(true);
    expect(byVenue.RISEx.fundingAprPct).toBeCloseTo(-135.43, 6);
    expect(byVenue.RISEx.funding8hPct).toBeCloseTo(-135.43 / 1095, 6);
    expect(byVenue.RISEx.isLowestFunding).toBe(true);
    expect(byVenue.RISEx.isBestFunding).toBe(true);
    expect(byVenue.RISEx.fundingTag).toBe('lowest');
  });

  it('highlights lowest funding venues on LONG including ties on MU', () => {
    const btcRows = evaluateVenues('BTC', 5, false, 'LONG');
    expect(btcRows.filter((r) => r.isLowestFunding).map((r) => r.venue)).toEqual([
      'RISEx',
    ]);

    const nvdaRows = evaluateVenues('NVDA', 5, false, 'LONG');
    expect(nvdaRows.filter((r) => r.isLowestFunding).map((r) => r.venue)).toEqual([
      'RISEx',
    ]);

    const muRows = evaluateVenues('MU', 5, false, 'LONG');
    expect(muRows.filter((r) => r.isLowestFunding).map((r) => r.venue)).toEqual([
      'Pacifica',
      'Variational',
      'RISEx',
    ]);

    const soxlRows = evaluateVenues('SOXL', 5, false, 'LONG');
    expect(soxlRows.filter((r) => r.isLowestFunding).map((r) => r.venue)).toEqual([
      'RISEx',
    ]);
  });

  it('reverse verification (a): SOXL SHORT never highlights RISEx (-135.43%) and tags Variational (10.29%) as best_short', () => {
    const soxlShort = evaluateVenues('SOXL', 5, false, 'SHORT');
    const byVenue = Object.fromEntries(soxlShort.map((r) => [r.venue, r]));

    expect(byVenue.RISEx.isBestFunding).toBe(false);
    expect(byVenue.RISEx.isLowestFunding).toBe(false);
    expect(byVenue.RISEx.fundingTag).toBeNull();

    expect(byVenue.Variational.isBestFunding).toBe(true);
    expect(byVenue.Variational.isLowestFunding).toBe(false);
    expect(byVenue.Variational.fundingTag).toBe('best_short');

    // Also verify through full desk calculation
    const desk = calculateDeskResult({
      asset: 'SOXL',
      direction: 'SHORT',
      capitalUsd: 1000,
      leverage: 5,
      riskPct: 2,
      variationalTrap: false,
    });
    expect(
      desk.venues.filter((v) => v.isBestFunding).map((v) => v.venue),
    ).toEqual(['Variational']);
  });

  it('BTC SHORT highlights equal 10.95% venues over RISEx 1.30%', () => {
    const btcShort = evaluateVenues('BTC', 5, false, 'SHORT');
    expect(
      btcShort.filter((r) => r.isBestFunding).map((r) => r.venue),
    ).toEqual(['Pacifica', 'Arcus', 'Variational']);
    expect(
      btcShort.filter((r) => r.fundingTag === 'best_short').map((r) => r.venue),
    ).toEqual(['Pacifica', 'Arcus', 'Variational']);
    const risex = btcShort.find((r) => r.venue === 'RISEx')!;
    expect(risex.isBestFunding).toBe(false);
    expect(risex.fundingTag).toBeNull();
  });

  it('reverse verification (c): Arcus NVDA displays 35~49% with no 8h precision and is excluded from funding rank; Arcus MU displays ~30%', () => {
    expect(MARKET_DATA.NVDA.venues.Arcus.fundingRangeLabel).toBe('35~49%');
    expect(MARKET_DATA.NVDA.venues.Arcus.excludeFromBestFunding).toBe(true);
    expect(MARKET_DATA.MU.venues.Arcus.fundingRangeLabel).toBe('~30%');

    const nvdaLong = evaluateVenues('NVDA', 5, false, 'LONG');
    const arcusNvdaLong = nvdaLong.find((r) => r.venue === 'Arcus')!;
    expect(arcusNvdaLong.fundingRangeLabel).toBe('35~49%');
    expect(arcusNvdaLong.excludeFromBestFunding).toBe(true);
    expect(arcusNvdaLong.funding8hPct).toBeNull();
    expect(arcusNvdaLong.isBestFunding).toBe(false);

    // Even on NVDA SHORT (where Arcus midpoint 42% > Pacifica 27.26%), Arcus is excluded
    const nvdaShort = evaluateVenues('NVDA', 5, false, 'SHORT');
    const arcusNvdaShort = nvdaShort.find((r) => r.venue === 'Arcus')!;
    expect(arcusNvdaShort.isBestFunding).toBe(false);
    expect(arcusNvdaShort.fundingTag).toBeNull();
    expect(
      nvdaShort.filter((r) => r.isBestFunding).map((r) => r.venue),
    ).toEqual(['Pacifica']);

    const muLong = evaluateVenues('MU', 5, false, 'LONG');
    const arcusMu = muLong.find((r) => r.venue === 'Arcus')!;
    expect(arcusMu.fundingRangeLabel).toBe('~30%');
    expect(arcusMu.funding8hPct).toBeNull();
  });

  it('flags leverage above venue maxLeverage without negative distance', () => {
    const nvda15 = evaluateVenues('NVDA', 15, false, 'LONG');
    const pacificaNvda = nvda15.find((r) => r.venue === 'Pacifica')!;
    expect(pacificaNvda.exceedsMaxLeverage).toBe(true);
    expect(pacificaNvda.liqDistancePct).toBeNull();

    const mu15 = evaluateVenues('MU', 15, false, 'LONG');
    expect(mu15.find((r) => r.venue === 'Pacifica')!.exceedsMaxLeverage).toBe(true);
    expect(mu15.find((r) => r.venue === 'Pacifica')!.liqDistancePct).toBeNull();
    expect(mu15.find((r) => r.venue === 'Arcus')!.exceedsMaxLeverage).toBe(true);
    expect(mu15.find((r) => r.venue === 'Arcus')!.liqDistancePct).toBeNull();

    const soxl15 = evaluateVenues('SOXL', 15, false, 'LONG');
    const risexSoxl = soxl15.find((r) => r.venue === 'RISEx')!;
    expect(risexSoxl.exceedsMaxLeverage).toBe(true);
    expect(risexSoxl.liqDistancePct).toBeNull();

    // Direct formula guard against extreme leverage beyond max
    expect(calcLiquidationDistance(25, 0.05, 10)).toBeNull();
    expect(calcLiquidationDistance(25, 0.05)).toBeNull();
  });

  it('Variational entry-leverage trap MM = 0.5/L cuts margin buffer in half and shifts SOXL 5x from 34%/59% to 53%/72%', () => {
    const safeMm = getVariationalMm(0.025, 5, false);
    const trapMm = getVariationalMm(0.025, 5, true);
    expect(safeMm).toBeCloseTo(0.025, 6);
    expect(trapMm).toBeCloseTo(0.1, 6);

    // Initial margin buffer (1/L - MM) in trap mode is exactly half of (1/L)
    expect(1 / 5 - trapMm).toBeCloseTo(0.5 / 5, 6);

    const safeSoxlRow = evaluateVenues('SOXL', 5, false, 'LONG').find(
      (r) => r.venue === 'Variational',
    )!;
    const trapSoxlRow = evaluateVenues('SOXL', 5, true, 'LONG').find(
      (r) => r.venue === 'Variational',
    )!;

    expect(safeSoxlRow.liqDistancePct!).toBeCloseTo(17.9487, 3);
    expect(trapSoxlRow.liqDistancePct!).toBeCloseTo(11.1111, 3);
    expect(trapSoxlRow.liqDistancePct!).toBeLessThan(safeSoxlRow.liqDistancePct!);

    const safeProbs = calcLiquidationProbabilities('SOXL', 5, false);
    const trapProbs = calcLiquidationProbabilities('SOXL', 5, true);
    expect(safeProbs.risk5d).toBe(34);
    expect(safeProbs.risk20d).toBe(59);
    expect(trapProbs.risk5d).toBe(53);
    expect(trapProbs.risk20d).toBe(72);
  });
});

describe('exact anchor probabilities & monotonicity', () => {
  const expectedAnchors: Array<{
    asset: 'BTC' | 'NVDA' | 'MU' | 'SOXL';
    leverage: number;
    trap: boolean;
    risk5d: number;
    risk20d: number;
  }> = [
    { asset: 'BTC', leverage: 5, trap: false, risk5d: 3, risk20d: 20 },
    { asset: 'BTC', leverage: 7, trap: false, risk5d: 7, risk20d: 23 },
    { asset: 'NVDA', leverage: 5, trap: false, risk5d: 3, risk20d: 10 },
    { asset: 'NVDA', leverage: 7, trap: false, risk5d: 7, risk20d: 16 },
    { asset: 'MU', leverage: 5, trap: false, risk5d: 17, risk20d: 38 },
    { asset: 'MU', leverage: 7, trap: false, risk5d: 31, risk20d: 50 },
    { asset: 'SOXL', leverage: 2, trap: false, risk5d: 14, risk20d: 37 },
    { asset: 'SOXL', leverage: 3, trap: false, risk5d: 15, risk20d: 40 },
    { asset: 'SOXL', leverage: 5, trap: false, risk5d: 34, risk20d: 59 },
    { asset: 'SOXL', leverage: 7, trap: false, risk5d: 50, risk20d: 71 },
    { asset: 'SOXL', leverage: 5, trap: true, risk5d: 53, risk20d: 72 },
    { asset: 'SOXL', leverage: 7, trap: true, risk5d: 65, risk20d: 80 },
  ];

  it('matches all 12 confirmed anchor probability points exactly including SOXL 7x trap (65% / 80%)', () => {
    for (const anchor of expectedAnchors) {
      const res = calcLiquidationProbabilities(
        anchor.asset,
        anchor.leverage,
        anchor.trap,
      );
      expect(res.risk5d).toBe(anchor.risk5d);
      expect(res.risk20d).toBe(anchor.risk20d);
    }
  });

  it('reverse verification (b): SOXL 7x trapMode hits exact 65% / 80% and proxy notes declare upper-bound estimate', () => {
    const res = calcLiquidationProbabilities('SOXL', 7, true);
    expect(res.risk5d).toBe(65);
    expect(res.risk20d).toBe(80);
    expect(MARKET_DATA.SOXL.proxyNoteEn).toContain('upper-bound estimate');
    expect(MARKET_DATA.SOXL.proxyNoteKo).toContain('상한 추정');
  });

  it('is monotonically non-decreasing across 1x..20x for every asset in safe and trap modes', () => {
    for (const asset of ASSETS) {
      for (const trap of [false, true]) {
        let prev5 = -1;
        let prev20 = -1;
        for (let lev = 1; lev <= 20; lev += 1) {
          const { risk5d, risk20d } = calcLiquidationProbabilities(
            asset,
            lev,
            trap,
          );
          expect(risk5d).toBeGreaterThanOrEqual(0);
          expect(risk20d).toBeLessThanOrEqual(100);
          expect(risk20d).toBeGreaterThanOrEqual(risk5d);
          expect(risk5d).toBeGreaterThanOrEqual(prev5);
          expect(risk20d).toBeGreaterThanOrEqual(prev20);
          prev5 = risk5d;
          prev20 = risk20d;
        }
      }
    }
  });

  it('classifies risk tiers strictly: <10% low, 10%-29% caution, >=30% high', () => {
    expect(getRiskTier(0)).toBe('low');
    expect(getRiskTier(9)).toBe('low');
    expect(getRiskTier(10)).toBe('caution');
    expect(getRiskTier(29)).toBe('caution');
    expect(getRiskTier(30)).toBe('high');
    expect(getRiskTier(72)).toBe('high');
  });
});

describe('Fable 5.2 safe sizing & reverse verification guard', () => {
  it('computes Notional = R / s cleanly for BTC 5x default ($1,000, 2% risk)', () => {
    const res = calculateDeskResult({
      asset: 'BTC',
      direction: 'LONG',
      capitalUsd: 1000,
      leverage: 5,
      riskPct: 2,
      variationalTrap: false,
    });

    expect(res.safeSizing.guardTriggered).toBe(false);
    expect(res.safeSizing.stopDistancePct).toBeCloseTo(3.3, 4);
    expect(res.safeSizing.riskBudgetUsd).toBeCloseTo(20, 4);
    expect(res.safeSizing.safeNotionalUsd).toBeCloseTo(20 / 0.033, 4);
  });

  it('reverse verification (d): Fable 5.2 guard s <= 0.4 * d fires at BTC 15x and clamps stop distance', () => {
    const res = calculateDeskResult({
      asset: 'BTC',
      direction: 'LONG',
      capitalUsd: 1000,
      leverage: 15,
      riskPct: 2,
      variationalTrap: false,
    });

    const expectedLiqDistPct = ((1 / 15 - MARKET_DATA.BTC.refMm) / (1 - MARKET_DATA.BTC.refMm)) * 100;
    const expectedGuardStop = 0.4 * expectedLiqDistPct;

    expect(expectedGuardStop).toBeLessThan(3.3);
    expect(res.safeSizing.guardTriggered).toBe(true);
    expect(res.safeSizing.stopDistancePct).toBeCloseTo(expectedGuardStop, 6);
    expect(res.safeSizing.safeNotionalUsd).toBeCloseTo(
      20 / (expectedGuardStop / 100),
      4,
    );
  });

  it('handles zero, negative, NaN, and extreme capital without NaN or Infinity', () => {
    for (const capital of [0, -500, Number.NaN, Number.POSITIVE_INFINITY, 100_000_000]) {
      const sizing = calcSafeSizing('BTC', capital, 2, 19.19);
      expect(Number.isFinite(sizing.safeNotionalUsd)).toBe(true);
      expect(Number.isFinite(sizing.stopDistancePct)).toBe(true);
      expect(Number.isFinite(sizing.impliedLeverage)).toBe(true);
      expect(sizing.safeNotionalUsd).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('i18n helpers & copy polish', () => {
  it('resolves negative funding direction labels in EN and KO for LONG and SHORT', () => {
    expect(getNegativeFundingLabel(-135.43, 'LONG', 'en')).toBe('Longs receive');
    expect(getNegativeFundingLabel(-135.43, 'LONG', 'ko')).toBe('롱이 받음');
    expect(getNegativeFundingLabel(-135.43, 'SHORT', 'en')).toBe('Shorts pay');
    expect(getNegativeFundingLabel(-135.43, 'SHORT', 'ko')).toBe('숏이 지불');

    expect(getNegativeFundingLabel(0, 'LONG', 'en')).toBeNull();
    expect(getNegativeFundingLabel(10.29, 'SHORT', 'en')).toBeNull();
    expect(getNegativeFundingLabel(null, 'LONG', 'ko')).toBeNull();
  });

  it('uses polished sizing verdict and KO stop price example copy without code operators', () => {
    expect(COPY.en.sizingVerdictLine('$606', '$5,000', 5)).toBe(
      'Up to $606 vs $5,000 at 5x',
    );
    expect(COPY.en.shareCard.sizingVerdict('$606', '$5,000', 5)).toBe(
      'Up to $606 vs $5,000 at 5x',
    );
    expect(COPY.ko.sizingVerdictLine('$606', '$5,000', 5)).toBe(
      '5x에서 $5,000 대신 $606 이하',
    );
    expect(COPY.ko.shareCard.sizingVerdict('$606', '$5,000', 5)).toBe(
      '5x에서 $5,000 대신 $606 이하',
    );
    expect(COPY.ko.stopContextExample('LONG', '3.3%', '96.70')).toBe(
      '손절 -3.3% (예: $100 진입 시 $96.70)',
    );
    expect(COPY.ko.stopContextExample('SHORT', '3.3%', '103.30')).toBe(
      '손절 +3.3% (예: $100 진입 시 $103.30)',
    );
    expect(COPY.en.stopContextExample('LONG', '3.3%', '96.70')).toBe(
      'Stop -3.3% (e.g. $96.70 per $100 entry)',
    );
    expect(COPY.en.stressTest60dLine(34)).toBe(
      'Over 60 days: 34% liquidation risk (10,000 simulations)',
    );
    expect(COPY.ko.stressTest60dLine(34)).toBe(
      '60일까지 보면 청산 확률 34% (10,000번 시뮬레이션)',
    );
    expect(COPY.en.mcParamsLine('45%', '5.0', true, '+10.3%', true)).toContain(
      '1x base, 3x daily reset',
    );
    expect(COPY.ko.mcParamsLine('45%', '5.0', true, '+10.3%', true)).toContain(
      '기초 1x, 일일 3x 리셋',
    );
    expect(COPY.en.tagLowestFundingSnapshot).toBe('Lowest (snapshot)');
    expect(COPY.ko.tagLowestFundingSnapshot).toBe('최저 (스냅샷)');
    expect(COPY.en.shareCard.stressTest60dLine('34%')).toBe(
      '60-day stress test: 34% liquidation',
    );
  });
});
