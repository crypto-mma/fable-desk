import { forwardRef } from 'react';
import {
  type CardAspect,
  SNAPSHOT_TIMESTAMP_KST,
} from '../data/markets';
import type { DeskCalculation, RiskTier } from '../lib/calculator';
import type { CopyDict } from '../lib/i18n';

interface ShareCardProps {
  result: DeskCalculation;
  aspect: CardAspect;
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
  function ShareCard({ result, aspect, copy }, ref) {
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
    const formattedStop = `${result.safeSizing.stopDistancePct.toFixed(1)}%`;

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
          padding: isLandscape ? '34px 44px 30px 44px' : '56px 56px 48px 56px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
        }}
      >
        {/* Top Row: Brand + Chips */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '20px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span
              style={{
                fontSize: '28px',
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: '#FFFFFF',
                lineHeight: 1.2,
              }}
            >
              Fable Desk
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span
              style={{
                backgroundColor: '#3A4BE0',
                color: '#FFFFFF',
                fontSize: '22px',
                fontWeight: 700,
                padding: '8px 20px',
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
                fontSize: '22px',
                fontWeight: 600,
                padding: '8px 18px',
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
                fontSize: '22px',
                fontWeight: 700,
                padding: '8px 18px',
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
                  color: '#E5E7EB',
                  fontSize: '22px',
                  fontWeight: 600,
                  padding: '8px 16px',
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
            gap: isLandscape ? '28px' : '32px',
            flex: 1,
            marginTop: isLandscape ? '24px' : '40px',
            marginBottom: isLandscape ? '22px' : '40px',
          }}
        >
          {/* Left Column: Hero Risks + Safe Sizing */}
          <div
            style={{
              width: isLandscape ? '472px' : '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '20px',
            }}
          >
            {/* 5d & 20d Hero Risk Cards */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '18px',
              }}
            >
              <div
                style={{
                  backgroundColor: '#161A22',
                  border: '1px solid #252A35',
                  borderRadius: '20px',
                  padding: isLandscape ? '22px 22px 20px 22px' : '32px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                }}
              >
                <span
                  style={{
                    fontSize: '22px',
                    fontWeight: 600,
                    color: '#9CA3AF',
                    lineHeight: 1.2,
                  }}
                >
                  {sc.risk5d}
                </span>
                <div
                  style={{
                    fontSize: isLandscape ? '66px' : '82px',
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
                      fontSize: '22px',
                      fontWeight: 600,
                      padding: '5px 14px',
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
                  padding: isLandscape ? '22px 22px 20px 22px' : '32px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                }}
              >
                <span
                  style={{
                    fontSize: '22px',
                    fontWeight: 600,
                    color: '#9CA3AF',
                    lineHeight: 1.2,
                  }}
                >
                  {sc.risk20d}
                </span>
                <div
                  style={{
                    fontSize: isLandscape ? '66px' : '82px',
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
                      fontSize: '22px',
                      fontWeight: 600,
                      padding: '5px 14px',
                      borderRadius: '9999px',
                      lineHeight: 1.15,
                    }}
                  >
                    {label20d}
                  </span>
                </div>
              </div>
            </div>

            {/* Safe Notional & Stop Distance Box */}
            <div
              style={{
                backgroundColor: '#161A22',
                border: '1px solid #252A35',
                borderRadius: '20px',
                padding: isLandscape ? '22px 24px' : '32px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '16px',
                flex: 1,
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '16px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span
                    style={{
                      fontSize: '22px',
                      fontWeight: 600,
                      color: '#9CA3AF',
                      lineHeight: 1.2,
                    }}
                  >
                    {sc.safeNotional}
                  </span>
                  <span
                    style={{
                      fontSize: isLandscape ? '42px' : '52px',
                      fontWeight: 700,
                      letterSpacing: '-0.02em',
                      color: '#FFFFFF',
                      lineHeight: 1.1,
                    }}
                  >
                    {formattedNotional}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span
                    style={{
                      fontSize: '22px',
                      fontWeight: 600,
                      color: '#9CA3AF',
                      lineHeight: 1.2,
                    }}
                  >
                    {sc.stopDistance}
                  </span>
                  <span
                    style={{
                      fontSize: isLandscape ? '42px' : '52px',
                      fontWeight: 700,
                      letterSpacing: '-0.02em',
                      color: '#FFFFFF',
                      lineHeight: 1.1,
                    }}
                  >
                    {formattedStop}
                  </span>
                </div>
              </div>

              <div
                style={{
                  borderTop: '1px solid #252A35',
                  paddingTop: '12px',
                  fontSize: '22px',
                  fontWeight: 500,
                  color: '#9CA3AF',
                  lineHeight: 1.2,
                }}
              >
                {sc.backtestPrefix}: {result.backtest5xLiqDate}
              </div>
            </div>
          </div>

          {/* Right Column: Compact 4-Venue Comparison Table */}
          <div
            style={{
              flex: 1,
              backgroundColor: '#161A22',
              border: '1px solid #252A35',
              borderRadius: '20px',
              padding: isLandscape ? '24px 28px' : '36px 36px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            {/* Table Header */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1.25fr 1.35fr 0.9fr',
                alignItems: 'center',
                paddingBottom: '16px',
                borderBottom: '1px solid #252A35',
                fontSize: '22px',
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
                marginTop: '6px',
              }}
            >
              {result.venues.map((row, idx) => (
                <div
                  key={row.venue}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.25fr 1.35fr 0.9fr',
                    alignItems: 'center',
                    flex: 1,
                    borderBottom:
                      idx < result.venues.length - 1
                        ? '1px solid #202530'
                        : 'none',
                  }}
                >
                  <span
                    style={{
                      fontSize: '24px',
                      fontWeight: 600,
                      color: row.listed ? '#FFFFFF' : '#6B7684',
                    }}
                  >
                    {row.venue}
                  </span>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    {!row.listed ? (
                      <span
                        style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: '22px',
                          fontWeight: 500,
                          color: '#6B7684',
                        }}
                      >
                        {sc.notListed}
                      </span>
                    ) : row.isLowestFunding ? (
                      <span
                        style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: '22px',
                          fontWeight: 600,
                          backgroundColor: '#3A4BE0',
                          color: '#FFFFFF',
                          padding: '5px 12px',
                          borderRadius: '10px',
                          lineHeight: 1.15,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {row.fundingAprPct!.toFixed(2)}%
                      </span>
                    ) : (
                      <span
                        style={{
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: '22px',
                          fontWeight: 500,
                          color: '#D1D5DB',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {row.fundingAprPct!.toFixed(2)}%
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      textAlign: 'right',
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: '22px',
                      fontWeight: 500,
                      color: !row.listed || row.exceedsMaxLeverage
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
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Trust & Source Bar */}
        <div
          style={{
            borderTop: '1px solid #252A35',
            paddingTop: '16px',
            display: 'flex',
            flexDirection: isLandscape ? 'row' : 'column',
            alignItems: isLandscape ? 'center' : 'flex-start',
            justifyContent: 'space-between',
            gap: isLandscape ? '16px' : '10px',
            fontSize: '22px',
            fontWeight: 500,
            color: '#9CA3AF',
            letterSpacing: '-0.02em',
            lineHeight: 1.2,
          }}
        >
          <span style={{ whiteSpace: 'nowrap' }}>
            Fable Desk · github.com/crypto-mma/fable-desk
          </span>
          <span style={{ whiteSpace: 'nowrap' }}>
            {SNAPSHOT_TIMESTAMP_KST} · {sc.disclaimer}
          </span>
        </div>
      </div>
    );
  },
);
