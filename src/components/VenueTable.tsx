import type { Lang } from '../data/markets';
import type { VenueComparisonRow } from '../lib/calculator';
import type { CopyDict } from '../lib/i18n';

interface VenueTableProps {
  venues: VenueComparisonRow[];
  variationalTrap: boolean;
  lang: Lang;
  copy: CopyDict;
}

function formatFunding(apr: number, rate8h: number): string {
  const aprText = `${apr.toFixed(2)}%`;
  const h8Text = `${rate8h.toFixed(4)}%`;
  return `${aprText} / ${h8Text}`;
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
            <tr className="border-b border-divider text-secondary text-[11px] sm:text-[12px] font-semibold">
              <th className="py-2.5 pr-1.5 sm:pr-3 font-semibold">{copy.colVenue}</th>
              <th className="py-2.5 px-1.5 sm:px-3 text-right font-semibold whitespace-nowrap">
                <span className="hidden sm:inline">{copy.colFunding}</span>
                <span className="sm:hidden">{copy.shareCard.colFunding}</span>
              </th>
              <th className="py-2.5 px-1.5 sm:px-3 text-right font-semibold whitespace-nowrap">
                <span className="hidden sm:inline">{copy.colLiqDist}</span>
                <span className="sm:hidden">{copy.shareCard.colLiqDist}</span>
              </th>
              <th className="py-2.5 pl-1.5 sm:pl-3 text-right font-semibold whitespace-nowrap">
                {copy.colTag}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-divider">
            {venues.map((row) => {
              if (!row.listed) {
                return (
                  <tr key={row.venue} className="text-secondary">
                    <td className="py-3 pr-1.5 sm:pr-3 text-[13px] sm:text-[14px] font-semibold text-ink">
                      {row.venue}
                    </td>
                    <td className="py-3 px-1.5 sm:px-3 text-right font-mono text-[12px] sm:text-[14px] whitespace-nowrap">
                      {copy.tagNotListed}
                    </td>
                    <td className="py-3 px-1.5 sm:px-3 text-right font-mono text-[12px] sm:text-[14px]">
                      -
                    </td>
                    <td className="py-3 pl-1.5 sm:pl-3 text-right text-[11px] sm:text-[12px] font-medium text-secondary whitespace-nowrap">
                      {copy.tagNotListed}
                    </td>
                  </tr>
                );
              }

              const fundingDesktopClass = row.isLowestFunding
                ? 'hidden sm:inline-block px-2 py-1 rounded-lg bg-accent-soft text-accent font-mono text-[14px] font-medium tabular-nums whitespace-nowrap'
                : 'hidden sm:inline font-mono text-[14px] font-medium text-ink tabular-nums whitespace-nowrap';

              const fundingMobileWrapClass = row.isLowestFunding
                ? 'sm:hidden inline-flex flex-col items-end px-1.5 py-0.5 rounded-lg bg-accent-soft text-accent font-mono tabular-nums whitespace-nowrap'
                : 'sm:hidden inline-flex flex-col items-end font-mono text-ink tabular-nums whitespace-nowrap';

              return (
                <tr key={row.venue}>
                  <td className="py-3 pr-1.5 sm:pr-3 text-[13px] sm:text-[14px] font-semibold text-ink whitespace-nowrap">
                    {row.venue}
                  </td>
                  <td className="py-3 px-1.5 sm:px-3 text-right">
                    <div className="flex flex-col items-end">
                      <span className={fundingDesktopClass}>
                        {formatFunding(row.fundingAprPct!, row.funding8hPct!)}
                      </span>
                      <span className={fundingMobileWrapClass}>
                        <span className="text-[12px] font-semibold leading-4">
                          {row.fundingAprPct!.toFixed(2)}%
                        </span>
                        <span
                          className={
                            row.isLowestFunding
                              ? 'text-[10px] leading-3 text-accent/80'
                              : 'text-[10px] leading-3 text-secondary'
                          }
                        >
                          {row.funding8hPct!.toFixed(4)}%
                        </span>
                      </span>
                      {row.fundingRangeLabel && (
                        <span className="text-[10px] sm:text-[11px] text-secondary mt-0.5 tabular-nums">
                          ({row.fundingRangeLabel})
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-1.5 sm:px-3 text-right font-mono text-[12px] sm:text-[14px] font-medium tabular-nums whitespace-nowrap">
                    {row.exceedsMaxLeverage || row.liqDistancePct === null ? (
                      <span className="text-secondary">
                        {copy.tagExceedsMax(row.maxLeverage!)}
                      </span>
                    ) : (
                      <span className="text-ink">
                        {row.liqDistancePct.toFixed(1)}%
                      </span>
                    )}
                  </td>
                  <td className="py-3 pl-1.5 sm:pl-3 text-right whitespace-nowrap">
                    {row.isLowestFunding ? (
                      <span className="inline-flex px-2 sm:px-2.5 py-0.5 rounded-full bg-accent-soft text-accent text-[11px] font-semibold leading-4">
                        {copy.tagLowest}
                      </span>
                    ) : row.exceedsMaxLeverage ? (
                      <span className="inline-flex px-1.5 sm:px-2 py-0.5 rounded-full bg-canvas text-secondary text-[11px] font-medium leading-4">
                        {copy.tagExceedsMax(row.maxLeverage!)}
                      </span>
                    ) : row.venue === 'Variational' && variationalTrap ? (
                      <span className="inline-flex px-1.5 sm:px-2 py-0.5 rounded-full bg-canvas text-ink text-[11px] font-semibold leading-4">
                        {copy.tagTrapActive}
                      </span>
                    ) : (
                      <span className="text-[11px] sm:text-[12px] font-medium text-secondary">
                        {copy.tagMax(row.maxLeverage!)}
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
        <div className="flex flex-col gap-1 pt-1 border-t border-divider text-[12px] leading-[18px] text-secondary">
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
