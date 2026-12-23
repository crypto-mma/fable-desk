import type { DeskCalculation } from '../lib/calculator';
import type { CopyDict } from '../lib/i18n';
import {
  formatBuilderFeeBps,
  type RisexBuilderConfig,
} from '../lib/risexBuilder';

interface RisexBuilderPreviewProps {
  result: DeskCalculation;
  config: RisexBuilderConfig;
  copy: CopyDict;
}

function formatEllipsisAddress(address: string): string {
  if (address.length < 12) return address;
  return `${address.slice(0, 6)}\u2026${address.slice(-4)}`;
}

export function RisexBuilderPreview({
  result,
  config,
  copy,
}: RisexBuilderPreviewProps) {
  const rp = copy.risexPreview;
  const formattedSafeNotional = `$${Math.round(
    result.safeSizing.safeNotionalUsd,
  ).toLocaleString('en-US')}`;
  const formattedStop = `${result.safeSizing.stopDistancePct.toFixed(1)}%`;
  const feeDisplay = formatBuilderFeeBps(config.feePpm);
  const shortFeeManager = formatEllipsisAddress(config.feeManagerAddress);

  const statusText =
    config.isConfigured &&
    config.builderSlug !== null &&
    config.builderId !== null
      ? rp.statusConfigured(config.builderSlug, config.builderId)
      : rp.statusNotRegistered;

  return (
    <details
      data-testid="risex-builder-preview"
      className="group w-full rounded-xl bg-card border border-divider overflow-hidden"
    >
      <summary
        data-testid="risex-builder-preview-summary"
        className="list-none cursor-pointer w-full px-4 py-3 flex items-center justify-between gap-2 text-[13px] font-medium text-[#4E5968] hover:text-ink transition-colors select-none"
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <span className="truncate font-semibold text-ink">
            {rp.toggleLabel}
          </span>
          <span
            data-testid="risex-builder-mode-pill"
            className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full bg-canvas border border-divider text-[11px] font-semibold text-[#4E5968] leading-4"
          >
            {config.isConfigured ? rp.badgeConfigured : rp.badgePreview}
          </span>
        </span>
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="shrink-0 text-secondary transition-transform group-open:rotate-180"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </summary>

      <div
        data-testid="risex-builder-preview-body"
        className="px-4 pb-4 pt-3 border-t border-divider bg-[#F9FAFB] flex flex-col gap-3 text-[12px] leading-[18px]"
      >
        {/* (a) Selected asset / direction / safe sizing RISEx routing preview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="p-2.5 rounded-lg bg-card border border-divider flex flex-col gap-0.5">
            <span className="text-[11px] font-medium text-secondary">
              {rp.marketLabel}
            </span>
            <span
              data-testid="risex-preview-route"
              className="text-[13px] font-semibold text-ink tabular-nums"
            >
              {result.asset} {result.direction} · {result.leverage}x (RISEx)
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-card border border-divider flex flex-col gap-0.5">
            <span className="text-[11px] font-medium text-secondary">
              {rp.safeSizingLabel}
            </span>
            <span
              data-testid="risex-preview-sizing"
              className="text-[13px] font-semibold text-ink tabular-nums"
            >
              {formattedSafeNotional} · Stop{' '}
              {result.direction === 'LONG' ? '-' : '+'}
              {formattedStop}
            </span>
          </div>
        </div>

        <dl className="flex flex-col gap-1.5 px-3 py-2.5 rounded-lg bg-card border border-divider">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-secondary font-medium">{rp.feeManagerLabel}</dt>
            <dd
              data-testid="risex-preview-feemanager"
              title={config.feeManagerAddress}
              className="font-mono text-[12px] font-medium text-ink"
            >
              {shortFeeManager}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-secondary font-medium">{rp.builderFeeLabel}</dt>
            <dd
              data-testid="risex-preview-fee"
              className="font-mono text-[12px] font-medium text-ink tabular-nums"
            >
              {feeDisplay}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-secondary font-medium">{rp.statusLabel}</dt>
            <dd
              data-testid="risex-preview-status"
              className="text-[12px] font-semibold text-[#4E5968] text-right"
            >
              {statusText}
            </dd>
          </div>
          <div className="pt-1 border-t border-divider/70 text-[11px] text-secondary">
            {rp.builderFeeCapNote}
          </div>
        </dl>

        {/* (b) How approve-fee + external routing would work if registered */}
        <div className="flex flex-col gap-1 text-[#4E5968]">
          <p className="font-semibold text-ink text-[12px]">{rp.flowTitle}</p>
          <p>{rp.flowStep1}</p>
          <p>{rp.flowStep2}</p>
        </div>

        {/* (c) External-user-only & non-advice notice */}
        <p
          data-testid="risex-preview-disclaimer"
          className="pt-2 border-t border-divider/80 text-[11px] font-medium text-secondary"
        >
          {rp.disclaimer}
        </p>
      </div>
    </details>
  );
}
