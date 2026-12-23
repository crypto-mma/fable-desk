import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AssetId } from '../data/markets';
import printedRanges from '../data/printedRanges.json';
import { COPY } from '../lib/i18n';
import { chanceLevel, printedChance } from '../lib/odds';

interface TestedGroup {
  start: number;
  end: number;
  rows: number;
  weeks: number;
  real: number;
  range: [number, number];
  predicted: number;
  enough: boolean;
}
type ByHold = Record<'1' | '7', TestedGroup[]>;

const { printed } = JSON.parse(
  readFileSync(new URL('../../research/calibration/data/results.json', import.meta.url), 'utf8'),
) as { printed: Record<string, ByHold> };

/** Groups of positions in the saved results, and a page asset that prints chances the same way. */
const GROUPS: Record<string, AssetId> = {
  BTC: 'BTC',
  '10 coins': 'BTC',
  'NVDA, MU and SOXL': 'NVDA',
  '10 stocks and ETFs': 'NVDA',
  '10 stocks and ETFs, starts at 06:00, 12:00 and 18:00': 'NVDA',
};

describe('printed ranges', () => {
  it('cover the saved results', () => {
    expect(Object.keys(printed)).toEqual(Object.keys(GROUPS));
  });

  for (const [who, asset] of Object.entries(GROUPS)) {
    for (const days of ['1', '7'] as const) {
      it(`${who}, ${days === '1' ? '24 hours' : '7 days'}: what we print holds what happened in the test`, () => {
        const judged = printed[who][days].filter((group) => group.enough);
        expect(judged.length).toBeGreaterThanOrEqual(3);
        for (const group of judged) {
          const label = `engine said ${100 * group.start} to ${100 * group.end}%, ${(100 * group.real).toFixed(1)}% happened`;
          // Every engine answer in the group, not only its middle: a moved edge must fail too.
          for (let pct = 100 * group.start; pct < 100 * group.end - 0.01; pct += 0.25) {
            const { from, to } = printedChance(asset, pct);
            if (from !== to) {
              expect(100 * group.real, label).toBeGreaterThanOrEqual(from);
              expect(100 * group.real, label).toBeLessThanOrEqual(to);
            } else {
              // A plain number is allowed only where the test does not show it to be clearly too low.
              expect(group.range[0], label).toBeLessThanOrEqual(group.predicted);
            }
          }
        }
      });
    }
  }

  it('leave no gap or overlap, and say that they were chosen after the results', () => {
    for (const ranges of [printedRanges.crypto, printedRanges.stocks]) {
      for (const [i, range] of ranges.entries()) {
        expect(range.print[0]).toBeLessThanOrEqual(range.from);
        expect(range.print[1]).toBeGreaterThanOrEqual(Math.min(100, range.below));
        if (i > 0) expect(range.from).toBeGreaterThanOrEqual(ranges[i - 1].below);
      }
    }
    expect(COPY.en.rangeNote).toMatch(/after seeing the results.*not passed a test/);
    expect(COPY.ko.rangeNote).toMatch(/결과를 본 뒤.*검증을 통과한 것은 아닙니다/);
    expect(COPY.en.accuracy.splitNote).toMatch(/after seeing the results/);
  });

  it('print in words a reader can check', () => {
    const show = (asset: AssetId, pct: number) => COPY.en.chance(printedChance(asset, pct));
    expect(show('BTC', 0)).toBe('under 10%');
    expect(show('BTC', 4.99)).toBe('under 10%');
    expect(show('BTC', 5)).toBe('5 to 15%');
    expect(show('BTC', 10)).toBe('10%');
    expect(show('NVDA', 5)).toBe('5 to 20%');
    expect(show('NVDA', 19.99)).toBe('10 to 25%');
    expect(show('NVDA', 20)).toBe('20%');
    expect(show('SOXL', 100)).toBe('over 80%');
    expect(COPY.ko.chance(printedChance('BTC', 3))).toBe('10% 미만');
    expect(COPY.ko.chance(printedChance('MU', 12))).toBe('10~25%');
    expect(COPY.ko.chance(printedChance('SOXL', 95))).toBe('80% 이상');
  });

  it('take their colour from the upper end', () => {
    expect(chanceLevel({ from: 0, to: 10 })).toBe('under10');
    expect(chanceLevel({ from: 5, to: 15 })).toBe('from10');
    expect(chanceLevel({ from: 29, to: 29 })).toBe('from10');
    expect(chanceLevel({ from: 30, to: 30 })).toBe('from30');
    expect(chanceLevel({ from: 80, to: 100 })).toBe('from30');
    expect(chanceLevel({ from: 25, to: 35 })).toBe('from30');
  });
});
