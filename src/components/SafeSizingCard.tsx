import type { SafeSizingResult } from '../lib/calculator';
import type { CopyDict } from '../lib/i18n';

interface SafeSizingCardProps {
  safeSizing: SafeSizingResult;
  refLiqDistancePct: number;
  copy: CopyDict;
}

export function SafeSizingCard({
  safeSizing,
  refLiqDistancePct,
  copy,
}: SafeSizingCardProps) {
  const formattedNotional = `$${Math.round(safeSizing.safeNotionalUsd).toLocaleString('en-US')}`;
  const formattedStop = `${safeSizing.stopDistancePct.toFixed(1)}%`;

  return (
    <section className="card-surface p-5 sm:p-6 flex flex-col gap-4">
      <h2 className="text-[17px] leading-6 font-semibold tracking-tight text-ink">
        {copy.safeSizingTitle}
      </h2>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="p-4 rounded-xl bg-[#F5F7FA] flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-secondary">
            {copy.safeNotionalLabel}
          </span>
          <span
            data-testid="safe-notional-value"
            className="text-[28px] sm:text-[32px] leading-10 font-bold tracking-tight text-ink tabular-nums"
          >
            {formattedNotional}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-[#F5F7FA] flex flex-col gap-1">
          <span className="text-[13px] font-semibold text-secondary">
            {copy.stopDistanceLabel}
          </span>
          <span
            data-testid="stop-distance-value"
            className="text-[28px] sm:text-[32px] leading-10 font-bold tracking-tight text-ink tabular-nums"
          >
            {formattedStop}
          </span>
        </div>
      </div>

      <p className="text-[13px] leading-[18px] text-secondary">
        {copy.formulaLine}
      </p>

      {safeSizing.guardTriggered && (
        <div
          data-testid="guard-notice"
          className="px-3.5 py-2.5 rounded-xl bg-canvas border border-divider text-[13px] leading-[18px] text-ink tabular-nums"
        >
          {copy.guardActiveNotice(
            `${safeSizing.baseStopPct.toFixed(1)}%`,
            `${safeSizing.stopDistancePct.toFixed(1)}%`,
            `${refLiqDistancePct.toFixed(1)}%`,
          )}
        </div>
      )}
    </section>
  );
}
