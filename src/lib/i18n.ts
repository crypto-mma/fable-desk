import type { AssetId, Direction, Lang } from '../data/markets';
import type { RiskTier } from './calculator';

export interface CopyDict {
  subtitle: string;
  noWalletBadge: string;
  openSourceBadge: string;
  assetLabel: string;
  directionLabel: string;
  shortNotice: string;
  capitalLabel: string;
  capitalZeroHint: string;
  tabLeverage: string;
  tabRisk: string;
  selectedLeverage: string;
  perTradeRisk: string;
  riskBudgetCaption: (budgetUsd: string, impliedLev: string) => string;
  variationalTitleSafe: string;
  variationalTitleTrap: string;
  variationalDescSafe: string;
  variationalDescTrap: string;
  verdictLine: (
    leverage: number,
    asset: AssetId,
    direction: Direction,
    risk20d: number,
    tierLabel: string,
  ) => string;
  backtestLine: (date: string, asset: AssetId) => string;
  risk5dLabel: string;
  risk20dLabel: string;
  riskMeterLabel: string;
  tierLabels: Record<RiskTier, string>;
  tableTitle: string;
  colVenue: string;
  colFunding: string;
  colLiqDist: string;
  colTag: string;
  tagLowest: string;
  tagNotListed: string;
  tagExceedsMax: (maxLev: number) => string;
  tagMax: (maxLev: number) => string;
  tagTrapActive: string;
  variationalTrapCaption: (safePct: string, trapPct: string) => string;
  safeSizingTitle: string;
  safeNotionalLabel: string;
  stopDistanceLabel: string;
  formulaLine: string;
  guardActiveNotice: (baseStop: string, cappedStop: string, liqDist: string) => string;
  savePngBtn: string;
  savingPngBtn: string;
  copyLinkBtn: string;
  copiedLinkBtn: string;
  aspect16x9: string;
  aspect4x5: string;
  trustLine: string;
  footerSummary: string;
  shareCard: {
    risk5d: string;
    risk20d: string;
    safeNotional: string;
    stopDistance: string;
    colVenue: string;
    colFunding: string;
    colLiqDist: string;
    lowestTag: string;
    notListed: string;
    maxPrefix: string;
    trapChip: string;
    disclaimer: string;
    backtestPrefix: string;
  };
}

