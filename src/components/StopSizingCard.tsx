import type { Direction } from '../data/markets';
import type { StopSizingResult } from '../lib/calculator';
import type { CopyDict } from '../lib/i18n';

interface StopSizingCardProps {
  stopSizing: StopSizingResult;
  capitalUsd: number;
  leverage: number;
  direction: Direction;
  entryPriceUsd: number | null;
  refLiqDistancePct: number;
  copy: CopyDict;
}

function formatPrice(val: number): string {
  if (val >= 1000) {
    return val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return val.toFixed(2);
}

export function StopSizingCard({
  stopSizing,
  capitalUsd,
  leverage,
  direction,
  entryPriceUsd,
  refLiqDistancePct,
  copy,
}: StopSizingCardProps) {
  const formattedNotional = `$${Math.round(stopSizing.notionalUsd).toLocaleString('en-US')}`;
  const formattedPlanned = `$${Math.round(capitalUsd * leverage).toLocaleString('en-US')}`;
  const formattedStop = `${stopSizing.stopDistancePct.toFixed(1)}%`;

  const stopRatio = stopSizing.stopDistancePct / 100;
  const stopContextText =
    entryPriceUsd !== null && entryPriceUsd > 0
      ? copy.stopContextCustom(
          direction,
          formattedStop,
          formatPrice(entryPriceUsd),
          formatPrice(
            direction === 'LONG'
              ? entryPriceUsd * (1 - stopRatio)
              : entryPriceUsd * (1 + stopRatio),
          ),
        )
      : copy.stopContextExample(
          direction,
          formattedStop,
          formatPrice(
            direction === 'LONG' ? 100 * (1 - stopRatio) : 100 * (1 + stopRatio),
          ),
        );

  return (
    <section className="card-surface p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-[17px] leading-6 font-semibold tracking-tight text-ink">
          {copy.stopSizingTitle}
        </h2>
        <p
          data-testid="sizing-verdict"
          className="text-[14px] leading-5 font-medium text-[#4E5968] tabular-nums"
        >
          {capitalUsd > 0
            ? copy.sizingVerdictLine(
                formattedStop,
                formattedNotional,
                `$${Math.round(stopSizing.riskBudgetUsd).toLocaleString('en-US')}`,
                formattedPlanned,
                leverage,
              )
            : copy.capitalZeroHint}
        </p>
      </div>

      {/* On a phone a long amount needs the full width */}
      <div
        className={`grid gap-3 sm:gap-4 sm:grid-cols-2 ${formattedNotional.length > 8 ? 'grid-cols-1' : 'grid-cols-2'}`}
      >
        <div className="p-3.5 sm:p-4 rounded-xl bg-[#F5F7FA] flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-secondary">
            {copy.stopSizeLabel}
          </span>
          <span
            data-testid="stop-size-value"
            className="text-[28px] sm:text-[32px] leading-10 font-bold tracking-tight text-ink tabular-nums"
          >
            {formattedNotional}
          </span>
        </div>

        <div className="p-3.5 sm:p-4 rounded-xl bg-[#F5F7FA] flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-secondary">
            {copy.stopDistanceLabel}
          </span>
          <span
            data-testid="stop-distance-value"
            className="text-[28px] sm:text-[32px] leading-10 font-bold tracking-tight text-ink tabular-nums"
          >
            {formattedStop}
          </span>
          <span
            data-testid="stop-price-context"
            className="text-[12px] leading-[16px] text-[#4E5968] tabular-nums pt-0.5"
          >
            {stopContextText}
          </span>
        </div>
      </div>

      <p
        data-testid="sizing-basis-note"
        className="text-[12px] leading-[18px] text-[#4E5968]"
      >
        {copy.sizingBasisNote}
      </p>

      {stopSizing.guardTriggered && (
        <div
          data-testid="guard-notice"
          className="px-3.5 py-2.5 rounded-xl bg-canvas border border-divider text-[13px] leading-[18px] text-ink tabular-nums"
        >
          {copy.guardActiveNotice(
            `${stopSizing.baseStopPct.toFixed(1)}%`,
            `${stopSizing.stopDistancePct.toFixed(1)}%`,
            `${refLiqDistancePct.toFixed(1)}%`,
          )}
        </div>
      )}

      <details className="pt-1 group">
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
        <p className="mt-2 px-3 py-2 rounded-lg bg-[#F5F7FA] text-[12px] leading-[18px] font-mono text-[#4E5968]">
          {copy.formulaLine}
        </p>
      </details>
    </section>
  );
}
