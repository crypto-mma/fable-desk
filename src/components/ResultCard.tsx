import type { DeskCalculation } from '../lib/calculator';
import type { CopyDict } from '../lib/i18n';
import { formatKst } from '../lib/kst';
import {
  type ChanceLevel,
  chanceLevel,
  chanceNote,
  type HoldDays,
  type OddsView,
  type PrintedChance,
  printedChance,
  usedVolatility,
  VOLATILITY_CHOICES,
} from '../lib/odds';
import { ENGINE_CLOCK, stockShareOfNext24h } from '../lib/wasmRisk';

interface ResultCardProps {
  result: DeskCalculation;
  odds: OddsView | null;
  engineFailed: boolean;
  copy: CopyDict;
}

function formatMs(ms: number): string {
  if (!Number.isFinite(ms)) return '0';
  if (ms < 10) return ms.toFixed(1);
  return String(Math.round(ms));
}

const signed = (pct: number) => `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
const wholePct = (share: number) => `${Math.round(share * 100)}%`;

const LEVEL_CLASSES: Record<ChanceLevel, { text: string; bar: string }> = {
  under10: { text: 'text-[#4E5968]', bar: 'bg-[#8B95A1]' },
  from10: { text: 'risk-caution-text', bar: 'bg-risk-caution' },
  from30: { text: 'risk-high-text', bar: 'bg-risk-high' },
};

interface Tile {
  days: HoldDays;
  label: string;
  testId: string;
  printed: PrintedChance | null;
  note: { text: string; isWarning: boolean } | null;
}

function ChanceTile({ tile, copy }: { tile: Tile; copy: CopyDict }) {
  const { printed, note } = tile;
  const isRange = printed !== null && printed.from !== printed.to;
  return (
    <div className="p-3.5 sm:p-4 rounded-xl bg-[#F5F7FA] flex flex-col gap-1.5">
      <span className="text-[12px] sm:text-[13px] font-semibold text-secondary whitespace-nowrap">
        {tile.label}
      </span>
      <div
        data-testid={tile.testId}
        className={`h-[48px] sm:h-[61px] flex items-end font-bold tracking-tight tabular-nums whitespace-nowrap ${
          isRange
            ? 'text-[24px] sm:text-[40px] leading-[1.25]'
            : 'text-[46px] sm:text-[58px] leading-[1.05]'
        } ${printed ? LEVEL_CLASSES[chanceLevel(printed)].text : 'text-secondary'}`}
      >
        {printed ? copy.chance(printed) : '-'}
      </div>
      {note && (
        <p
          data-testid={`${tile.testId}-note`}
          className={`text-[12px] leading-[17px] break-keep ${note.isWarning ? 'font-semibold risk-caution-text' : 'text-[#4E5968]'}`}
        >
          {note.text}
        </p>
      )}
    </div>
  );
}

export function ResultCard({ result, odds, engineFailed, copy }: ResultCardProps) {
  const clock = ENGINE_CLOCK[result.asset];
  const tiles = ([1, 7] as const).map((days): Tile => {
    const pct = odds && (days === 1 ? odds.within24hPct : odds.within7dPct);
    const note = odds && chanceNote(result.asset, odds, days);
    return {
      days,
      label: days === 1 ? copy.within24hLabel : copy.within7dLabel,
      testId: days === 1 ? 'chance-24h-value' : 'chance-7d-value',
      printed: pct === null ? null : printedChance(result.asset, pct),
      note: note && {
        text: copy.chanceNote(note, days),
        isWarning: note.kind !== 'rate' && note.kind !== 'few',
      },
    };
  });
  const week = tiles[1].printed;
  const hasRange = tiles.some(({ printed }) => printed && printed.from !== printed.to);

  return (
    <section className="card-surface p-5 sm:p-6 flex flex-col gap-4 sm:gap-5">
      <div className="flex flex-col gap-1">
        <h1
          data-testid="verdict-line"
          className="text-[17px] leading-6 font-semibold tracking-tight text-ink break-keep"
        >
          {week
            ? copy.verdictLine(
                result.leverage,
                result.asset,
                result.direction,
                copy.chance(week),
              )
            : engineFailed
              ? copy.mcError
              : copy.mcLoading}
        </h1>
        <p
          data-testid="margin-line"
          className="text-[13px] leading-[19px] text-[#4E5968] break-keep tabular-nums"
        >
          {copy.marginLine(`${(result.refMm * 100).toFixed(1)}%`, result.variationalTrap)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {tiles.map((tile) => (
          <ChanceTile key={tile.days} tile={tile} copy={copy} />
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        {/* Solid up to the lower end of what is printed, lighter up to the upper end */}
        <div className="relative w-full h-2.5 rounded-full bg-canvas overflow-hidden">
          {week &&
            (['to', 'from'] as const).map((end) => (
              <div
                key={end}
                data-testid={`risk-meter-${end}`}
                className={`absolute inset-y-0 left-0 rounded-full transition-all duration-150 ${LEVEL_CLASSES[chanceLevel(week)].bar} ${end === 'to' ? 'opacity-40' : ''}`}
                style={{ width: `${week[end]}%` }}
              />
            ))}
        </div>
        <p className="text-[12px] leading-4 text-[#4E5968]">{copy.colourLegend}</p>
      </div>

      {odds && (
        <div className="pt-4 border-t border-divider flex flex-col gap-2.5">
          <p
            data-testid="odds-basis"
            data-basis={odds.basis}
            className={`text-[13px] leading-5 break-keep ${odds.basis === 'tested' ? 'text-[#4E5968]' : 'font-semibold risk-caution-text'}`}
          >
            {copy.basisNote[odds.basis]}{' '}
            <a
              href="#accuracy"
              className="font-semibold text-accent hover:opacity-80 transition-opacity"
            >
              {copy.basisLink}
            </a>
          </p>

          {hasRange && (
            <p
              data-testid="range-note"
              className="text-[13px] leading-5 text-[#4E5968] break-keep"
            >
              {copy.rangeNote}
            </p>
          )}

          <p
            data-testid="volatility-line"
            className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-5 font-medium text-ink tabular-nums"
          >
            <span>
              {odds.choice === 'measured'
                ? copy.volatilityLine(
                    wholePct(odds.volatility.annualVol),
                    formatKst(odds.volatility.asOfMs),
                  )
                : copy.whatIfLine(
                    wholePct(usedVolatility(odds)),
                    VOLATILITY_CHOICES[odds.choice],
                    wholePct(odds.volatility.annualVol),
                    formatKst(odds.volatility.asOfMs),
                  )}
            </span>
            <span
              data-testid="volatility-freshness"
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold leading-4 whitespace-nowrap ${
                odds.volatility.isOld
                  ? 'risk-caution-badge'
                  : 'bg-canvas border border-divider text-ink'
              }`}
            >
              {odds.volatility.isOld ? copy.volatilityOld : copy.volatilityFresh}
            </span>
          </p>

          {odds.fundingAprPct !== null && (
            <p
              data-testid="funding-input-note"
              className="text-[12px] leading-[18px] text-[#4E5968] break-keep"
            >
              {copy.fundingInputNote}
            </p>
          )}

          <details data-testid="mc-methodology-details" className="group">
            <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#4E5968] hover:text-ink transition-colors select-none">
              <span>{copy.howCalculatedLabel}</span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="transition-transform group-open:rotate-180"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </summary>

            <div className="mt-3 p-3.5 sm:p-4 rounded-xl bg-[#F5F7FA] flex flex-col gap-2 text-[12px] leading-[18px] text-[#4E5968] tabular-nums">
              <span
                data-testid="mc-elapsed-badge"
                className="self-start inline-flex items-center px-2.5 py-0.5 rounded-full bg-card border border-divider text-[11px] font-semibold leading-4"
              >
                {copy.mcEngineBadge(formatMs(odds.elapsedMs))}
              </span>
              <p>{copy.methodVolatility}</p>
              <p data-testid="method-calendar">
                {clock.hasMarketHours
                  ? copy.methodStockCalendar(
                      `${(stockShareOfNext24h(odds.startMs) * 100).toFixed(1)}%`,
                    )
                  : copy.methodCryptoCalendar}
              </p>
              <p>{copy.methodShape}</p>
              <p>{copy.methodMargin(`${(result.refMm * 100).toFixed(1)}%`)}</p>
              <p data-testid="method-funding">
                {odds.fundingAprPct === null
                  ? copy.methodNoFunding
                  : copy.methodFunding(signed(odds.fundingAprPct), result.direction)}
              </p>
              <p>{copy.methodSimilar}</p>
              <p>{copy.mcTailLossNote}</p>
            </div>
          </details>
        </div>
      )}
    </section>
  );
}