export const COPY: Record<Lang, CopyDict> = {
  en: {
    subtitle: 'Calculate liquidation risk in 3 seconds without connecting a wallet',
    noWalletBadge: 'No wallet connect',
    openSourceBadge: 'Open source',
    assetLabel: 'Asset',
    directionLabel: 'Direction',
    shortNotice:
      '150-day backtest and liquidation model default to LONG; published funding uses standard long-pay convention.',
    capitalLabel: 'Position Capital (USD)',
    capitalZeroHint: 'Enter capital above $0 to compute safe notional.',
    tabLeverage: 'Leverage',
    tabRisk: 'Risk %',
    selectedLeverage: 'Selected Leverage',
    perTradeRisk: 'Per-Trade Risk Budget',
    riskBudgetCaption: (budgetUsd, impliedLev) =>
      `Risk budget R = ${budgetUsd} (implied safe leverage ${impliedLev}x)`,
    variationalTitleSafe: 'Variational slider: Max 20x/50x (safe)',
    variationalTitleTrap: 'Variational slider: Entry leverage (0.5/L trap)',
    variationalDescSafe:
      'Safe mode uses venue max-leverage MM (0.5 / maxL) so initial margin buffer stays intact.',
    variationalDescTrap:
      'Trap active: MM rises to 0.5 / L, cutting margin buffer in half and accelerating liquidation.',
    verdictLine: (lev, asset, dir, risk20d, tierLabel) =>
      `${lev}x ${asset} ${dir.toLowerCase()}: 20-day liquidation risk ${risk20d}% (${tierLabel})`,
    backtestLine: (date, asset) =>
      asset === 'SOXL'
        ? `Last 150 trading days (SOXL 3x proxy): 5x buy-and-hold liquidated on ${date}`
        : `Last 150 trading days: 5x buy-and-hold liquidated on ${date}`,
    risk5dLabel: '5-Day Risk',
    risk20dLabel: '20-Day Risk',
    riskMeterLabel: '20-Day Risk Meter',
    tierLabels: {
      low: 'Low',
      caution: 'Caution',
      high: 'High',
    },
    tableTitle: '4-Venue Comparison',
    colVenue: 'Venue',
    colFunding: 'Funding (APR / 8h)',
    colLiqDist: 'Liq. Distance (%)',
    colTag: 'Tag',
    tagLowest: 'Lowest',
    tagNotListed: 'Not listed',
    tagExceedsMax: (maxLev) => `Max ${maxLev}x`,
    tagMax: (maxLev) => `${maxLev}x max`,
    tagTrapActive: '0.5/L trap',
    variationalTrapCaption: (safePct, trapPct) =>
      `Variational trap impact: Liq. Distance drops from ${safePct} (Max safe) to ${trapPct} (MM = 0.5/L).`,
    safeSizingTitle: 'Recommended Safe Sizing',
    safeNotionalLabel: 'Safe Notional',
    stopDistanceLabel: 'Stop Distance',
    formulaLine: 's = 2.0 x 1h ATR, guarded by s <= 0.4 x Liq Distance',
    guardActiveNotice: (baseStop, cappedStop, liqDist) =>
      `Fable 5.2 guard active: stop capped from ${baseStop} to ${cappedStop} (0.4 x ${liqDist} liq distance).`,
    savePngBtn: 'Save result card (PNG)',
    savingPngBtn: 'Rendering PNG...',
    copyLinkBtn: 'Copy share link',
    copiedLinkBtn: 'Link copied',
    aspect16x9: '16:9 (2400x1350)',
    aspect4x5: '4:5 (1080x1350)',
    trustLine:
      '2026-12-18 KST · Public exchange APIs + Fable 5.2 daily-bar model · Not financial advice. Backtest & model estimate only.',
    footerSummary:
      'Fable Desk · Educational liquidation risk & safe sizing calculator. Not financial advice.',
    shareCard: {
      risk5d: '5-Day Risk',
      risk20d: '20-Day Risk',
      safeNotional: 'Safe Notional',
      stopDistance: 'Stop Distance',
      colVenue: 'Venue',
      colFunding: 'Funding APR',
      colLiqDist: 'Liq. Dist',
      lowestTag: 'Lowest',
      notListed: 'Not listed',
      maxPrefix: 'Max',
      trapChip: '0.5/L Trap',
      disclaimer: 'Not financial advice · Model estimate',
      backtestPrefix: '150d 5x liq',
    },
  },
  ko: {
    subtitle: '지갑 없이, 3초 만에 청산 위험 계산',
    noWalletBadge: '지갑 연결 없음',
    openSourceBadge: '오픈소스',
    assetLabel: '자산',
    directionLabel: '방향',
    shortNotice:
      '150거래일 백테스트 및 청산 모델은 LONG 기준이며, 펀딩비는 거래소 공시(롱 지불 기준) 그대로 표시됩니다.',
    capitalLabel: '포지션 원금 (USD)',
    capitalZeroHint: '안전 포지션 규모를 계산하려면 $0보다 큰 원금을 입력하세요.',
    tabLeverage: '레버리지',
    tabRisk: '리스크 %',
    selectedLeverage: '선택 레버리지',
    perTradeRisk: '트레이드당 손실 한도',
    riskBudgetCaption: (budgetUsd, impliedLev) =>
      `허용 손실 R = ${budgetUsd} (권장 실효 레버리지 ${impliedLev}x)`,
    variationalTitleSafe: 'Variational 슬라이더: 최대 20x/50x (안전)',
    variationalTitleTrap: 'Variational 슬라이더: 진입 레버리지 (0.5/L 함정)',
    variationalDescSafe:
      '안전 모드는 최대 레버리지 유지증거금(0.5 / maxL)을 적용해 청산 여유 폭을 보존합니다.',
    variationalDescTrap:
      '함정 모드 적용 중: 유지증거금이 0.5 / L로 급등해 마진 버퍼가 절반으로 줄어듭니다.',
    verdictLine: (lev, asset, dir, risk20d, tierLabel) =>
      `${asset} ${lev}배 ${dir === 'LONG' ? '롱' : '숏'}: 20일 청산 위험 ${risk20d}% (${tierLabel})`,
    backtestLine: (date, asset) =>
      asset === 'SOXL'
        ? `최근 150거래일(SOXL 3배 프록시): 5배 보유 시 ${date} 청산`
        : `최근 150거래일: 5배 보유 시 ${date} 청산`,
    risk5dLabel: '5일 청산 위험',
    risk20dLabel: '20일 청산 위험',
    riskMeterLabel: '20일 위험 게이지',
    tierLabels: {
      low: '낮음',
      caution: '주의',
      high: '높음',
    },
    tableTitle: '4개 거래소 비교',
    colVenue: '거래소',
    colFunding: '펀딩비 (APR / 8h)',
    colLiqDist: '청산 거리 (%)',
    colTag: '구분',
    tagLowest: '최저',
    tagNotListed: '미상장',
    tagExceedsMax: (maxLev) => `최대 ${maxLev}x`,
    tagMax: (maxLev) => `최대 ${maxLev}x`,
    tagTrapActive: '0.5/L 함정',
    variationalTrapCaption: (safePct, trapPct) =>
      `Variational 함정 영향: 청산 거리가 ${safePct}(안전)에서 ${trapPct}(MM = 0.5/L)로 축소됩니다.`,
    safeSizingTitle: '권장 안전 포지션 (Fable 5.2)',
    safeNotionalLabel: '안전 포지션 규모',
    stopDistanceLabel: '손절 거리 (s)',
    formulaLine: 's = 2.0 x 1h ATR, 상한 s <= 0.4 x 청산 거리',
    guardActiveNotice: (baseStop, cappedStop, liqDist) =>
      `Fable 5.2 가드 발동: 손절 거리가 ${baseStop}에서 ${cappedStop}(청산 거리 ${liqDist}의 0.4배)로 제한되었습니다.`,
    savePngBtn: '결과 카드 저장 (PNG)',
    savingPngBtn: 'PNG 생성 중...',
    copyLinkBtn: '공유 링크 복사',
    copiedLinkBtn: '링크 복사됨',
    aspect16x9: '16:9 (2400x1350)',
    aspect4x5: '4:5 (1080x1350)',
    trustLine:
      '2026-12-18 KST · 공개 거래소 API + Fable 5.2 일봉 모델 · 투자 조언이 아닙니다. 백테스트 및 모델 추정치입니다.',
    footerSummary:
      'Fable Desk · 교육용 청산 위험 및 안전 포지션 계산기. 투자 조언이 아닙니다.',
    shareCard: {
      risk5d: '5일 청산 위험',
      risk20d: '20일 청산 위험',
      safeNotional: '안전 포지션 규모',
      stopDistance: '손절 거리',
      colVenue: '거래소',
      colFunding: '펀딩비 APR',
      colLiqDist: '청산 거리',
      lowestTag: '최저',
      notListed: '미상장',
      maxPrefix: '최대',
      trapChip: '0.5/L 함정',
      disclaimer: '투자 조언 아님 · 모델 추정치',
      backtestPrefix: '150일 5x 청산',
    },
  },
};
