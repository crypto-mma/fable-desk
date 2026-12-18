import type { DeskCalculation, RiskTier } from '../lib/calculator';
import type { CopyDict } from '../lib/i18n';

interface ResultCardProps {
  result: DeskCalculation;
  copy: CopyDict;
}

function tierClasses(tier: RiskTier): { text: string; badge: string } {
  if (tier === 'low') {
    return { text: 'risk-low-text', badge: 'risk-low-badge' };
  }
  if (tier === 'caution') {
    return { text: 'risk-caution-text', badge: 'risk-caution-badge' };
  }
  return { text: 'risk-high-text', badge: 'risk-high-badge' };
}

export function ResultCard({ result, copy }: ResultCardProps) {
  const meta5d = tierClasses(result.tier5d);
  const meta20d = tierClasses(result.tier20d);
  const label5d = copy.tierLabels[result.tier5d];
  const label20d = copy.tierLabels[result.tier20d];

  return (
    <section className="card-surface p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-[17px] leading-6 font-semibold tracking-tight text-ink">
          {copy.verdictLine(
            result.leverage,
            result.asset,
            result.direction,
            result.risk20d,
            label20d,
          )}
        </h1>
        <p className="text-[14px] leading-5 text-secondary">
          {copy.backtestLine(result.backtest5xLiqDate, result.asset)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {/* 5-Day Liquidation Risk */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-[#F5F7FA] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[12px] sm:text-[13px] font-semibold text-secondary whitespace-nowrap">
              {copy.risk5dLabel}
            </span>
            <span
              className={`px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] font-semibold leading-4 shrink-0 ${meta5d.badge}`}
            >
              {label5d}
            </span>
          </div>
          <div
            data-testid="risk-5d-value"
            className={`text-[46px] sm:text-[58px] leading-[1.05] font-bold tracking-tight tabular-nums ${meta5d.text}`}
          >
            {result.risk5d}%
          </div>
        </div>

        {/* 20-Day Liquidation Risk */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-[#F5F7FA] flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[12px] sm:text-[13px] font-semibold text-secondary whitespace-nowrap">
              {copy.risk20dLabel}
            </span>
            <span
              className={`px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] font-semibold leading-4 shrink-0 ${meta20d.badge}`}
            >
              {label20d}
            </span>
          </div>
          <div
            data-testid="risk-20d-value"
            className={`text-[46px] sm:text-[58px] leading-[1.05] font-bold tracking-tight tabular-nums ${meta20d.text}`}
          >
            {result.risk20d}%
          </div>
        </div>
      </div>

      {/* Single Clean Horizontal Risk Meter Bar */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[12px] font-medium text-secondary">
          <span>{copy.riskMeterLabel}</span>
          <span className="tabular-nums">{result.risk20d}% / 100%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-canvas overflow-hidden">
          <div
            className="h-full rounded-full bg-accent transition-all duration-150"
            style={{ width: `${Math.min(100, Math.max(0, result.risk20d))}%` }}
          />
        </div>
      </div>
    </section>
  );
}
