import { forwardRef } from 'react';
import type { CardAspect, Lang } from '../data/markets';
import type { DeskCalculation, RiskTier } from '../lib/calculator';
import { type CopyDict, getNegativeFundingLabel } from '../lib/i18n';
import {
  formatVenueSourceLine,
  summarizeVenueSources,
} from '../lib/liveVenues';
import type { WasmMonteCarloResult } from '../lib/wasmRisk';

interface ShareCardProps {
  result: DeskCalculation;
  mc: WasmMonteCarloResult | null;
  aspect: CardAspect;
  lang: Lang;
  copy: CopyDict;
}

function darkTierStyle(tier: RiskTier): { color: string; bg: string } {
  if (tier === 'low') {
    return { color: '#2EC28D', bg: 'rgba(46, 194, 141, 0.14)' };
  }
  if (tier === 'caution') {
    return { color: '#F5A623', bg: 'rgba(245, 166, 35, 0.15)' };
  }
  return { color: '#F25C66', bg: 'rgba(242, 92, 102, 0.16)' };
}

export const ShareCard = forwardRef<HTMLDivElement, ShareCardProps>(
  function ShareCard({ result, mc, aspect, lang, copy }, ref) {
    const isLandscape = aspect === '16:9';
    const width = isLandscape ? 1200 : 1080;
    const height = isLandscape ? 675 : 1350;

    const sc = copy.shareCard;
    const tier5Style = darkTierStyle(result.tier5d);
    const tier20Style = darkTierStyle(result.tier20d);
    const label5d = copy.tierLabels[result.tier5d];
    const label20d = copy.tierLabels[result.tier20d];

    const formattedNotional = `$${Math.round(
      result.safeSizing.safeNotionalUsd,
    ).toLocaleString('en-US')}`;
    const formattedPlanned = `$${Math.round(
      result.capitalUsd * result.leverage,
    ).toLocaleString('en-US')}`;
    const formattedStop = `${result.safeSizing.stopDistancePct.toFixed(1)}%`;

    const verdictHeadline = copy.shareVerdictLine(
      result.leverage,
      result.asset,
      result.direction,
      result.risk20d,
    );

    const hasSubNotice =
      result.asset === 'SOXL' || result.direction === 'SHORT';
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

            {hasSubNotice && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '12px',
                  fontSize: isLandscape ? '16px' : '20px',
                  fontWeight: 500,
                  color: '#9CA3AF',
                  lineHeight: 1.3,
                }}
              >
                {result.asset === 'SOXL' && <span>{sc.soxlProxyNotice}</span>}
                {result.asset === 'SOXL' && result.direction === 'SHORT' && (
                  <span style={{ color: '#4B5563' }}>·</span>
                )}
                {result.direction === 'SHORT' && (
                  <span style={{ color: '#F5A623' }}>{sc.shortBasisNotice}</span>
                )}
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
          {/* Left Column: Hero Risks + Balanced Model Sizing Box */}
          <div
            style={{
              width: isLandscape ? '480px' : '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: isLandscape ? '18px' : '24px',
            }}
          >
            {/* 5d & 20d Hero Risk Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: isLandscape ? '16px' : '20px',
              }}
            >
              <div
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
                  {sc.risk5d}
                </span>
                <div
                  style={{
                    fontSize: isLandscape ? '64px' : '84px',
                    fontWeight: 700,
                    lineHeight: 1.0,
                    letterSpacing: '-0.03em',
                    color: tier5Style.color,
                  }}
                >
                  {result.risk5d}%
                </div>
                <div>
                  <span
                    style={{
                      display: 'inline-block',
                      backgroundColor: tier5Style.bg,
                      color: tier5Style.color,
                      fontSize: isLandscape ? '18px' : '22px',
                      fontWeight: 600,
                      padding: '4px 13px',
                      borderRadius: '9999px',
                      lineHeight: 1.15,
                    }}
                  >
                    {label5d}
                  </span>
                </div>
              </div>

              <div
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
                  {sc.risk20d}
                </span>
                <div
                  style={{
                    fontSize: isLandscape ? '64px' : '84px',
                    fontWeight: 700,
                    lineHeight: 1.0,
                    letterSpacing: '-0.03em',
                    color: tier20Style.color,
                  }}
                >
                  {result.risk20d}%
                </div>
                <div>
                  <span
                    style={{
                      display: 'inline-block',
                      backgroundColor: tier20Style.bg,
                      color: tier20Style.color,
                      fontSize: isLandscape ? '18px' : '22px',
                      fontWeight: 600,
                      padding: '4px 13px',
                      borderRadius: '9999px',
                      lineHeight: 1.15,
                    }}
                  >
                    {label20d}
                  </span>
                </div>
              </div>
            </div>

            {/* Balanced Model Sizing Box (comparison verdict + 2 big numbers + 150d liq + 1-line Rust WASM) */}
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
                  {sc.modelSizingLabel}
                </span>
                <span
                  style={{
                    fontSize: isLandscape ? '20px' : '25px',
                    fontWeight: 600,
                    color: '#E5E7EB',
                    lineHeight: 1.25,
                  }}
                >
                  {sc.sizingVerdict(
                    formattedNotional,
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
                    {sc.safeNotional}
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

              <div
                style={{
                  borderTop: '1px solid #252A35',
                  paddingTop: isLandscape ? '10px' : '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: isLandscape ? '4px' : '6px',
                  lineHeight: 1.25,
                }}
              >
                <div
                  style={{
                    fontSize: isLandscape ? '16px' : '20px',
                    fontWeight: 500,
                    color: '#9CA3AF',
                  }}
                >
                  {sc.backtestPrefix}: {result.backtest5xLiqDate}
                </div>
                <div
                  data-testid="share-card-stress-line"
                  style={{
                    fontSize: isLandscape ? '16px' : '20px',
                    fontWeight: 500,
                    color: '#9CA3AF',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {sc.stressTest60dLine(
                    mc ? `${Math.round(mc.liqProb60d)}%` : '-',
                  )}
                </div>
              </div>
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
                const bestTagLabel =
                  row.fundingTag === 'best_short'
                    ? sc.bestShortTag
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
                      ) : row.isBestFunding ? (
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
                          {(bestTagLabel || negativeFundingLabel) && (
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
                              {bestTagLabel && (
                                <span style={{ color: '#8FA2FF' }}>
                                  {bestTagLabel}
                                </span>
                              )}
                              {bestTagLabel && negativeFundingLabel && (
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
