import { describe, expect, it } from 'vitest';
import { ASSETS, MARKET_DATA } from '../data/markets';
import {
  calcLiquidationDistance,
  calcStopSizing,
  calculateDeskResult,
  evaluateVenues,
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

  it('gives a short the distance of the short rule, (1/L - MM) / (1 + MM)', () => {
    const distance = (asset: 'NVDA' | 'BTC', leverage: number) =>
      evaluateVenues(asset, leverage, false, 'SHORT').map((r) => r.liqDistancePct!);
    // The price at which a short is closed, (1 + 1/L) / (1 + MM), minus the entry price of 1.
    const rule = (leverage: number, mm: number) => 100 * ((1 + 1 / leverage) / (1 + mm) - 1);
    [0.05, 0.0333, 0.025, 0.03].forEach((mm, i) => {
      expect(distance('NVDA', 2)[i]).toBeCloseTo(rule(2, mm), 9);
    });
    expect(distance('NVDA', 2).map((d) => d.toFixed(1))).toEqual(['42.9', '45.2', '46.3', '45.6']);
    expect(Math.max(...distance('NVDA', 1), ...distance('BTC', 1))).toBeLessThan(100);

    const short = calculateDeskResult({
      asset: 'NVDA', direction: 'SHORT', capitalUsd: 1000, leverage: 5, riskPct: 2, variationalTrap: false,
    });
    expect(short.refLiqDistancePct).toBeCloseTo(rule(5, 0.03), 9);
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
    expect(byVenue.RISEx.fundingTag).toBeNull();
  });

  it('never ranks or tags saved snapshot rates, for any asset or direction', () => {
    for (const asset of ASSETS) {
      for (const direction of ['LONG', 'SHORT'] as const) {
        const rows = evaluateVenues(asset, 5, false, direction);
        expect(rows.every((r) => r.freshness === 'snapshot')).toBe(true);
        expect(rows.every((r) => r.fundingTag === null)).toBe(true);
      }
    }
  });

  it('dates every saved value in EN and KO', () => {
    for (const lang of ['en', 'ko'] as const) {
      const c = COPY[lang];
      for (const text of [
        c.sizingBasisNote,
        c.venueBasisNote,
        c.oldReadingAsOf,
        c.shareCard.sizingLabel,
      ]) {
        expect(text).toContain('2026-12-18');
      }
    }
  });

  it('reverse verification (c): Arcus NVDA displays 35~49% with no 8h precision; Arcus MU displays ~30%', () => {
    expect(MARKET_DATA.NVDA.venues.Arcus.fundingRangeLabel).toBe('35~49%');
    expect(MARKET_DATA.MU.venues.Arcus.fundingRangeLabel).toBe('~30%');

    const nvdaLong = evaluateVenues('NVDA', 5, false, 'LONG');
    const arcusNvdaLong = nvdaLong.find((r) => r.venue === 'Arcus')!;
    expect(arcusNvdaLong.fundingRangeLabel).toBe('35~49%');
    expect(arcusNvdaLong.funding8hPct).toBeNull();
    expect(arcusNvdaLong.fundingTag).toBeNull();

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
    expect(calcLiquidationDistance(25, 0.05, 'LONG', 10)).toBeNull();
    expect(calcLiquidationDistance(25, 0.05, 'LONG')).toBeNull();
  });

  it('Variational entry-leverage trap MM = 0.5/L cuts margin buffer in half', () => {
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
  });
});

describe('position size at the loss limit & stop guard', () => {
  it('computes Notional = R / s cleanly for BTC 5x default ($1,000, 2% risk)', () => {
    const res = calculateDeskResult({
      asset: 'BTC',
      direction: 'LONG',
      capitalUsd: 1000,
      leverage: 5,
      riskPct: 2,
      variationalTrap: false,
    });

    expect(res.stopSizing.guardTriggered).toBe(false);
    expect(res.stopSizing.stopDistancePct).toBeCloseTo(3.3, 4);
    expect(res.stopSizing.riskBudgetUsd).toBeCloseTo(20, 4);
    expect(res.stopSizing.notionalUsd).toBeCloseTo(20 / 0.033, 4);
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
    expect(res.stopSizing.guardTriggered).toBe(true);
    expect(res.stopSizing.stopDistancePct).toBeCloseTo(expectedGuardStop, 6);
    expect(res.stopSizing.notionalUsd).toBeCloseTo(
      20 / (expectedGuardStop / 100),
      4,
    );
  });

  it('handles zero, negative, NaN, and extreme capital without NaN or Infinity', () => {
    for (const capital of [0, -500, Number.NaN, Number.POSITIVE_INFINITY, 100_000_000]) {
      const sizing = calcStopSizing('BTC', capital, 2, 19.19);
      expect(Number.isFinite(sizing.notionalUsd)).toBe(true);
      expect(Number.isFinite(sizing.stopDistancePct)).toBe(true);
      expect(Number.isFinite(sizing.impliedLeverage)).toBe(true);
      expect(sizing.notionalUsd).toBeGreaterThanOrEqual(0);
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

  it('describes the position size and the stop price without telling the reader what to do', () => {
    expect(COPY.en.sizingVerdictLine('3.3%', '$606', '$20', '$5,000', 5)).toBe(
      'A $606 position loses $20 on a 3.3% move. Yours is $5,000 at 5x.',
    );
    expect(COPY.ko.sizingVerdictLine('3.3%', '$606', '$20', '$5,000', 5)).toBe(
      '가격이 3.3% 움직이면 $606 포지션에서 $20 손실이 납니다. 입력한 포지션은 5배, $5,000입니다.',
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
  });
});
