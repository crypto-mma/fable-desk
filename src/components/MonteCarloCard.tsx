import type { CopyDict } from '../lib/i18n';
import type { WasmMonteCarloResult } from '../lib/wasmRisk';

interface MonteCarloCardProps {
  mc: WasmMonteCarloResult | null;
  error: string | null;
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

export function MonteCarloCard({ mc, error, copy }: MonteCarloCardProps) {
  return (
    <section
      data-testid="mc-summary-card"
      className="card-surface p-5 sm:p-6 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[17px] leading-6 font-semibold tracking-tight text-ink">
          {copy.mcTitle}
        </h2>
        {mc ? (
          <span
            data-testid="mc-elapsed-badge"
            className="inline-flex items-center px-2.5 py-1 rounded-full bg-accent-soft text-accent text-[11px] font-semibold leading-4 font-mono tabular-nums"
          >
            {copy.mcEngineBadge(formatMs(mc.elapsedMs))}
          </span>
        ) : (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-canvas text-[#4E5968] text-[11px] font-semibold leading-4">
            {error ? copy.mcError : copy.mcLoading}
          </span>
        )}
      </div>

      {error && (
        <p data-testid="mc-error" className="text-[13px] text-risk-high">
          {error}
        </p>
      )}

      {mc && (
        <>
          <p
            data-testid="mc-params-line"
            className="text-[12px] leading-4 font-medium text-[#4E5968] tabular-nums"
          >
            {copy.mcParamsLine(
              `${Math.round(mc.annualVol * 100)}%`,
              mc.nu.toFixed(1),
              mc.includeFunding,
              `${mc.fundingAprDecimal >= 0 ? '+' : ''}${(mc.fundingAprDecimal * 100).toFixed(1)}%`,
            )}
          </p>

          {/* 5d / 20d / 60d Liquidation Probability Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="p-3 rounded-xl bg-[#F5F7FA] flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-secondary">
                {copy.mcLiq5d}
              </span>
              <span
                data-testid="mc-liq-5d"
                className="font-mono text-[20px] sm:text-[22px] leading-7 font-bold text-ink tabular-nums"
              >
                {mc.liqProb5d.toFixed(1)}%
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F5F7FA] flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-secondary">
                {copy.mcLiq20d}
              </span>
              <span
                data-testid="mc-liq-20d"
                className="font-mono text-[20px] sm:text-[22px] leading-7 font-bold text-ink tabular-nums"
              >
                {mc.liqProb20d.toFixed(1)}%
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F5F7FA] flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-secondary">
                {copy.mcLiq60d}
              </span>
              <span
                data-testid="mc-liq-60d"
                className="font-mono text-[20px] sm:text-[22px] leading-7 font-bold text-ink tabular-nums"
              >
                {mc.liqProb60d.toFixed(1)}%
              </span>
            </div>
          </div>

          {/* 95% VaR (p05) / CVaR 95% / 95% Max DD Strip */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="p-3 rounded-xl bg-[#F5F7FA] flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-secondary">
                {copy.mcVar95}
              </span>
              <span
                data-testid="mc-var-95"
                className="font-mono text-[16px] sm:text-[18px] leading-6 font-bold text-ink tabular-nums"
              >
                {formatSignedPct(mc.p05ReturnPct)}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F5F7FA] flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-secondary">
                {copy.mcCvar95}
              </span>
              <span
                data-testid="mc-cvar-95"
                className="font-mono text-[16px] sm:text-[18px] leading-6 font-bold text-ink tabular-nums"
              >
                {formatSignedPct(mc.cvar95Pct)}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F5F7FA] flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-secondary">
                {copy.mcMaxDd95}
              </span>
              <span
                data-testid="mc-max-dd-95"
                className="font-mono text-[16px] sm:text-[18px] leading-6 font-bold text-ink tabular-nums"
              >
                {mc.p95MaxDdPct.toFixed(1)}%
              </span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
