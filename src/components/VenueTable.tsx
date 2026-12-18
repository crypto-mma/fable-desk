import type { Lang } from '../data/markets';
import type { VenueComparisonRow } from '../lib/calculator';
import type { CopyDict } from '../lib/i18n';

interface VenueTableProps {
  venues: VenueComparisonRow[];
  variationalTrap: boolean;
  lang: Lang;
  copy: CopyDict;
}

export function VenueTable({
  venues,
  variationalTrap,
  lang,
  copy,
}: VenueTableProps) {
  const variationalRow = venues.find((v) => v.venue === 'Variational');
  const showTrapDelta =
    variationalRow?.listed &&
    variationalRow.variationalSafeLiqDistancePct != null &&
    variationalRow.variationalTrapLiqDistancePct != null &&
    Math.abs(
      variationalRow.variationalSafeLiqDistancePct -
        variationalRow.variationalTrapLiqDistancePct,
    ) > 0.05;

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
      <h2 className="text-[17px] leading-6 font-semibold tracking-tight text-ink">
        {copy.tableTitle}
      </h2>

      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-divider text-[#4E5968] text-[12px] font-semibold">
              <th className="py-2.5 pr-2 sm:pr-3 font-semibold">
                {copy.colVenue}
              </th>
              <th className="py-2.5 px-2 sm:px-3 text-right font-semibold whitespace-nowrap">
                {copy.colFunding}
              </th>
              <th className="py-2.5 pl-2 sm:pl-3 text-right font-semibold whitespace-nowrap">
                {copy.colLiqDist}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-divider">
            {venues.map((row) => {
              if (!row.listed) {
                return (
                  <tr key={row.venue} data-venue={row.venue} className="text-[#4E5968]">
                    <td className="py-3 pr-2 sm:pr-3 align-top">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[14px] font-semibold text-ink">
                          {row.venue}
                        </span>
                        <span className="text-[12px] leading-4 text-[#4E5968]">
                          {copy.tagNotListed}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-2 sm:px-3 text-right align-top font-mono text-[13px] whitespace-nowrap text-[#4E5968]">
                      {copy.tagNotListed}
                    </td>
                    <td className="py-3 pl-2 sm:pl-3 text-right align-top font-mono text-[13px] text-[#4E5968]">
                      -
                    </td>
                  </tr>
                );
              }

              const bestTagText =
                row.fundingTag === 'best_short'
                  ? copy.tagBestForShort
                  : row.fundingTag === 'lowest'
                    ? copy.tagLowestFunding
                    : null;

              const aprDisplay = row.fundingRangeLabel
                ? row.fundingRangeLabel
                : `${row.fundingAprPct!.toFixed(2)}%`;

              const fundingSubText = row.fundingRangeLabel
                ? row.excludeFromBestFunding
                  ? copy.fundingRangeSubLabel
                  : copy.fundingApproxSubLabel
                : row.funding8hPct !== null
                  ? `${row.funding8hPct.toFixed(4)}% / 8h`
                  : null;

              return (
                <tr key={row.venue} data-venue={row.venue}>
                  {/* Column 1: Venue + muted max leverage sub-line */}
                  <td className="py-3 pr-2 sm:pr-3 align-top whitespace-nowrap">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[14px] font-semibold text-ink">
                          {row.venue}
                        </span>
                        {row.venue === 'Variational' && variationalTrap && (
                          <span className="inline-flex px-1.5 py-0.5 rounded-full bg-canvas border border-divider text-[11px] font-semibold leading-3.5 text-ink">
                            {copy.tagTrapActive}
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] leading-4 font-medium text-[#4E5968] tabular-nums">
                        {copy.tagMax(row.maxLeverage!)}
                      </span>
                    </div>
                  </td>

                  {/* Column 2: Funding APR + inline best/lowest pill + >=12px AA 8h sub-number */}
                  <td className="py-3 px-2 sm:px-3 text-right align-top">
                    <div className="flex flex-col items-end gap-0.5">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {bestTagText && (
                          <span
                            data-testid={`funding-tag-${row.venue.toLowerCase()}`}
                            className="inline-flex px-2 py-0.5 rounded-full bg-accent-soft text-accent text-[11px] font-semibold leading-4 whitespace-nowrap"
                          >
                            {bestTagText}
                          </span>
                        )}
                        <span
                          className={
                            row.isBestFunding
                              ? 'font-mono text-[14px] font-semibold text-accent tabular-nums whitespace-nowrap'
                              : 'font-mono text-[14px] font-semibold text-ink tabular-nums whitespace-nowrap'
                          }
                        >
                          {aprDisplay}
                        </span>
                      </div>
                      {fundingSubText && (
                        <span className="font-mono text-[12px] leading-4 text-[#4E5968] tabular-nums whitespace-nowrap">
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
              );
            })}
          </tbody>
        </table>
      </div>

      {(showTrapDelta || extraNotes.length > 0) && (
        <div className="flex flex-col gap-1 pt-2 border-t border-divider text-[12px] leading-[18px] text-[#4E5968]">
          {showTrapDelta && (
            <p className="tabular-nums">
              {copy.variationalTrapCaption(
                `${variationalRow!.variationalSafeLiqDistancePct!.toFixed(1)}%`,
                `${variationalRow!.variationalTrapLiqDistancePct!.toFixed(1)}%`,
              )}
            </p>
          )}
          {extraNotes.map((item) => (
            <p key={item.venue}>
              <span className="font-semibold text-ink">{item.venue}:</span>{' '}
              {item.note}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
