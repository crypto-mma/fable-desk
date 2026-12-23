import {
  type DeskCalculation,
  getRiskTier,
  type RiskTier,
} from '../lib/calculator';
import type { CopyDict } from '../lib/i18n';
import type { WasmMonteCarloResult } from '../lib/wasmRisk';

interface ResultCardProps {
  result: DeskCalculation;
  mc: WasmMonteCarloResult | null;
  mcError: string | null;
  copy: CopyDict;
}

function formatMs(ms: number): string {
  if (!Number.isFinite(ms)) return '0';
  if (ms < 10) return ms.toFixed(1);
  return String(Math.round(ms));
}

function formatSignedPct(val: number): string {
  const rounded = val.toFixed(1);
  if (val > 0) return `+${rounded}%`;
  return `${rounded}%`;
}

function tierClasses(tier: RiskTier): {
  text: string;
  badge: string;
  bar: string;
} {
  if (tier === 'low') {
    return {
      text: 'risk-low-text',
      badge: 'risk-low-badge',
      bar: 'bg-risk-low',
    };
  }
  if (tier === 'caution') {
    return {
      text: 'risk-caution-text',
      badge: 'risk-caution-badge',
      bar: 'bg-risk-caution',
    };
  }
  return {
    text: 'risk-high-text',
    badge: 'risk-high-badge',
    bar: 'bg-risk-high',
  };
}

export function ResultCard({ result, mc, mcError, copy }: ResultCardProps) {
  const meta5d = tierClasses(result.tier5d);
  const meta20d = tierClasses(result.tier20d);
  const label5d = copy.tierLabels[result.tier5d];
  const label20d = copy.tierLabels[result.tier20d];

  const mc5dTier = mc ? tierClasses(getRiskTier(mc.liqProb5d)) : null;
  const mc20dTier = mc ? tierClasses(getRiskTier(mc.liqProb20d)) : null;
  const mc60dTier = mc ? tierClasses(getRiskTier(mc.liqProb60d)) : null;

  return (
    <section className="card-surface p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[17px] leading-6 font-semibold tracking-tight text-ink">
          {copy.verdictLine(
            result.leverage,
            result.asset,
            result.direction,
            result.risk20d,
            label20d,
          )}
        </h1>
        <p className="text-[14px] leading-5 text-[#4E5968]">
          {copy.backtestLine(result.backtest5xLiqDate, result.asset)}
        </p>
        <p
          data-testid="past-model-note"
          className="text-[12px] leading-[18px] text-[#4E5968]"
        >
          {copy.pastModelNote}
        </p>
        {result.direction === 'SHORT' && (
          <div>
            <span
              data-testid="short-basis-badge"
              className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-canvas border border-divider text-[12px] font-medium text-[#4E5968]"
            >
              {copy.shortModelBadge}
            </span>
          </div>
        )}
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

      {/* Single Clean Horizontal Risk Meter Bar (matches active 20-day risk tier color) */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[12px] font-medium text-[#4E5968]">
          <span>{copy.riskMeterLabel}</span>
          <span className="tabular-nums">{result.risk20d}% / 100%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-canvas overflow-hidden">
          <div
            data-testid="risk-meter-fill"
            className={`h-full rounded-full transition-all duration-150 ${meta20d.bar}`}
            style={{ width: `${Math.min(100, Math.max(0, result.risk20d))}%` }}
          />
        </div>
      </div>

      {/* Integrated 60-day Monte Carlo Stress Test Line + Collapsed Methodology Accordion */}
      <div className="pt-4 border-t border-divider flex flex-col gap-2.5">
        {mcError ? (
          <p data-testid="mc-error" className="text-[13px] text-risk-high">
            {mcError}
          </p>
        ) : mc ? (
          <p
            data-testid="mc-60d-stress-line"
            className="text-[13px] sm:text-[14px] leading-5 font-medium text-ink tabular-nums"
          >
            {copy.stressTest60dLine(Math.round(mc.liqProb60d))}
          </p>
        ) : (
          <p className="text-[13px] leading-5 text-[#4E5968]">
            {copy.mcLoading}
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

          {mc && mc5dTier && mc20dTier && mc60dTier && (
            <div className="mt-3 p-3.5 sm:p-4 rounded-xl bg-[#F5F7FA] flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  data-testid="mc-elapsed-badge"
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-card border border-divider text-[#4E5968] text-[11px] font-semibold leading-4 tabular-nums"
                >
                  {copy.mcEngineBadge(formatMs(mc.elapsedMs))}
                </span>
              </div>

              <p
                data-testid="mc-params-line"
                className="text-[12px] leading-4 font-medium text-[#4E5968] tabular-nums"
              >
                {copy.mcParamsLine(
                  `${Math.round(mc.annualVol * 100)}%`,
                  mc.nu.toFixed(1),
                  mc.includeFunding,
                  `${mc.fundingAprDecimal >= 0 ? '+' : ''}${(mc.fundingAprDecimal * 100).toFixed(1)}%`,
                  mc.isSoxl,
                )}
              </p>

              {/* 5d / 20d / 60d MC Detail Tiles (Pretendard tabular + risk-tier ink) */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-lg bg-card border border-divider flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-secondary">
                    {copy.mcLiq5d}
                  </span>
                  <span
                    data-testid="mc-liq-5d"
                    className={`font-sans text-[19px] sm:text-[21px] leading-7 font-bold tabular-nums ${mc5dTier.text}`}
                  >
                    {mc.liqProb5d.toFixed(1)}%
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-card border border-divider flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-secondary">
                    {copy.mcLiq20d}
                  </span>
                  <span
                    data-testid="mc-liq-20d"
                    className={`font-sans text-[19px] sm:text-[21px] leading-7 font-bold tabular-nums ${mc20dTier.text}`}
                  >
                    {mc.liqProb20d.toFixed(1)}%
                  </span>
                </div>

                <div className="p-2.5 rounded-lg bg-card border border-divider flex flex-col gap-0.5">
                  <span className="text-[11px] font-semibold text-secondary">
                    {copy.mcLiq60d}
                  </span>
                  <span
                    data-testid="mc-liq-60d"
                    className={`font-sans text-[19px] sm:text-[21px] leading-7 font-bold tabular-nums ${mc60dTier.text}`}
                  >
                    {mc.liqProb60d.toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* Optional Tail-Loss Summary + Full Margin Loss Note */}
              <div className="pt-2 border-t border-divider/80 flex flex-col gap-1 text-[12px] leading-[18px] text-[#4E5968] tabular-nums">
                <p data-testid="mc-tail-summary" className="font-medium text-ink">
                  {copy.mcVar95} {formatSignedPct(mc.p05ReturnPct)} ·{' '}
                  {copy.mcCvar95} {formatSignedPct(mc.cvar95Pct)} ·{' '}
                  {copy.mcMaxDd95} {mc.p95MaxDdPct.toFixed(1)}%
                </p>
                <p>{copy.mcTailLossNote}</p>
                <p data-testid="mc-methodology-note">
                  {copy.mcMethodologyNote}
                </p>
              </div>
            </div>
          )}
        </details>
      </div>
    </section>
  );
}
