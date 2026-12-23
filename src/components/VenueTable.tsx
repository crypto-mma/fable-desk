import { useDeferredValue, useMemo } from 'react';
import type { Direction, Lang } from '../data/markets';
import { usableFundingAprPct, type VenueComparisonRow } from '../lib/calculator';
import { type CopyDict, getNegativeFundingLabel } from '../lib/i18n';
import type { VenueSourceSummary } from '../lib/liveVenues';
import { type CalendarGap, printedChance } from '../lib/odds';
import { type OddsRequest, runLiquidationOdds } from '../lib/wasmRisk';

interface VenueTableProps {
  venues: VenueComparisonRow[];
  direction: Direction;
  variationalTrap: boolean;
  lang: Lang;
  copy: CopyDict;
  sourceSummary: VenueSourceSummary;
  /** What the headline was calculated with. Null while there is no headline. */
  headline: OddsRequest | null;
  includeFunding: boolean;
  /** What the calendar misses in the next 24 hours. */
  dayGap: CalendarGap | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

/** The headline's calculation with this venue's own margin and live funding rate. */
function VenueOdds({
  row,
  headline,
  includeFunding,
  copy,
}: {
  row: VenueComparisonRow;
  headline: OddsRequest | null;
  includeFunding: boolean;
  copy: CopyDict;
}) {
  const wanted =
    headline &&
    JSON.stringify({
      ...headline,
      mm: row.mmPct! / 100,
      fundingAprPct: includeFunding
        ? (usableFundingAprPct(row) ?? headline.fundingAprPct)
        : 0,
    } satisfies OddsRequest);
  // Four more simulations would hold up the slider, so they run after the headline is on screen.
  const settled = useDeferredValue(wanted, null);
  const odds = useMemo(() => {
    if (!settled) return null;
    try {
      return runLiquidationOdds(JSON.parse(settled));
    } catch (err) {
      console.error(err);
      return null;
    }
  }, [settled]);
  const mm = `${row.mmPct!.toFixed(1)}%`;
  const show = (pct: number) => copy.chance(printedChance(headline!.asset, pct));
  return (
    <span
      data-testid={`venue-odds-${row.venue.toLowerCase()}`}
      className="text-[12px] leading-[17px] font-medium text-ink tabular-nums"
    >
      {odds && settled === wanted
        ? copy.venueOdds(mm, show(odds.within24hPct), show(odds.within7dPct))
        : copy.venueOddsPending(mm)}
    </span>
  );
}

export function VenueTable({
  venues,
  direction,
  variationalTrap,
  lang,
  copy,
  sourceSummary,
  headline,
  includeFunding,
  dayGap,
  isRefreshing,
  onRefresh,
}: VenueTableProps) {
  const extraNotes = venues
    .map((row) => ({
      venue: row.venue,
      note: lang === 'ko' ? row.noteKo : row.noteEn,
    }))
    .filter((entry): entry is { venue: typeof entry.venue; note: string } =>
      Boolean(entry.note),
    );

  return (
    <section className="card-surface p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[17px] leading-6 font-semibold tracking-tight text-ink">
          {copy.tableTitle}
        </h2>
        <div className="flex items-center gap-2 ml-auto">
          <span
            data-testid="venues-updated-at"
            className="text-[12px] leading-4 font-medium text-[#4E5968] tabular-nums whitespace-nowrap"
          >
            {sourceSummary.latestTimeKst
              ? copy.updatedAtKst(sourceSummary.latestTimeKst)
              : copy.snapshotAtShort}
          </span>
          <button
            type="button"
            data-testid="refresh-venues-btn"
            disabled={isRefreshing}
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-canvas border border-divider text-[12px] font-semibold text-secondary hover:text-ink disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={isRefreshing ? 'animate-spin' : undefined}
            >
              <polyline points="23 4 23 10 17 10" />
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
            </svg>
            <span>{isRefreshing ? copy.refreshingBtn : copy.refreshBtn}</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-divider text-[#4E5968] text-[12px] font-semibold align-bottom">
              <th className="py-2.5 pr-2 sm:pr-3 font-semibold">
                {copy.colVenue}
              </th>
              <th className="py-2.5 px-2 sm:px-3 text-right font-semibold whitespace-nowrap">
                {copy.colFunding}
              </th>
              <th className="py-2.5 pl-2 sm:pl-3 text-right font-semibold whitespace-pre sm:whitespace-nowrap">
                {copy.colLiqDist}
              </th>
            </tr>
          </thead>
            {venues.map((row) => {
              if (!row.listed) {
                return (
                  <tbody key={row.venue} className="border-b border-divider last:border-b-0">
                    <tr data-venue={row.venue} className="text-[#4E5968]">
                      <td className="py-3 pr-2 sm:pr-3 align-top">
                        <span className="text-[14px] font-semibold text-ink">
                          {row.venue}
                        </span>
                      </td>
                      <td className="py-3 px-2 sm:px-3 text-right align-top font-mono text-[13px] whitespace-nowrap text-[#4E5968]">
                        {copy.tagNotListed}
                      </td>
                      <td className="py-3 pl-2 sm:pl-3 text-right align-top font-mono text-[13px] text-[#4E5968]">
                        -
                      </td>
                    </tr>
                  </tbody>
                );
              }

              const isOldReading = row.freshness === 'snapshot';
              const rateTagText =
                row.fundingTag === 'highest'
                  ? copy.tagHighestFunding
                  : row.fundingTag === 'lowest'
                    ? copy.tagLowestFunding
                    : null;

              const aprDisplay = row.fundingRangeLabel
                ? row.fundingRangeLabel
                : `${row.fundingAprPct!.toFixed(2)}%`;

              const fundingSubText = isOldReading
                ? copy.oldReadingAsOf
                : row.funding8hPct !== null
                  ? `${row.funding8hPct.toFixed(4)}% / 8h`
                  : null;

              const negativeFundingLabel = isOldReading
                ? null
                : getNegativeFundingLabel(row.fundingAprPct, direction, lang);

              return (
                <tbody key={row.venue} className="border-b border-divider last:border-b-0">
                  <tr data-venue={row.venue}>
                    {/* Column 1: Venue + freshness badge + muted max leverage sub-line */}
                    <td className="py-3 pr-2 sm:pr-3 align-top">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[14px] font-semibold text-ink">
                            {row.venue}
                          </span>
                          <span
                            data-testid={`venue-freshness-${row.venue.toLowerCase()}`}
                            className={
                              row.freshness === 'live'
                                ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-canvas border border-divider text-[10px] font-semibold leading-3.5 text-ink whitespace-nowrap'
                                : row.freshness === 'stale'
                                  ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full risk-caution-badge text-[10px] font-semibold leading-3.5 whitespace-nowrap'
                                  : 'inline-flex items-center px-1.5 py-0.5 rounded-full bg-canvas border border-divider text-[10px] font-semibold leading-3.5 text-[#4E5968] whitespace-nowrap'
                            }
                          >
                            {row.freshness === 'live' && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#6B7684]"
                                aria-hidden="true"
                              />
                            )}
                            {row.freshness === 'stale' && (
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-risk-caution"
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              {row.freshness === 'live'
                                ? copy.badgeLive
                                : row.freshness === 'stale'
                                  ? copy.badgeStale
                                  : copy.badgeSnapshot}
                            </span>
                          </span>
                          {row.isOutlier && (
                            <span
                              data-testid={`venue-outlier-${row.venue.toLowerCase()}`}
                              className="inline-flex px-1.5 py-0.5 rounded-full risk-high-badge text-[10px] font-semibold leading-3.5 whitespace-nowrap"
                            >
                              {copy.badgeOutlier}
                            </span>
                          )}
                          {row.venue === 'Variational' && variationalTrap && (
                            <span className="inline-flex px-1.5 py-0.5 rounded-full bg-canvas border border-divider text-[11px] font-semibold leading-3.5 text-ink whitespace-nowrap">
                              {copy.tagTrapActive}
                            </span>
                          )}
                        </div>
                        <span className="flex flex-wrap items-center gap-x-1 text-[12px] leading-4 font-medium text-[#4E5968] tabular-nums">
                          <span className="whitespace-nowrap">
                            {copy.tagMax(row.maxLeverage!)}
                          </span>
                        </span>
                      </div>
                    </td>

                    {/* Column 2: Funding APR + inline lowest/highest pill + >=12px AA 8h sub-number */}
                    <td className="py-3 px-2 sm:px-3 text-right align-top">
                      <div className="flex flex-col items-end gap-0.5">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {rateTagText && (
                            <span
                              data-testid={`funding-tag-${row.venue.toLowerCase()}`}
                              className="inline-flex px-2 py-0.5 rounded-full bg-canvas border border-divider text-ink text-[11px] font-semibold leading-4 whitespace-nowrap"
                            >
                              {rateTagText}
                            </span>
                          )}
                          <span
                            className={
                              isOldReading
                                ? 'font-mono text-[14px] font-medium text-[#4E5968] tabular-nums whitespace-nowrap'
                                : 'font-mono text-[14px] font-semibold text-ink tabular-nums whitespace-nowrap'
                            }
                          >
                            {aprDisplay}
                          </span>
                        </div>
                        {negativeFundingLabel && (
                          <span
                            data-testid={`negative-funding-label-${row.venue.toLowerCase()}`}
                            className={
                              direction === 'LONG'
                                ? 'text-[12px] leading-4 font-semibold text-[#4E5968] whitespace-nowrap'
                                : 'text-[12px] leading-4 font-semibold text-risk-caution whitespace-nowrap'
                            }
                          >
                            {negativeFundingLabel}
                          </span>
                        )}
                        {fundingSubText && (
                          <span className="font-mono text-[12px] leading-4 text-[#4E5968] tabular-nums whitespace-pre sm:whitespace-nowrap">
                            {fundingSubText}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Column 3: Liq. Dist */}
                    <td className="py-3 pl-2 sm:pl-3 text-right align-top font-mono text-[14px] font-semibold tabular-nums whitespace-nowrap">
                      {row.exceedsMaxLeverage || row.liqDistancePct === null ? (
                        <span className="text-[12px] font-medium text-[#4E5968]">
                          {copy.tagExceedsMax(row.maxLeverage!)}
                        </span>
                      ) : (
                        <span className="text-ink">
                          {row.liqDistancePct.toFixed(1)}%
                        </span>
                      )}
                    </td>
                  </tr>
                  {!row.exceedsMaxLeverage && (
                    <tr>
                      <td colSpan={3} className="pb-3">
                        <VenueOdds
                          row={row}
                          headline={headline}
                          includeFunding={includeFunding}
                          copy={copy}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              );
            })}
        </table>
      </div>

      <div className="flex flex-col gap-1 pt-2 border-t border-divider text-[12px] leading-[18px] text-[#4E5968]">
        {dayGap && (
          <p data-testid="venue-gap-note" className="font-semibold risk-caution-text break-keep">
            {copy.venueGapNote(dayGap)}
          </p>
        )}
        <p data-testid="venue-odds-note">{copy.venueOddsNote}</p>
        <p data-testid="venue-basis-note">{copy.venueBasisNote}</p>
        {extraNotes.map((item) => (
          <p key={item.venue}>
            <span className="font-semibold text-ink">{item.venue}:</span>{' '}
            {item.note} ({copy.oldReadingAsOf})
          </p>
        ))}
      </div>
    </section>
  );
}
