import { forwardRef } from 'react';
import type { CardAspect, Lang } from '../data/markets';
import type { DeskCalculation } from '../lib/calculator';
import { type CopyDict, getNegativeFundingLabel } from '../lib/i18n';
import { formatKst } from '../lib/kst';
import {
  formatVenueSourceLine,
  summarizeVenueSources,
} from '../lib/liveVenues';
import {
  type ChanceLevel,
  chanceLevel,
  chanceNote,
  type OddsView,
  printedChance,
  usedVolatility,
  VOLATILITY_CHOICES,
} from '../lib/odds';

interface ShareCardProps {
  result: DeskCalculation;
  odds: OddsView | null;
  aspect: CardAspect;
  lang: Lang;
  copy: CopyDict;
}

const LEVEL_COLOR: Record<ChanceLevel, string> = {
  under10: '#D1D5DB',
  from10: '#F5A623',
  over30: '#F25C66',
};
const NEUTRAL = '#9CA3AF';
const WARNING = '#F5A623';

const wholePct = (share: number) => `${Math.round(share * 100)}%`;

export const ShareCard = forwardRef<HTMLDivElement, ShareCardProps>(
  function ShareCard({ result, odds, aspect, lang, copy }, ref) {
    const isLandscape = aspect === '16:9';
    const width = isLandscape ? 1200 : 1080;
    const height = isLandscape ? 675 : 1350;

    const sc = copy.shareCard;
    const chances = ([1, 7] as const).map((days) => {
      const label = days === 1 ? copy.within24hLabel : copy.within7dLabel;
      if (!odds) return { label, text: '-', isRange: false, color: NEUTRAL, note: null };
      const printed = printedChance(
        result.asset,
        days === 1 ? odds.within24hPct : odds.within7dPct,
      );
      const note = chanceNote(result.asset, odds, days);
      return {
        label,
        text: copy.chance(printed),
        isRange: printed.from !== printed.to,
        color: LEVEL_COLOR[chanceLevel(printed)],
        note: {
          text: copy.chanceNote(note, days),
          color: note.kind === 'rate' || note.kind === 'few' ? NEUTRAL : WARNING,
        },
      };
    });
    const mm = `${(result.refMm * 100).toFixed(1)}%`;
    const smallPrint = {
      fontSize: isLandscape ? '16px' : '20px',
      fontWeight: 500,
      lineHeight: 1.3,
      wordBreak: 'keep-all',
      textWrap: 'balance',
    } as const;

    const formattedNotional = `$${Math.round(
      result.stopSizing.notionalUsd,
    ).toLocaleString('en-US')}`;
    const formattedPlanned = `$${Math.round(
      result.capitalUsd * result.leverage,
    ).toLocaleString('en-US')}`;
    const formattedLoss = `$${Math.round(
      result.stopSizing.riskBudgetUsd,
    ).toLocaleString('en-US')}`;
    const formattedStop = `${result.stopSizing.stopDistancePct.toFixed(1)}%`;

    const hasCapital = result.capitalUsd > 0;
    // Long amounts shrink to the 200px (landscape) or 440px that half of the box leaves them.
    const amountFont = Math.min(
      isLandscape ? 38 : 54,
      (isLandscape ? 200 : 440) / (0.6 * formattedNotional.length),
    );

    const verdictHeadline = odds
      ? copy.verdictLine(
          result.leverage,
          result.asset,
          result.direction,
          chances[1].text,
        )
      : copy.mcLoading;

    const sourceLine = formatVenueSourceLine(
      summarizeVenueSources(result.venues),
      lang,
    );

    return (
      <div
        ref={ref}
        data-testid="share-card-root"
        style={{
          width: `${width}px`,
          height: `${height}px`,
          backgroundColor: '#0F1115',
          color: '#F9FAFB',
          fontFamily:
            "'Pretendard', -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
          fontVariantNumeric: 'tabular-nums',
          boxSizing: 'border-box',
          padding: isLandscape ? '32px 42px 26px 42px' : '38px 52px 30px 52px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
        }}
      >
        {/* Verdict, whether it was tested, and the margin behind it */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div
            data-testid="share-card-headline"
            style={{
              fontSize: isLandscape ? '30px' : '32px',
              fontWeight: 700,
              letterSpacing: '-0.025em',
              color: '#FFFFFF',
              lineHeight: 1.2,
              wordBreak: 'keep-all',
            }}
          >
            {verdictHeadline}
          </div>
          {odds && (
            <div
              data-testid="share-card-basis"
              style={{
                ...smallPrint,
                color: odds.basis === 'tested' ? NEUTRAL : WARNING,
              }}
            >
              {sc.basis[odds.basis]}
              {chances.some((chance) => chance.isRange) && (
                <span style={{ color: NEUTRAL }}> · {sc.rangeNote}</span>
              )}
            </div>
          )}
          <div
            data-testid="share-card-margin"
            style={{ ...smallPrint, color: NEUTRAL }}
          >
            {sc.marginLine(mm, result.variationalTrap)}
          </div>
        </div>

        {/* Center Body */}
        <div
          style={{
            display: 'flex',
            flexDirection: isLandscape ? 'row' : 'column',
            gap: isLandscape ? '24px' : '18px',
            flex: 1,
            marginTop: isLandscape ? '16px' : '18px',
            marginBottom: isLandscape ? '14px' : '18px',
          }}
        >
          {/* Left Column: Chances + Position Size Box */}
          <div
            style={{
              width: isLandscape ? '480px' : '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: isLandscape ? '14px' : '18px',
            }}
          >
            {/* 24-hour and 7-day chances */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: isLandscape ? '16px' : '20px',
              }}
            >
              {chances.map((chance) => (
                <div
                  key={chance.label}
                  style={{
                    backgroundColor: '#161A22',
                    border: '1px solid #252A35',
                    borderRadius: '20px',
                    padding: isLandscape ? '16px 20px' : '18px 28px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <span
                    style={{
                      fontSize: isLandscape ? '18px' : '24px',
                      fontWeight: 600,
                      color: '#9CA3AF',
                      lineHeight: 1.2,
                    }}
                  >
                    {chance.label}
                  </span>
                  <div
                    style={{
                      fontSize: `${(isLandscape ? 60 : 76) * (chance.isRange ? 0.62 : 1)}px`,
                      height: isLandscape ? '66px' : '78px',
                      display: 'flex',
                      alignItems: 'flex-end',
                      whiteSpace: 'nowrap',
                      fontWeight: 700,
                      lineHeight: 1.0,
                      letterSpacing: '-0.03em',
                      color: chance.color,
                    }}
                  >
                    {chance.text}
                  </div>
                  {chance.note && (
                    <div
                      style={{
                        ...smallPrint,
                        fontSize: isLandscape ? '15px' : '19px',
                        color: chance.note.color,
                      }}
                    >
                      {chance.note.text}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Position size box, with the volatility behind the chances */}
            <div
              style={{
                backgroundColor: '#161A22',
                border: '1px solid #252A35',
                borderRadius: '20px',
                padding: isLandscape ? '14px 20px' : '18px 28px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: isLandscape ? '8px' : '14px',
                flex: 1,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span
                  style={{
                    fontSize: isLandscape ? '15px' : '21px',
                    fontWeight: 600,
                    color: '#9CA3AF',
                    lineHeight: 1.2,
                  }}
                >
                  {sc.sizingLabel}
                </span>
                <span
                  style={{
                    fontSize: isLandscape ? '18px' : '25px',
                    fontWeight: 600,
                    color: '#E5E7EB',
                    lineHeight: 1.25,
                    wordBreak: 'keep-all',
                  }}
                >
                  {hasCapital
                    ? copy.sizingVerdictLine(
                        formattedStop,
                        formattedNotional,
                        formattedLoss,
                        formattedPlanned,
                        result.leverage,
                      )
                    : copy.capitalZeroHint}
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '16px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: isLandscape ? '16px' : '22px',
                      fontWeight: 600,
                      color: '#9CA3AF',
                      lineHeight: 1.2,
                    }}
                  >
                    {sc.stopSize}
                  </span>
                  <span
                    style={{
                      fontSize: `${amountFont}px`,
                      height: isLandscape ? '44px' : '62px',
                      display: 'flex',
                      alignItems: 'flex-end',
                      fontWeight: 700,
                      letterSpacing: '-0.02em',
                      color: '#FFFFFF',
                      lineHeight: 1.05,
                    }}
                  >
                    {hasCapital ? formattedNotional : '-'}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: isLandscape ? '16px' : '22px',
                      fontWeight: 600,
                      color: '#9CA3AF',
                      lineHeight: 1.2,
                    }}
                  >
                    {sc.stopDistance}
                  </span>
                  <span
                    style={{
                      fontSize: isLandscape ? '38px' : '54px',
                      height: isLandscape ? '44px' : '62px',
                      display: 'flex',
                      alignItems: 'flex-end',
                      fontWeight: 700,
                      letterSpacing: '-0.02em',
                      color: '#FFFFFF',
                      lineHeight: 1.05,
                    }}
                  >
                    {formattedStop}
                  </span>
                </div>
              </div>

              {odds && (
                <div
                  data-testid="share-card-volatility"
                  style={{
                    borderTop: '1px solid #252A35',
                    paddingTop: isLandscape ? '8px' : '14px',
                    fontSize: isLandscape ? '15px' : '20px',
                    fontWeight: 500,
                    color:
                      odds.volatility.isOld || odds.choice !== 'measured'
                        ? WARNING
                        : NEUTRAL,
                    lineHeight: 1.25,
                  }}
                >
                  {odds.choice === 'measured'
                    ? sc.volatilityLine(
                        wholePct(odds.volatility.annualVol),
                        formatKst(odds.volatility.asOfMs),
                        odds.volatility.isOld,
                      )
                    : copy.whatIfLine(
                        wholePct(usedVolatility(odds)),
                        VOLATILITY_CHOICES[odds.choice],
                        wholePct(odds.volatility.annualVol),
                        formatKst(odds.volatility.asOfMs),
                      )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Compact 4-Venue Comparison Table (3 columns) */}
          <div
            style={{
              flex: 1,
              backgroundColor: '#161A22',
              border: '1px solid #252A35',
              borderRadius: '20px',
              padding: isLandscape ? '22px 26px' : '18px 28px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {/* Table Header */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1.1fr 1.55fr 0.85fr',
                alignItems: 'center',
                paddingBottom: '14px',
                borderBottom: '1px solid #252A35',
                fontSize: isLandscape ? '19px' : '22px',
                fontWeight: 600,
                color: '#9CA3AF',
              }}
            >
              <span>{sc.colVenue}</span>
              <span style={{ textAlign: 'right' }}>{sc.colFunding}</span>
              <span style={{ textAlign: 'right' }}>{sc.colLiqDist}</span>
            </div>

            {/* 4 Venue Rows */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                flex: 1,
                justifyContent: 'space-between',
                marginTop: '4px',
              }}
            >
              {result.venues.map((row, idx) => {
                const aprLabel = row.fundingRangeLabel
                  ? row.fundingRangeLabel
                  : row.fundingAprPct !== null
                    ? `${row.fundingAprPct.toFixed(2)}%`
                    : sc.notListed;

                const isOldReading = row.listed && row.freshness === 'snapshot';
                const rateTagLabel =
                  row.fundingTag === 'highest'
                    ? sc.highestTag
                    : row.fundingTag === 'lowest'
                      ? sc.lowestTag
                      : null;

                const negativeFundingLabel = row.listed && !isOldReading
                  ? getNegativeFundingLabel(
                      row.fundingAprPct,
                      result.direction,
                      lang,
                    )
                  : null;

                return (
                  <div
                    key={row.venue}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1.1fr 1.55fr 0.85fr',
                      alignItems: 'center',
                      flex: 1,
                      padding: '10px 0',
                      borderBottom:
                        idx < result.venues.length - 1
                          ? '1px solid #202530'
                          : 'none',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <span
                        style={{
                          fontSize: isLandscape ? '22px' : '26px',
                          fontWeight: 600,
                          color: row.listed ? '#FFFFFF' : '#6B7684',
                          lineHeight: 1.2,
                        }}
                      >
                        {row.venue}
                      </span>
                      {row.listed && row.maxLeverage !== null && (
                        <span
                          style={{
                            fontSize: isLandscape ? '15px' : '18px',
                            fontWeight: 500,
                            color: '#8B95A1',
                            lineHeight: 1.15,
                          }}
                        >
                          {copy.tagMax(row.maxLeverage)}
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-end',
                        justifyContent: 'center',
                        gap: '4px',
                      }}
                    >
                      {!row.listed ? (
                        <span
                          style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            fontSize: isLandscape ? '20px' : '23px',
                            fontWeight: 500,
                            color: '#6B7684',
                          }}
                        >
                          {sc.notListed}
                        </span>
                      ) : row.fundingTag ? (
                        <>
                          <span
                            style={{
                              fontFamily: "'JetBrains Mono', monospace",
                              fontSize: isLandscape ? '21px' : '25px',
                              fontWeight: 600,
                              backgroundColor: '#262B36',
                              border: '1px solid #3C4454',
                              color: '#FFFFFF',
                              padding: '4px 12px',
                              borderRadius: '10px',
                              lineHeight: 1.15,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {aprLabel}
                          </span>
                          {(rateTagLabel || negativeFundingLabel) && (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontSize: isLandscape ? '14px' : '17px',
                                fontWeight: 600,
                                lineHeight: 1.15,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {rateTagLabel && (
                                <span style={{ color: NEUTRAL }}>
                                  {rateTagLabel}
                                </span>
                              )}
                              {rateTagLabel && negativeFundingLabel && (
                                <span style={{ color: '#4B5563' }}>·</span>
                              )}
                              {negativeFundingLabel && (
                                <span
                                  style={{
                                    color:
                                      result.direction === 'LONG'
                                        ? NEUTRAL
                                        : '#F5A623',
                                  }}
                                >
                                  {negativeFundingLabel}
                                </span>
                              )}
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          <span
                            style={{
                              fontFamily: "'JetBrains Mono', monospace",
                              fontSize: isLandscape ? '21px' : '25px',
                              fontWeight: 500,
                              color: isOldReading ? '#8B95A1' : '#D1D5DB',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {aprLabel}
                          </span>
                          {isOldReading && (
                            <span
                              style={{
                                fontSize: isLandscape ? '14px' : '17px',
                                fontWeight: 600,
                                color: '#8B95A1',
                                lineHeight: 1.15,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {copy.oldReadingAsOf}
                            </span>
                          )}
                          {negativeFundingLabel && (
                            <span
                              style={{
                                fontSize: isLandscape ? '14px' : '17px',
                                fontWeight: 600,
                                color:
                                  result.direction === 'LONG'
                                    ? NEUTRAL
                                    : '#F5A623',
                                lineHeight: 1.15,
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {negativeFundingLabel}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    <div
                      style={{
                        textAlign: 'right',
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: isLandscape ? '21px' : '25px',
                        fontWeight: 600,
                        color:
                          !row.listed || row.exceedsMaxLeverage
                            ? '#6B7684'
                            : '#F9FAFB',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {!row.listed
                        ? '-'
                        : row.exceedsMaxLeverage || row.liqDistancePct === null
                          ? `${sc.maxPrefix} ${row.maxLeverage}x`
                          : `${row.liqDistancePct.toFixed(1)}%`}
                    </div>
                  </div>
                );
              })}
            </div>
            <div
              style={{
                borderTop: '1px solid #252A35',
                paddingTop: '10px',
                fontSize: isLandscape ? '14px' : '18px',
                fontWeight: 500,
                color: '#9CA3AF',
                lineHeight: 1.3,
              }}
            >
              {copy.venueBasisNote}
            </div>
          </div>
        </div>

        {/* Bottom Trust & Source Bar (Fable Desk compact here, honest snapshot copy) */}
        <div
          style={{
            borderTop: '1px solid #252A35',
            paddingTop: isLandscape ? '14px' : '18px',
            display: 'flex',
            flexDirection: isLandscape ? 'row' : 'column',
            alignItems: isLandscape ? 'center' : 'flex-start',
            justifyContent: 'space-between',
            gap: isLandscape ? '16px' : '8px',
            fontSize: isLandscape ? '15px' : '19px',
            fontWeight: 500,
            color: '#9CA3AF',
            letterSpacing: '-0.015em',
            lineHeight: 1.25,
          }}
        >
          <span style={{ color: '#E5E7EB', fontWeight: 600, whiteSpace: 'nowrap' }}>
            Fable Desk · github.com/crypto-mma/fable-desk
          </span>
          <span
            data-testid="share-card-footer-source"
            style={{ whiteSpace: isLandscape ? 'nowrap' : 'normal' }}
          >
            {sc.footerRightWithSource(sourceLine)}
          </span>
        </div>
      </div>
    );
  },
);
