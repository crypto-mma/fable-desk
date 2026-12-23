import { forwardRef } from 'react';
import type { CardAspect, Lang } from '../data/markets';
import {
  type DeskCalculation,
  getRiskTier,
  type RiskTier,
} from '../lib/calculator';
import { type CopyDict, getNegativeFundingLabel } from '../lib/i18n';
import { formatKst } from '../lib/kst';
import {
  formatVenueSourceLine,
  summarizeVenueSources,
} from '../lib/liveVenues';
import type { OddsView } from '../lib/odds';

interface ShareCardProps {
  result: DeskCalculation;
  odds: OddsView | null;
  aspect: CardAspect;
  lang: Lang;
  copy: CopyDict;
}

function darkTierStyle(tier: RiskTier): { color: string; bg: string } {
  if (tier === 'low') {
    return { color: '#2EC28D', bg: 'rgba(46, 194, 141, 0.14)' };
  }
  if (tier === 'medium') {
    return { color: '#F5A623', bg: 'rgba(245, 166, 35, 0.15)' };
  }
  return { color: '#F25C66', bg: 'rgba(242, 92, 102, 0.16)' };
}

export const ShareCard = forwardRef<HTMLDivElement, ShareCardProps>(
  function ShareCard({ result, odds, aspect, lang, copy }, ref) {
    const isLandscape = aspect === '16:9';
    const width = isLandscape ? 1200 : 1080;
    const height = isLandscape ? 675 : 1350;

    const sc = copy.shareCard;
    const chances = [
      { label: copy.within24hLabel, pct: odds?.within24hPct ?? 0 },
      { label: copy.within7dLabel, pct: odds?.within7dPct ?? 0 },
    ].map(({ label, pct }) => {
      const tier = getRiskTier(Math.round(pct));
      const text = copy.chance(pct);
      return {
        label,
        text,
        isExact: /^\d+%$/.test(text),
        tierLabel: copy.tierLabels[tier],
        style: darkTierStyle(tier),
      };
    });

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

    const verdictHeadline = copy.shareVerdictLine(
      result.leverage,
      result.asset,
      result.direction,
      chances[1].text,
    );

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
          padding: isLandscape ? '32px 42px 26px 42px' : '52px 52px 44px 52px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
        }}
      >
        {/* Top Row: Prominent Verdict Headline (left) + Compact Metadata Chips (right) */}
        <div
          style={{
            display: 'flex',
            flexDirection: isLandscape ? 'row' : 'column',
            alignItems: isLandscape ? 'flex-start' : 'flex-start',
            justifyContent: 'space-between',
            gap: isLandscape ? '20px' : '18px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              minWidth: 0,
              flex: 1,
            }}
          >
            <div
              style={{
                fontSize: isLandscape ? '28px' : '36px',
                fontWeight: 700,
                letterSpacing: '-0.025em',
                color: '#FFFFFF',
                lineHeight: 1.2,
              }}
            >
              {verdictHeadline}
            </div>

            {odds && (
              <div
                data-testid="share-card-basis"
                style={{
                  fontSize: isLandscape ? '16px' : '20px',
                  fontWeight: 500,
                  color: odds.basis === 'tested' ? '#9CA3AF' : '#F5A623',
                  lineHeight: 1.3,
                }}
              >
                {sc.basis[odds.basis]}
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              flexShrink: 0,
            }}
          >
            <span
              style={{
                backgroundColor: '#3A4BE0',
                color: '#FFFFFF',
                fontSize: isLandscape ? '18px' : '22px',
                fontWeight: 700,
                padding: isLandscape ? '7px 16px' : '8px 20px',
                borderRadius: '9999px',
                lineHeight: 1.1,
              }}
            >
              {result.asset}
            </span>
            <span
              style={{
                backgroundColor: '#1B202A',
                border: '1px solid #2C3340',
                color: '#E5E7EB',
                fontSize: isLandscape ? '18px' : '22px',
                fontWeight: 600,
                padding: isLandscape ? '7px 15px' : '8px 18px',
                borderRadius: '9999px',
                lineHeight: 1.1,
              }}
            >
              {result.direction}
            </span>
            <span
              style={{
                backgroundColor: '#1B202A',
                border: '1px solid #2C3340',
                color: '#FFFFFF',
                fontSize: isLandscape ? '18px' : '22px',
                fontWeight: 700,
                padding: isLandscape ? '7px 15px' : '8px 18px',
                borderRadius: '9999px',
                lineHeight: 1.1,
              }}
            >
              {result.leverage}x
            </span>
            {result.variationalTrap && (
              <span
                style={{
                  backgroundColor: '#262B36',
                  border: '1px solid #3C4454',
                  color: '#F5A623',
                  fontSize: isLandscape ? '18px' : '22px',
                  fontWeight: 600,
                  padding: isLandscape ? '7px 14px' : '8px 16px',
                  borderRadius: '9999px',
                  lineHeight: 1.1,
                }}
              >
                {sc.trapChip}
              </span>
            )}
          </div>
        </div>

        {/* Center Body */}
        <div
          style={{
            display: 'flex',
            flexDirection: isLandscape ? 'row' : 'column',
            gap: isLandscape ? '24px' : '28px',
            flex: 1,
            marginTop: isLandscape ? '20px' : '32px',
            marginBottom: isLandscape ? '18px' : '32px',
          }}
        >
          {/* Left Column: Chances + Position Size Box */}
          <div
            style={{
              width: isLandscape ? '480px' : '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: isLandscape ? '18px' : '24px',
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
                    padding: isLandscape ? '20px 22px' : '30px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <span
                    style={{
                      fontSize: isLandscape ? '20px' : '24px',
                      fontWeight: 600,
                      color: '#9CA3AF',
                      lineHeight: 1.2,
                    }}
                  >
                    {chance.label}
                  </span>
                  <div
                    style={{
                      fontSize: `${(isLandscape ? 64 : 84) * (chance.isExact ? 1 : 0.62)}px`,
                      height: isLandscape ? '64px' : '84px',
                      display: 'flex',
                      alignItems: 'flex-end',
                      whiteSpace: 'nowrap',
                      fontWeight: 700,
                      lineHeight: 1.0,
                      letterSpacing: '-0.03em',
                      color: chance.style.color,
                    }}
                  >
                    {chance.text}
                  </div>
                  <div>
                    <span
                      style={{
                        display: 'inline-block',
                        backgroundColor: chance.style.bg,
                        color: chance.style.color,
                        fontSize: isLandscape ? '18px' : '22px',
                        fontWeight: 600,
                        padding: '4px 13px',
                        borderRadius: '9999px',
                        lineHeight: 1.15,
                      }}
                    >
                      {chance.tierLabel}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Position size box, with the volatility behind the chances */}
            <div
              style={{
                backgroundColor: '#161A22',
                border: '1px solid #252A35',
                borderRadius: '20px',
                padding: isLandscape ? '18px 24px' : '28px 32px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: isLandscape ? '10px' : '18px',
                flex: 1,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span
                  style={{
                    fontSize: isLandscape ? '17px' : '21px',
                    fontWeight: 600,
                    color: '#9CA3AF',
                    lineHeight: 1.2,
                  }}
                >
                  {sc.sizingLabel}
                </span>
                <span
                  style={{
                    fontSize: isLandscape ? '20px' : '25px',
                    fontWeight: 600,
                    color: '#E5E7EB',
                    lineHeight: 1.25,
                  }}
                >
                  {copy.sizingVerdictLine(
                    formattedStop,
                    formattedNotional,
                    formattedLoss,
                    formattedPlanned,
                    result.leverage,
                  )}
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
                      fontSize: isLandscape ? '18px' : '22px',
                      fontWeight: 600,
                      color: '#9CA3AF',
                      lineHeight: 1.2,
                    }}
                  >
                    {sc.stopSize}
                  </span>
                  <span
                    style={{
                      fontSize: isLandscape ? '42px' : '54px',
                      fontWeight: 700,
                      letterSpacing: '-0.02em',
                      color: '#FFFFFF',
                      lineHeight: 1.05,
                    }}
                  >
                    {formattedNotional}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: isLandscape ? '18px' : '22px',
                      fontWeight: 600,
                      color: '#9CA3AF',
                      lineHeight: 1.2,
                    }}
                  >
                    {sc.stopDistance}
                  </span>
                  <span
                    style={{
                      fontSize: isLandscape ? '42px' : '54px',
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
                    paddingTop: isLandscape ? '10px' : '14px',
                    fontSize: isLandscape ? '16px' : '20px',
                    fontWeight: 500,
                    color: odds.volatility.isOld ? '#F5A623' : '#9CA3AF',
                    lineHeight: 1.25,
                  }}
                >
                  {sc.volatilityLine(
                    `${Math.round(odds.volatility.annualVol * 100)}%`,
                    formatKst(odds.volatility.asOfMs),
                    odds.volatility.isOld,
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
              padding: isLandscape ? '22px 26px' : '32px 34px',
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
                      padding: isLandscape ? '10px 0' : '16px 0',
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
                              backgroundColor: '#3A4BE0',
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
                                <span style={{ color: '#8FA2FF' }}>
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
                                        ? '#2EC28D'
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
                                    ? '#2EC28D'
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
