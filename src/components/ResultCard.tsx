import {
  type DeskCalculation,
  getRiskTier,
  type RiskTier,
} from '../lib/calculator';
import type { CopyDict } from '../lib/i18n';
import { formatKst } from '../lib/kst';
import type { OddsView } from '../lib/odds';
import { ENGINE_CLOCK, stockShareOfNext24h } from '../lib/wasmRisk';

interface ResultCardProps {
  result: DeskCalculation;
  odds: OddsView | null;
  engineError: string | null;
  copy: CopyDict;
}

function formatMs(ms: number): string {
  if (!Number.isFinite(ms)) return '0';
  if (ms < 10) return ms.toFixed(1);
  return String(Math.round(ms));
}

const TIER_CLASSES: Record<
  RiskTier,
  { text: string; badge: string; bar: string }
> = {
  low: { text: 'risk-low-text', badge: 'risk-low-badge', bar: 'bg-risk-low' },
  medium: {
    text: 'risk-caution-text',
    badge: 'risk-caution-badge',
    bar: 'bg-risk-caution',
  },
  high: { text: 'risk-high-text', badge: 'risk-high-badge', bar: 'bg-risk-high' },
};

function ChanceTile({
  label,
  pct,
  testId,
  copy,
}: {
  label: string;
  pct: number | null;
  testId: string;
  copy: CopyDict;
}) {
  const tier = pct === null ? null : getRiskTier(Math.round(pct));
  const text = pct === null ? '-' : copy.chance(pct);
  const isExact = /^\d+%$/.test(text);
  return (
    <div className="p-3.5 sm:p-4 rounded-xl bg-[#F5F7FA] flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-[12px] sm:text-[13px] font-semibold text-secondary whitespace-nowrap">
          {label}
        </span>
        {tier && (
          <span
            className={`px-2 sm:px-2.5 py-0.5 rounded-full text-[11px] font-semibold leading-4 shrink-0 ${TIER_CLASSES[tier].badge}`}
          >
            {copy.tierLabels[tier]}
          </span>
        )}
      </div>
      <div
        data-testid={testId}
        className={`h-[48px] sm:h-[61px] flex items-end font-bold tracking-tight tabular-nums whitespace-nowrap ${
          isExact
            ? 'text-[46px] sm:text-[58px] leading-[1.05]'
            : 'text-[27px] sm:text-[40px] leading-[1.25]'
        } ${tier ? TIER_CLASSES[tier].text : 'text-secondary'}`}
      >
        {text}
      </div>
    </div>
  );
}

export function ResultCard({ result, odds, engineError, copy }: ResultCardProps) {
  const weekTier = odds ? getRiskTier(Math.round(odds.within7dPct)) : null;
  const clock = ENGINE_CLOCK[result.asset];

  return (
    <section className="card-surface p-5 sm:p-6 flex flex-col gap-5">
      <h1
        data-testid="verdict-line"
        className="text-[17px] leading-6 font-semibold tracking-tight text-ink break-keep"
      >
        {odds && weekTier
          ? copy.verdictLine(
              result.leverage,
              result.asset,
              result.direction,
              copy.chance(odds.within7dPct),
              copy.tierLabels[weekTier],
            )
          : (engineError ?? copy.mcLoading)}
      </h1>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <ChanceTile
          label={copy.within24hLabel}
          pct={odds?.within24hPct ?? null}
          testId="chance-24h-value"
          copy={copy}
        />
        <ChanceTile
          label={copy.within7dLabel}
          pct={odds?.within7dPct ?? null}
          testId="chance-7d-value"
          copy={copy}
        />
      </div>

      <div className="w-full h-2.5 rounded-full bg-canvas overflow-hidden">
        <div
          data-testid="risk-meter-fill"
          className={`h-full rounded-full transition-all duration-150 ${weekTier ? TIER_CLASSES[weekTier].bar : ''}`}
          style={{ width: `${odds?.within7dPct ?? 0}%` }}
        />
      </div>

      {odds && (
        <div className="pt-4 border-t border-divider flex flex-col gap-2.5">
          <p
            data-testid="volatility-line"
            className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] sm:text-[14px] leading-5 font-medium text-ink tabular-nums"
          >
            <span>
              {copy.volatilityLine(
                `${Math.round(odds.volatility.annualVol * 100)}%`,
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

          <p
            data-testid="odds-basis"
            data-basis={odds.basis}
            className={`text-[13px] leading-5 ${odds.basis === 'tested' ? 'text-[#4E5968]' : 'font-semibold risk-caution-text'}`}
          >
            {copy.basisNote[odds.basis]}{' '}
            <a
              href="#accuracy"
              className="font-semibold text-accent hover:opacity-80 transition-opacity"
            >
              {copy.basisLink}
            </a>
          </p>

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
                  : copy.methodFunding(
                      `${odds.fundingAprPct >= 0 ? '+' : ''}${odds.fundingAprPct.toFixed(1)}%`,
                      result.direction,
                    )}
              </p>
              <p>{copy.methodTiers}</p>
              <p>{copy.mcTailLossNote}</p>
            </div>
          </details>
        </div>
      )}
    </section>
  );
}
