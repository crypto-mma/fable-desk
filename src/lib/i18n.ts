import type { AssetId, Direction, Lang } from '../data/markets';
import type { RiskTier } from './calculator';

export interface CopyDict {
  subtitle: string;
  noWalletBadge: string;
  openSourceBadge: string;
  assetLabel: string;
  directionLabel: string;
  shortNotice: string;
  shortModelBadge: string;
  capitalLabel: string;
  capitalZeroHint: string;
  tabLeverage: string;
  tabRisk: string;
  selectedLeverage: string;
  perTradeRisk: string;
  riskBudgetCaption: (budgetUsd: string, impliedLev: string) => string;
  advancedOptionsLabel: string;
  advancedTrapActiveChip: string;
  variationalMaxMmLabel: string;
  variationalDescSafe: string;
  variationalDescTrap: string;
  entryPriceLabel: string;
  entryPricePlaceholder: string;
  entryPriceHint: string;
  volPresetLabel: string;
  volPresetDefault: string;
  volPresetNormal: string;
  volPresetHigh: string;
  volPresetActiveParams: (
    sigmaPct: string,
    nu: string,
    isSoxl?: boolean,
  ) => string;
  fundingDragLabel: string;
  fundingDragDescOn: (aprPct: string, clamped: boolean) => string;
  fundingDragDescOff: string;
  fundingDragDescNoLive: string;
  stressTest60dLine: (pct: number) => string;
  mcEngineBadge: (ms: string) => string;
  mcLoading: string;
  mcError: string;
  mcParamsLine: (
    sigmaPct: string,
    nu: string,
    fundingActive: boolean,
    aprPct: string,
    isSoxl?: boolean,
  ) => string;
  mcLiq5d: string;
  mcLiq20d: string;
  mcLiq60d: string;
  mcVar95: string;
  mcCvar95: string;
  mcMaxDd95: string;
  mcTailLossNote: string;
  mcMethodologyNote: string;
  refreshBtn: string;
  refreshingBtn: string;
  updatedAtKst: (hhmm: string) => string;
  snapshotAtShort: string;
  badgeLive: string;
  badgeStale: string;
  badgeSnapshot: string;
  badgeOutlier: string;
  oldReadingAsOf: string;
  venueBasisNote: string;
  pastModelNote: string;
  sizingBasisNote: string;
  verdictLine: (
    leverage: number,
    asset: AssetId,
    direction: Direction,
    risk20d: number,
    tierLabel: string,
  ) => string;
  shareVerdictLine: (
    leverage: number,
    asset: AssetId,
    direction: Direction,
    risk20d: number,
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
  tagLowestFunding: string;
  tagBestForShort: string;
  tagNotListed: string;
  tagExceedsMax: (maxLev: number) => string;
  tagMax: (maxLev: number) => string;
  tagTrapActive: string;
  negativeFundingLong: string;
  negativeFundingShort: string;
  variationalTrapCaption: (safePct: string, trapPct: string) => string;
  safeSizingTitle: string;
  sizingVerdictLine: (
    safeNotional: string,
    plannedNotional: string,
    leverage: number,
  ) => string;
  safeNotionalLabel: string;
  stopDistanceLabel: string;
  stopContextExample: (
    direction: Direction,
    stopPct: string,
    examplePrice: string,
  ) => string;
  stopContextCustom: (
    direction: Direction,
    stopPct: string,
    entryPrice: string,
    stopPrice: string,
  ) => string;
  howCalculatedLabel: string;
  formulaLine: string;
  guardActiveNotice: (baseStop: string, cappedStop: string, liqDist: string) => string;
  savePngBtn: string;
  savingPngBtn: string;
  copyLinkBtn: string;
  copiedLinkBtn: string;
  aspect16x9: string;
  aspect4x5: string;
  snapshotLine: string;
  trustLineWithSource: (sourceLine: string) => string;
  footerSummary: string;
  risexPreview: {
    toggleLabel: string;
    badgePreview: string;
    badgeConfigured: string;
    marketLabel: string;
    safeSizingLabel: string;
    feeManagerLabel: string;
    builderFeeLabel: string;
    builderFeeCapNote: string;
    statusLabel: string;
    statusNotRegistered: string;
    statusConfigured: (slug: string, id: number) => string;
    flowTitle: string;
    flowStep1: string;
    flowStep2: string;
    disclaimer: string;
  };
  shareCard: {
    risk5d: string;
    risk20d: string;
    modelSizingLabel: string;
    sizingVerdict: (
      safeNotional: string,
      plannedNotional: string,
      leverage: number,
    ) => string;
    safeNotional: string;
    stopDistance: string;
    colVenue: string;
    colFunding: string;
    colLiqDist: string;
    lowestTag: string;
    bestShortTag: string;
    notListed: string;
    maxPrefix: string;
    trapChip: string;
    soxlProxyNotice: string;
    shortBasisNotice: string;
    disclaimer: string;
    backtestPrefix: string;
    stressTest60dLine: (pctText: string) => string;
    footerRightWithSource: (sourceLine: string) => string;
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
      '150-day backtest and liquidation model use a LONG basis; funding highlights flip to favor shorts (highest APR).',
    shortModelBadge: 'LONG-basis model estimate',
    capitalLabel: 'Position Capital (USD)',
    capitalZeroHint: 'Enter capital above $0 to compute model sizing.',
    tabLeverage: 'Leverage',
    tabRisk: 'Risk %',
    selectedLeverage: 'Selected Leverage',
    perTradeRisk: 'Per-Trade Risk Budget',
    riskBudgetCaption: (budgetUsd, impliedLev) =>
      `Risk budget R = ${budgetUsd} (implied sizing leverage ${impliedLev}x)`,
    advancedOptionsLabel: 'Advanced options',
    advancedTrapActiveChip: '0.5/L trap ON',
    variationalMaxMmLabel: 'Calculate with max-leverage MM',
    variationalDescSafe:
      'ON (default): uses venue max-leverage MM (0.5 / maxL) so initial margin buffer stays intact.',
    variationalDescTrap:
      'OFF (0.5/L trap active): Variational MM rises to 0.5 / L, cutting initial margin buffer in half and accelerating liquidation.',
    entryPriceLabel: 'Entry Price (optional, USD)',
    entryPricePlaceholder: 'e.g. 100',
    entryPriceHint: 'Optional: computes an exact stop price from your entry.',
    volPresetLabel: 'Volatility Regime (Rust WASM MC)',
    volPresetDefault: 'Model default',
    volPresetNormal: 'Normal',
    volPresetHigh: 'High vol',
    volPresetActiveParams: (sigmaPct, nu, isSoxl = false) =>
      isSoxl
        ? `Active MC params: sigma ${sigmaPct} (1x base, 3x daily reset), Student-t nu = ${nu}`
        : `Active MC params: sigma ${sigmaPct}, Student-t nu = ${nu}`,
    fundingDragLabel: 'Include funding drag',
    fundingDragDescOn: (aprPct, clamped) =>
      clamped
        ? `ON (default): applies venue funding (${aprPct} APR, clamped to +-200%) per step.`
        : `ON (default): applies reference venue funding (${aprPct} APR) per step.`,
    fundingDragDescOff:
      'OFF: price-only simulation with zero funding carry or drag.',
    fundingDragDescNoLive:
      'No live funding rate right now, so the simulation leaves funding out.',
    stressTest60dLine: (pct) =>
      `Over 60 days: ${pct}% liquidation risk (10,000 simulations)`,
    mcEngineBadge: (ms) => `10,000 paths in ${ms}ms · Rust WASM`,
    mcLoading: 'Running 60-day simulation...',
    mcError: 'Rust WASM module failed to initialize.',
    mcParamsLine: (sigmaPct, nu, fundingActive, aprPct, isSoxl = false) => {
      const volText = isSoxl
        ? `fixed sigma ${sigmaPct} (1x base, 3x daily reset)`
        : `fixed sigma ${sigmaPct}`;
      return fundingActive
        ? `Student-t (nu=${nu}) · ${volText} · Funding ${aprPct} APR`
        : `Student-t (nu=${nu}) · ${volText} · Funding OFF`;
    },
    mcLiq5d: '5d MC',
    mcLiq20d: '20d MC',
    mcLiq60d: '60d MC',
    mcVar95: '95% VaR',
    mcCvar95: 'CVaR 95%',
    mcMaxDd95: '95% Max DD',
    mcTailLossNote:
      'On liquidation, full isolated margin is lost (-100% return / 100% max drawdown).',
    mcMethodologyNote:
      'Past 150-day backtest and Monte Carlo simulation use different methods, so figures differ.',
    refreshBtn: 'Refresh',
    refreshingBtn: 'Refreshing...',
    updatedAtKst: (hhmm) => `Updated ${hhmm} KST`,
    snapshotAtShort: 'Snapshot 2026-12-18',
    badgeLive: 'Live',
    badgeStale: 'Stale',
    badgeSnapshot: 'Old reading',
    badgeOutlier: 'Outlier',
    oldReadingAsOf: 'old, from 2026-12-18',
    venueBasisNote:
      'Max leverage and liquidation distance use venue rules saved on 2026-12-18. Only live funding rates are compared.',
    pastModelNote:
      'These percentages are a past model result from 2026-12-18. They do not follow current prices.',
    sizingBasisNote:
      'Based on price swings saved on 2026-12-18, not on the current market.',
    verdictLine: (lev, asset, dir, risk20d, tierLabel) =>
      `${lev}x ${asset} ${dir}: 20-day liquidation risk was ${risk20d}% (${tierLabel}) in our 2026-12-18 model`,
    shareVerdictLine: (lev, asset, dir, risk20d) =>
      `${lev}x ${asset} ${dir}: 20-day liquidation risk ${risk20d}% (2026-12-18 model)`,
    backtestLine: (date, asset) =>
      asset === 'SOXL'
        ? `Past 150-trading-day test, run 2026-12-18 (SOXL 3x proxy): a 5x LONG would have been liquidated on ${date}`
        : `Past 150-trading-day test, run 2026-12-18: a 5x LONG would have been liquidated on ${date}`,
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
    colFunding: 'Funding APR',
    colLiqDist: 'Liq. Dist',
    tagLowestFunding: 'Lowest live rate',
    tagBestForShort: 'Best live for short',
    tagNotListed: 'Not listed',
    tagExceedsMax: (maxLev) => `Max ${maxLev}x`,
    tagMax: (maxLev) => `${maxLev}x max`,
    tagTrapActive: '0.5/L trap',
    negativeFundingLong: 'Longs receive',
    negativeFundingShort: 'Shorts pay',
    variationalTrapCaption: (safePct, trapPct) =>
      `Variational trap impact: Liq. Dist drops from ${safePct} (max-leverage MM) to ${trapPct} (MM = 0.5/L).`,
    safeSizingTitle: 'Model Sizing Estimate',
    sizingVerdictLine: (safeNotional, plannedNotional, leverage) =>
      `Up to ${safeNotional} vs ${plannedNotional} at ${leverage}x`,
    safeNotionalLabel: 'Safe Notional',
    stopDistanceLabel: 'Stop Distance',
    stopContextExample: (direction, stopPct, examplePrice) =>
      direction === 'LONG'
        ? `Stop -${stopPct} (e.g. $${examplePrice} per $100 entry)`
        : `Stop +${stopPct} (e.g. $${examplePrice} per $100 entry)`,
    stopContextCustom: (direction, stopPct, entryPrice, stopPrice) =>
      direction === 'LONG'
        ? `Stop -${stopPct} ($${stopPrice} from $${entryPrice})`
        : `Stop +${stopPct} ($${stopPrice} from $${entryPrice})`,
    howCalculatedLabel: "How it's calculated",
    formulaLine: 's = 2.0 x 1h ATR, guarded by s <= 0.4 x Liq Distance',
    guardActiveNotice: (baseStop, cappedStop, liqDist) =>
      `Fable 5.2 guard active: stop capped from ${baseStop} to ${cappedStop} (0.4 x ${liqDist} liq distance).`,
    savePngBtn: 'Save result card (PNG)',
    savingPngBtn: 'Rendering PNG...',
    copyLinkBtn: 'Copy share link',
    copiedLinkBtn: 'Link copied',
    aspect16x9: '16:9 (2400x1350)',
    aspect4x5: '4:5 (2160x2700)',
    snapshotLine: 'Snapshot 2026-12-18 KST · Public venue data',
    trustLineWithSource: (sourceLine) =>
      `${sourceLine} · Fable 5.2 daily-bar model · Not financial advice. Backtest & model estimate only.`,
    footerSummary:
      'Fable Desk · Rust WASM engine · Educational liquidation risk & model sizing calculator',
    risexPreview: {
      toggleLabel: 'RISEx Builder Routing (Preview)',
      badgePreview: 'Preview',
      badgeConfigured: 'Configured',
      marketLabel: 'Selected Route',
      safeSizingLabel: 'Model Safe Notional',
      feeManagerLabel: 'FeeManager',
      builderFeeLabel: 'Builder fee (example, not charged)',
      builderFeeCapNote: 'Max protocol cap <= 10 bps (1,000 ppm)',
      statusLabel: 'Status',
      statusNotRegistered: 'Preview only · Builder code not registered',
      statusConfigured: (slug, id) => `Configured · ${slug} (#${id})`,
      flowTitle: 'How it would work if a builder code were registered',
      flowStep1:
        '1. External user independently approves the builder max fee on RISEx FeeManager.',
      flowStep2:
        '2. External user routes orders directly from their own wallet with builderId + feePpm (no wallet auto-connect or key custody in Fable Desk).',
      disclaimer: 'Not financial advice · External user routing only',
    },
    shareCard: {
      risk5d: '5-Day Risk',
      risk20d: '20-Day Risk',
      modelSizingLabel: 'Model Sizing (price swings saved 2026-12-18)',
      sizingVerdict: (safeNotional, plannedNotional, leverage) =>
        `Up to ${safeNotional} vs ${plannedNotional} at ${leverage}x`,
      safeNotional: 'Safe Notional',
      stopDistance: 'Stop Distance',
      colVenue: 'Venue',
      colFunding: 'Funding APR',
      colLiqDist: 'Liq. Dist',
      lowestTag: 'Lowest live rate',
      bestShortTag: 'Best live for short',
      notListed: 'Not listed',
      maxPrefix: 'Max',
      trapChip: '0.5/L Trap',
      soxlProxyNotice: 'SOXL proxy (3-stock 3x basket, upper-bound estimate)',
      shortBasisNotice: 'LONG-basis model estimate',
      disclaimer: 'Not financial advice · Model estimate',
      backtestPrefix: '2026-12-18 test (150d), 5x LONG liq',
      stressTest60dLine: (pctText) =>
        `60-day stress test: ${pctText} liquidation`,
      footerRightWithSource: (sourceLine) =>
        `${sourceLine} · Not financial advice · Model estimate`,
    },
  },
  ko: {
    subtitle: '지갑 없이, 3초 만에 청산 위험 계산',
    noWalletBadge: '지갑 연결 없음',
    openSourceBadge: '오픈소스',
    assetLabel: '자산',
    directionLabel: '방향',
    shortNotice:
      '150거래일 백테스트와 청산 모델은 LONG 기준이며, 펀딩 비교는 숏 유리(최고 APR) 기준으로 전환됩니다.',
    shortModelBadge: '롱 기준 모델 추정치',
    capitalLabel: '포지션 원금 (USD)',
    capitalZeroHint: '모델 사이징을 계산하려면 $0보다 큰 원금을 입력하세요.',
    tabLeverage: '레버리지',
    tabRisk: '리스크 %',
    selectedLeverage: '선택 레버리지',
    perTradeRisk: '트레이드당 손실 한도',
    riskBudgetCaption: (budgetUsd, impliedLev) =>
      `허용 손실 R = ${budgetUsd} (모델 실효 레버리지 ${impliedLev}x)`,
    advancedOptionsLabel: '고급 옵션',
    advancedTrapActiveChip: '0.5/L 함정 적용',
    variationalMaxMmLabel: '최대 레버리지 기준으로 계산',
    variationalDescSafe:
      '켜짐 (기본값): 거래소 최대 레버리지 유지증거금(0.5 / maxL)을 적용해 마진 버퍼를 유지합니다.',
    variationalDescTrap:
      '꺼짐 (0.5/L 함정 활성): Variational 유지증거금이 0.5 / L로 올라가 마진 버퍼가 절반으로 줄어듭니다.',
    entryPriceLabel: '진입가 (선택, USD)',
    entryPricePlaceholder: '예: 100',
    entryPriceHint: '입력 시 진입가 기준 예상 손절가를 계산합니다.',
    volPresetLabel: '변동성 프리셋 (Rust WASM MC)',
    volPresetDefault: '모델 기본값',
    volPresetNormal: '보통',
    volPresetHigh: '고변동성',
    volPresetActiveParams: (sigmaPct, nu, isSoxl = false) =>
      isSoxl
        ? `적용 파라미터: sigma ${sigmaPct} (기초 1x, 일일 3x 리셋), Student-t nu = ${nu}`
        : `적용 파라미터: sigma ${sigmaPct}, Student-t nu = ${nu}`,
    fundingDragLabel: '펀딩 드래그 반영',
    fundingDragDescOn: (aprPct, clamped) =>
      clamped
        ? `켜짐 (기본값): 거래소 펀딩(${aprPct} APR, +-200% 상한)을 스텝마다 반영합니다.`
        : `켜짐 (기본값): 기준 거래소 펀딩(${aprPct} APR)을 스텝마다 반영합니다.`,
    fundingDragDescOff:
      '꺼짐: 펀딩 손익을 제외하고 가격 변동만 시뮬레이션합니다.',
    fundingDragDescNoLive:
      '지금은 실시간 펀딩 값이 없어 시뮬레이션에서 펀딩을 제외했습니다.',
    stressTest60dLine: (pct) =>
      `60일까지 보면 청산 확률 ${pct}% (10,000번 시뮬레이션)`,
    mcEngineBadge: (ms) => `10,000 paths in ${ms}ms · Rust WASM`,
    mcLoading: '60일 시뮬레이션 계산 중...',
    mcError: 'Rust WASM 모듈을 불러오지 못했습니다.',
    mcParamsLine: (sigmaPct, nu, fundingActive, aprPct, isSoxl = false) => {
      const volText = isSoxl
        ? `고정 sigma ${sigmaPct} (기초 1x, 일일 3x 리셋)`
        : `고정 sigma ${sigmaPct}`;
      return fundingActive
        ? `Student-t (nu=${nu}) · ${volText} · 펀딩 ${aprPct} APR`
        : `Student-t (nu=${nu}) · ${volText} · 펀딩 꺼짐`;
    },
    mcLiq5d: '5일 MC',
    mcLiq20d: '20일 MC',
    mcLiq60d: '60일 MC',
    mcVar95: '95% VaR',
    mcCvar95: 'CVaR 95%',
    mcMaxDd95: '95% Max DD',
    mcTailLossNote:
      '청산 시 증거금 전액 손실(-100% 수익률 / 최대 낙폭 100%)이 발생합니다.',
    mcMethodologyNote:
      '과거 150거래일 백테스트와 몬테카를로 시뮬레이션은 방법이 달라 숫자가 다릅니다.',
    refreshBtn: '새로고침',
    refreshingBtn: '갱신 중...',
    updatedAtKst: (hhmm) => `업데이트 ${hhmm} KST`,
    snapshotAtShort: '스냅샷 2026-12-18',
    badgeLive: 'Live',
    badgeStale: 'Stale',
    badgeSnapshot: '지난 값',
    badgeOutlier: 'Outlier',
    oldReadingAsOf: '2026-12-18 지난 값',
    venueBasisNote:
      '최대 레버리지와 청산 거리는 2026-12-18에 저장한 거래소 규칙 기준입니다. 펀딩은 실시간 값만 비교합니다.',
    pastModelNote:
      '이 확률은 2026-12-18에 계산한 과거 모델 결과이며, 현재 가격을 따라 바뀌지 않습니다.',
    sizingBasisNote:
      '현재 시장이 아니라 2026-12-18에 저장한 가격 변동폭 기준입니다.',
    verdictLine: (lev, asset, dir, risk20d, tierLabel) =>
      `${asset} ${lev}배 ${dir === 'LONG' ? '롱' : '숏'}: 2026-12-18 모델 기준 20일 청산 위험 ${risk20d}% (${tierLabel})`,
    shareVerdictLine: (lev, asset, dir, risk20d) =>
      `${asset} ${lev}배 ${dir === 'LONG' ? '롱' : '숏'}: 20일 청산 위험 ${risk20d}% (2026-12-18 모델)`,
    backtestLine: (date, asset) =>
      asset === 'SOXL'
        ? `2026-12-18에 돌린 과거 150거래일 테스트(SOXL 3x 대용): 5x LONG 보유 시 ${date} 청산`
        : `2026-12-18에 돌린 과거 150거래일 테스트: 5x LONG 보유 시 ${date} 청산`,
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
    colFunding: '펀딩 APR',
    colLiqDist: '청산 거리',
    tagLowestFunding: '실시간 중 최저',
    tagBestForShort: '실시간 중 숏 유리',
    tagNotListed: '미상장',
    tagExceedsMax: (maxLev) => `최대 ${maxLev}x`,
    tagMax: (maxLev) => `최대 ${maxLev}x`,
    tagTrapActive: '0.5/L 함정',
    negativeFundingLong: '롱이 받음',
    negativeFundingShort: '숏이 지불',
    variationalTrapCaption: (safePct, trapPct) =>
      `Variational 함정 영향: 청산 거리가 ${safePct}(최대 레버리지 MM)에서 ${trapPct}(MM = 0.5/L)로 축소됩니다.`,
    safeSizingTitle: '모델 기준 안전 사이징',
    sizingVerdictLine: (safeNotional, plannedNotional, leverage) =>
      `${leverage}x에서 ${plannedNotional} 대신 ${safeNotional} 이하`,
    safeNotionalLabel: '안전 포지션 규모',
    stopDistanceLabel: '손절 거리',
    stopContextExample: (direction, stopPct, examplePrice) =>
      direction === 'LONG'
        ? `손절 -${stopPct} (예: $100 진입 시 $${examplePrice})`
        : `손절 +${stopPct} (예: $100 진입 시 $${examplePrice})`,
    stopContextCustom: (direction, stopPct, entryPrice, stopPrice) =>
      direction === 'LONG'
        ? `손절 -${stopPct} ($${entryPrice} 기준 $${stopPrice})`
        : `손절 +${stopPct} ($${entryPrice} 기준 $${stopPrice})`,
    howCalculatedLabel: '계산 방법',
    formulaLine: 's = 2.0 x 1h ATR, 상한 s <= 0.4 x 청산 거리',
    guardActiveNotice: (baseStop, cappedStop, liqDist) =>
      `Fable 5.2 가드 발동: 손절 거리가 ${baseStop}에서 ${cappedStop}(청산 거리 ${liqDist} x 0.4)로 제한되었습니다.`,
    savePngBtn: '결과 카드 저장 (PNG)',
    savingPngBtn: 'PNG 생성 중...',
    copyLinkBtn: '공유 링크 복사',
    copiedLinkBtn: '링크 복사됨',
    aspect16x9: '16:9 (2400x1350)',
    aspect4x5: '4:5 (2160x2700)',
    snapshotLine: '스냅샷 2026-12-18 KST · 거래소 공개 데이터',
    trustLineWithSource: (sourceLine) =>
      `${sourceLine} · Fable 5.2 일봉 모델 · 투자 조언이 아닙니다. 백테스트 및 모델 추정치입니다.`,
    footerSummary:
      'Fable Desk · Rust WASM 엔진 · 교육용 청산 위험 및 모델 사이징 계산기',
    risexPreview: {
      toggleLabel: 'RISEx 빌더 라우팅 (프리뷰)',
      badgePreview: '프리뷰',
      badgeConfigured: '설정됨',
      marketLabel: '선택 라우팅',
      safeSizingLabel: '모델 안전 포지션',
      feeManagerLabel: 'FeeManager',
      builderFeeLabel: '빌더 수수료 (예시, 부과 안 함)',
      builderFeeCapNote: '최대 상한 <= 10 bps (1,000 ppm)',
      statusLabel: '상태',
      statusNotRegistered: '프리뷰 전용 · 빌더 코드 미등록',
      statusConfigured: (slug, id) => `설정됨 · ${slug} (#${id})`,
      flowTitle: '빌더 코드를 등록할 경우의 절차',
      flowStep1:
        '1. 외부 사용자가 RISEx FeeManager에서 빌더 최대 수수료를 직접 승인합니다.',
      flowStep2:
        '2. 외부 사용자가 본인 지갑에서 builderId + feePpm을 붙여 주문합니다 (Fable Desk는 지갑 자동 연결 및 키 보관을 하지 않습니다).',
      disclaimer: '투자 조언 아님 · 외부 사용자 라우팅 전용',
    },
    shareCard: {
      risk5d: '5일 청산 위험',
      risk20d: '20일 청산 위험',
      modelSizingLabel: '모델 기준 안전 사이징 (2026-12-18 변동폭)',
      sizingVerdict: (safeNotional, plannedNotional, leverage) =>
        `${leverage}x에서 ${plannedNotional} 대신 ${safeNotional} 이하`,
      safeNotional: '안전 포지션 규모',
      stopDistance: '손절 거리',
      colVenue: '거래소',
      colFunding: '펀딩 APR',
      colLiqDist: '청산 거리',
      lowestTag: '실시간 중 최저',
      bestShortTag: '실시간 중 숏 유리',
      notListed: '미상장',
      maxPrefix: '최대',
      trapChip: '0.5/L 함정',
      soxlProxyNotice: 'SOXL 대용 (3종목 3x 바스켓, 상한 추정)',
      shortBasisNotice: '롱 기준 모델 추정치',
      disclaimer: '투자 조언 아님 · 모델 추정치',
      backtestPrefix: '2026-12-18 테스트(150일), 5x LONG 청산',
      stressTest60dLine: (pctText) =>
        `60일 스트레스 테스트: 청산 확률 ${pctText}`,
      footerRightWithSource: (sourceLine) =>
        `${sourceLine} · 투자 조언 아님 · 모델 추정치`,
    },
  },
};

export function getNegativeFundingLabel(
  fundingAprPct: number | null,
  direction: Direction,
  lang: Lang,
): string | null {
  if (fundingAprPct === null || fundingAprPct >= 0) return null;
  const dict = COPY[lang];
  return direction === 'LONG'
    ? dict.negativeFundingLong
    : dict.negativeFundingShort;
}
