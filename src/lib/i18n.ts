import type { AssetId, Direction, Lang } from '../data/markets';
import type { RiskTier } from './calculator';
import type { OddsBasis, VolatilityChoice } from './odds';

export interface CopyDict {
  subtitle: string;
  noWalletBadge: string;
  openSourceBadge: string;
  assetLabel: string;
  directionLabel: string;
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
  fundingDragLabel: string;
  fundingDragDescOn: (
    aprPct: string,
    clamped: boolean,
    direction: Direction,
  ) => string;
  fundingDragDescOff: string;
  fundingDragDescNoLive: string;
  mcEngineBadge: (ms: string) => string;
  mcLoading: string;
  mcError: string;
  mcTailLossNote: string;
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
  sizingBasisNote: string;
  /** "3%", or "under 1%" where an exact number would be false. */
  chance: (pct: number) => string;
  verdictLine: (
    leverage: number,
    asset: AssetId,
    direction: Direction,
    chance: string,
    tierLabel: string,
  ) => string;
  within24hLabel: string;
  within7dLabel: string;
  basisNote: Record<OddsBasis, string>;
  basisLink: string;
  volatilityLine: (volPct: string, dateKst: string) => string;
  volatilityFresh: string;
  volatilityOld: string;
  volChoiceLabel: string;
  volChoices: Record<VolatilityChoice, string>;
  volChoiceMeasured: (volPct: string) => string;
  volChoiceWhatIf: (volPct: string) => string;
  methodVolatility: string;
  methodStockCalendar: (sharePct: string) => string;
  methodCryptoCalendar: string;
  methodShape: string;
  methodMargin: (mmPct: string) => string;
  methodFunding: (aprPct: string, direction: Direction) => string;
  methodNoFunding: string;
  methodTiers: string;
  shareVerdictLine: (
    leverage: number,
    asset: AssetId,
    direction: Direction,
    chance: string,
  ) => string;
  tierLabels: Record<RiskTier, string>;
  tableTitle: string;
  colVenue: string;
  colFunding: string;
  colLiqDist: string;
  tagLowestFunding: string;
  tagHighestFunding: string;
  tagNotListed: string;
  tagExceedsMax: (maxLev: number) => string;
  tagMax: (maxLev: number) => string;
  tagTrapActive: string;
  negativeFundingLong: string;
  negativeFundingShort: string;
  variationalTrapCaption: (safePct: string, trapPct: string) => string;
  stopSizingTitle: string;
  sizingVerdictLine: (
    stopPct: string,
    notional: string,
    lossUsd: string,
    plannedNotional: string,
    leverage: number,
  ) => string;
  stopSizeLabel: string;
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
  trustLineWithSource: (sourceLine: string) => string;
  footerSummary: string;
  accuracy: {
    title: string;
    intro: (positions: string) => string;
    cryptoHead: string;
    crypto: (said: string, happened: string) => string;
    stocksHead: string;
    stocks: (
      said: string,
      happened: string,
      fixedWeeks: number,
      fixedSaid: string,
      fixedHappened: string,
    ) => string;
    oldPageHead: string;
    oldPage: (
      btcMissed: number,
      btcGroups: number,
      stocksMissed: number,
      stocksGroups: number,
    ) => string;
    lowHead: string;
    low: (said: string, happened: string) => string;
    longHead: string;
    long: (
      said20: string,
      happened20: string,
      said60: string,
      happened60: string,
    ) => string;
    formulaHead: string;
    formula: string;
    tableCaption: string;
    colGroup: string;
    colCrypto: string;
    colStocksBefore: string;
    colStocksNow: string;
    saidHappened: string;
    missNote: string;
    limits: string;
    link: string;
  };
  shareCard: {
    volatilityLine: (volPct: string, dateKst: string, isOld: boolean) => string;
    basis: Record<OddsBasis, string>;
    sizingLabel: string;
    stopSize: string;
    stopDistance: string;
    colVenue: string;
    colFunding: string;
    colLiqDist: string;
    lowestTag: string;
    highestTag: string;
    notListed: string;
    maxPrefix: string;
    trapChip: string;
    footerRightWithSource: (sourceLine: string) => string;
  };
}

function formatChance(pct: number, under1: string, over99: string): string {
  if (pct < 1) return under1;
  if (pct > 99) return over99;
  return `${Math.round(pct)}%`;
}

export const COPY: Record<Lang, CopyDict> = {
  en: {
    subtitle: 'See how often a leveraged position gets liquidated, without connecting a wallet',
    noWalletBadge: 'No wallet connect',
    openSourceBadge: 'Open source',
    assetLabel: 'Asset',
    directionLabel: 'Direction',
    capitalLabel: 'Position Capital (USD)',
    capitalZeroHint: 'Enter capital above $0 to compute a position size.',
    tabLeverage: 'Leverage',
    tabRisk: 'Risk %',
    selectedLeverage: 'Selected Leverage',
    perTradeRisk: 'Loss Limit per Trade',
    riskBudgetCaption: (budgetUsd, impliedLev) =>
      `Loss limit R = ${budgetUsd} (position size ${impliedLev}x your capital)`,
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
    fundingDragLabel: 'Include funding',
    fundingDragDescOn: (aprPct, clamped, direction) =>
      `ON (default): includes the ${direction === 'LONG' ? 'lowest' : 'highest'} live rate (${aprPct} APR${clamped ? ', capped at +-200%' : ''}).`,
    fundingDragDescOff: 'OFF: price moves only, no funding.',
    fundingDragDescNoLive:
      'No live funding rate right now, so funding is left out.',
    mcEngineBadge: (ms) => `10,000 simulated paths in ${ms}ms · Rust WASM`,
    mcLoading: 'Loading fresh prices...',
    mcError: 'Rust WASM module failed to initialize.',
    mcTailLossNote:
      'On liquidation, full isolated margin is lost (-100% return / 100% max drawdown).',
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
    sizingBasisNote:
      'The stop distance uses price swings saved on 2026-12-18, not the current market. This is arithmetic, not a suggested size.',
    chance: (pct) => formatChance(pct, 'under 1%', 'over 99%'),
    verdictLine: (lev, asset, dir, chance, tierLabel) =>
      `${lev}x ${asset} ${dir}: ${chance} chance of liquidation within 7 days (${tierLabel})`,
    within24hLabel: 'Next 24 hours',
    within7dLabel: 'Next 7 days',
    basisNote: {
      tested: 'This method was tested against real past prices.',
      whatIf: 'What-if volatility. These chances were not tested.',
      oldVolatility:
        'Fresh prices could not be loaded. These chances use old volatility and may not fit the current market.',
      entryMargin:
        'Uses the 0.5/L margin, which was not part of the test.',
      noFunding: 'Funding is left out here. The test included it.',
    },
    basisLink: 'How accurate is it?',
    volatilityLine: (volPct, dateKst) =>
      `30-day volatility ${volPct} a year, measured ${dateKst}`,
    volatilityFresh: 'Fresh',
    volatilityOld: 'Old value',
    volChoiceLabel: 'Volatility',
    volChoices: {
      measured: 'Measured',
      calmer: 'What if 0.8x',
      wilder: 'What if 1.35x',
    },
    volChoiceMeasured: (volPct) =>
      `Uses ${volPct} a year, measured from the last 30 days of prices.`,
    volChoiceWhatIf: (volPct) =>
      `What if volatility were ${volPct} a year? This setting was not tested.`,
    methodVolatility:
      "Volatility comes from the last 720 hourly mark prices on Lighter, a perp exchange with a free public price feed.",
    methodStockCalendar: (sharePct) =>
      `Closed markets move little. The next 24 hours carry ${sharePct} of a normal week's movement, measured by weekday. US holidays are not included.`,
    methodCryptoCalendar: 'Crypto trades every day, so every day counts the same.',
    methodShape:
      'Daily moves follow a Student-t shape (nu = 5), so big moves are more common than in a bell curve.',
    methodMargin: (mmPct) =>
      `Maintenance margin ${mmPct}. Your venue may use another one, see the table below.`,
    methodFunding: (aprPct, direction) =>
      `Funding ${aprPct} APR, the ${direction === 'LONG' ? 'lowest' : 'highest'} live rate.`,
    methodNoFunding: 'Funding is left out.',
    methodTiers: 'Low is under 10%, Medium is 10% to 29%, High is 30% or more.',
    shareVerdictLine: (lev, asset, dir, chance) =>
      `${lev}x ${asset} ${dir}: ${chance} chance of liquidation within 7 days`,
    tierLabels: {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
    },
    tableTitle: '4-Venue Comparison',
    colVenue: 'Venue',
    colFunding: 'Funding APR',
    colLiqDist: 'Liq. Dist',
    tagLowestFunding: 'Lowest live rate',
    tagHighestFunding: 'Highest live rate',
    tagNotListed: 'Not listed',
    tagExceedsMax: (maxLev) => `Max ${maxLev}x`,
    tagMax: (maxLev) => `${maxLev}x max`,
    tagTrapActive: '0.5/L trap',
    negativeFundingLong: 'Longs receive',
    negativeFundingShort: 'Shorts pay',
    variationalTrapCaption: (safePct, trapPct) =>
      `Variational trap impact: Liq. Dist drops from ${safePct} (max-leverage MM) to ${trapPct} (MM = 0.5/L).`,
    stopSizingTitle: 'Position Size at Your Loss Limit',
    sizingVerdictLine: (stopPct, notional, lossUsd, plannedNotional, leverage) =>
      `A ${notional} position loses ${lossUsd} on a ${stopPct} move. Yours is ${plannedNotional} at ${leverage}x.`,
    stopSizeLabel: 'Size at Loss Limit',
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
    trustLineWithSource: (sourceLine) =>
      `${sourceLine} · Model estimate, not financial advice.`,
    footerSummary:
      'Fable Desk · Rust WASM engine · Educational liquidation chance and position size calculator',
    accuracy: {
      title: 'How accurate is this?',
      intro: (positions) =>
        `We replayed ${positions} past positions using only what was known when each one opened, then counted how many were really liquidated.`,
      cryptoHead: 'Crypto passed.',
      crypto: (said, happened) =>
        `10 coins, 2020 to 2026. We said ${said} liquidations and ${happened} happened.`,
      stocksHead: 'Stocks failed, then passed after one fix.',
      stocks: (said, happened, fixedWeeks, fixedSaid, fixedHappened) =>
        `10 stocks and ETFs, 13 months. We said ${said} and ${happened} happened, because closed markets counted as open. Each weekday now carries its own share of the risk. On ${fixedWeeks} later weeks we said ${fixedSaid} and ${fixedHappened} happened. The first scoring of that fix failed too, because we had read a stock split as a crash.`,
      oldPageHead: 'The old version of this page failed.',
      oldPage: (btcMissed, btcGroups, stocksMissed, stocksGroups) =>
        `Its volatility was typed in by hand. ${btcMissed} of ${btcGroups} groups missed for BTC, and ${stocksMissed} of ${stocksGroups} for stocks. Volatility is now measured from prices every hour.`,
      lowHead: 'Low chances were too low.',
      low: (said, happened) =>
        `Where we said under 1% for crypto (${said} on average), ${happened} were liquidated. So the page no longer prints an exact number under 1%.`,
      longHead: '20 and 60 days are gone.',
      long: (said20, happened20, said60, happened60) =>
        `Both failed on crypto. When we said ${said20} for 20 days, ${happened20} happened. When we said ${said60} for 60 days, ${happened60} happened. Stocks were not tested that far, their history is too short.`,
      formulaHead: 'A free formula does about as well.',
      formula:
        'A textbook formula given the same volatility and the same weekdays is about as accurate as this simulation.',
      tableCaption: 'What we said, and what happened',
      colGroup: 'We said',
      colCrypto: 'Crypto',
      colStocksBefore: 'Stocks before',
      colStocksNow: 'Stocks now',
      saidHappened: 'average said → happened, %',
      missNote:
        '✕ marks a miss: more than 10 points off. * marks a group with too few weeks to judge.',
      limits:
        'Tested at 3x, 5x, 10x and 20x for holds of 1 and 7 days. Stocks now were tested on 32 weeks only, which is short. US holidays, fees and exchange outages are not included.',
      link: 'Full method, every table and the data',
    },
    shareCard: {
      volatilityLine: (volPct, dateKst, isOld) =>
        `30-day volatility ${volPct}, measured ${dateKst}${isOld ? ' (old value)' : ''}`,
      basis: {
        tested: 'Method tested against real past prices',
        whatIf: 'What-if volatility, not tested',
        oldVolatility: 'Old volatility, may not fit the current market',
        entryMargin: '0.5/L margin, not part of the test',
        noFunding: 'Funding left out, unlike the test',
      },
      sizingLabel: 'Position size (price swings saved 2026-12-18)',
      stopSize: 'Size at Loss Limit',
      stopDistance: 'Stop Distance',
      colVenue: 'Venue',
      colFunding: 'Funding APR',
      colLiqDist: 'Liq. Dist',
      lowestTag: 'Lowest live rate',
      highestTag: 'Highest live rate',
      notListed: 'Not listed',
      maxPrefix: 'Max',
      trapChip: '0.5/L Trap',
      footerRightWithSource: (sourceLine) =>
        `${sourceLine} · Not financial advice · Model estimate`,
    },
  },
  ko: {
    subtitle: '지갑 연결 없이, 레버리지 포지션이 청산될 확률을 확인하세요',
    noWalletBadge: '지갑 연결 없음',
    openSourceBadge: '오픈소스',
    assetLabel: '자산',
    directionLabel: '방향',
    capitalLabel: '포지션 원금 (USD)',
    capitalZeroHint: '포지션 크기를 계산하려면 $0보다 큰 원금을 입력하세요.',
    tabLeverage: '레버리지',
    tabRisk: '리스크 %',
    selectedLeverage: '선택 레버리지',
    perTradeRisk: '트레이드당 손실 한도',
    riskBudgetCaption: (budgetUsd, impliedLev) =>
      `손실 한도 R = ${budgetUsd} (포지션 크기는 원금의 ${impliedLev}배)`,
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
    fundingDragLabel: '펀딩 반영',
    fundingDragDescOn: (aprPct, clamped, direction) =>
      `켜짐 (기본값): 실시간 펀딩 중 가장 ${direction === 'LONG' ? '낮은' : '높은'} 값(${aprPct} APR${clamped ? ', +-200% 상한' : ''})을 반영합니다.`,
    fundingDragDescOff: '꺼짐: 펀딩 없이 가격 변동만 계산합니다.',
    fundingDragDescNoLive:
      '지금은 실시간 펀딩 값이 없어 펀딩을 빼고 계산합니다.',
    mcEngineBadge: (ms) => `가격 경로 10,000개를 ${ms}ms에 계산 · Rust WASM`,
    mcLoading: '최신 가격을 불러오는 중...',
    mcError: 'Rust WASM 모듈을 불러오지 못했습니다.',
    mcTailLossNote:
      '청산 시 증거금 전액 손실(-100% 수익률 / 최대 낙폭 100%)이 발생합니다.',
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
    sizingBasisNote:
      '손절 거리는 현재 시장이 아니라 2026-12-18에 저장한 가격 변동폭 기준입니다. 단순 계산값이며 권장 크기가 아닙니다.',
    chance: (pct) => formatChance(pct, '1% 미만', '99% 초과'),
    verdictLine: (lev, asset, dir, chance, tierLabel) =>
      `${asset} ${lev}배 ${dir === 'LONG' ? '롱' : '숏'}: 7일 안에 청산될 확률 ${chance} (${tierLabel})`,
    within24hLabel: '24시간 안',
    within7dLabel: '7일 안',
    basisNote: {
      tested: '이 계산 방법은 실제 과거 가격으로 검증했습니다.',
      whatIf: '가정한 변동성입니다. 이 확률은 검증하지 않았습니다.',
      oldVolatility:
        '최신 가격을 불러오지 못했습니다. 지난 변동성으로 계산한 값이라 지금 시장과 다를 수 있습니다.',
      entryMargin: '0.5/L 유지증거금 기준입니다. 이 설정은 검증에 넣지 않았습니다.',
      noFunding: '펀딩을 뺀 값입니다. 검증은 펀딩을 넣고 했습니다.',
    },
    basisLink: '얼마나 정확한가요?',
    volatilityLine: (volPct, dateKst) =>
      `30일 변동성 연 ${volPct}, ${dateKst} 측정`,
    volatilityFresh: '최신',
    volatilityOld: '지난 값',
    volChoiceLabel: '변동성',
    volChoices: {
      measured: '측정값',
      calmer: '0.8배 가정',
      wilder: '1.35배 가정',
    },
    volChoiceMeasured: (volPct) =>
      `최근 30일 가격으로 측정한 연 ${volPct}를 씁니다.`,
    volChoiceWhatIf: (volPct) =>
      `변동성이 연 ${volPct}라고 가정합니다. 이 설정은 검증하지 않았습니다.`,
    methodVolatility:
      '변동성은 무료 공개 시세를 제공하는 선물 거래소 Lighter의 최근 720시간 마크 가격으로 측정합니다.',
    methodStockCalendar: (sharePct) =>
      `휴장 중에는 가격이 거의 움직이지 않습니다. 앞으로 24시간은 평소 일주일 변동의 ${sharePct}를 차지합니다(요일별 측정값). 미국 공휴일은 반영하지 않았습니다.`,
    methodCryptoCalendar: '코인은 매일 거래되므로 모든 날을 똑같이 계산합니다.',
    methodShape:
      '하루 변동은 Student-t 분포(nu = 5)를 따릅니다. 정규분포보다 큰 변동이 자주 나옵니다.',
    methodMargin: (mmPct) =>
      `유지증거금 ${mmPct} 기준입니다. 거래소마다 다르니 아래 표를 확인하세요.`,
    methodFunding: (aprPct, direction) =>
      `펀딩은 실시간 값 중 가장 ${direction === 'LONG' ? '낮은' : '높은'} ${aprPct} APR입니다.`,
    methodNoFunding: '펀딩은 뺐습니다.',
    methodTiers: '낮음은 10% 미만, 중간은 10~29%, 높음은 30% 이상입니다.',
    shareVerdictLine: (lev, asset, dir, chance) =>
      `${asset} ${lev}배 ${dir === 'LONG' ? '롱' : '숏'}: 7일 안에 청산될 확률 ${chance}`,
    tierLabels: {
      low: '낮음',
      medium: '중간',
      high: '높음',
    },
    tableTitle: '4개 거래소 비교',
    colVenue: '거래소',
    colFunding: '펀딩 APR',
    colLiqDist: '청산 거리',
    tagLowestFunding: '실시간 최저',
    tagHighestFunding: '실시간 최고',
    tagNotListed: '미상장',
    tagExceedsMax: (maxLev) => `최대 ${maxLev}x`,
    tagMax: (maxLev) => `최대 ${maxLev}x`,
    tagTrapActive: '0.5/L 함정',
    negativeFundingLong: '롱이 받음',
    negativeFundingShort: '숏이 지불',
    variationalTrapCaption: (safePct, trapPct) =>
      `Variational 함정 영향: 청산 거리가 ${safePct}(최대 레버리지 MM)에서 ${trapPct}(MM = 0.5/L)로 축소됩니다.`,
    stopSizingTitle: '손실 한도에 맞춘 포지션 크기',
    sizingVerdictLine: (stopPct, notional, lossUsd, plannedNotional, leverage) =>
      `${stopPct} 움직이면 ${notional} 포지션이 ${lossUsd}를 잃습니다. 입력한 포지션은 ${leverage}배, ${plannedNotional}입니다.`,
    stopSizeLabel: '손실 한도 기준 크기',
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
    trustLineWithSource: (sourceLine) =>
      `${sourceLine} · 모델 추정치이며 투자 조언이 아닙니다.`,
    footerSummary:
      'Fable Desk · Rust WASM 엔진 · 교육용 청산 확률 및 포지션 크기 계산기',
    accuracy: {
      title: '얼마나 정확한가요?',
      intro: (positions) =>
        `과거 포지션 ${positions}개를 진입 시점에 알 수 있던 정보만으로 계산한 뒤, 실제로 몇 개가 청산됐는지 세어 봤습니다.`,
      cryptoHead: '코인은 통과했습니다.',
      crypto: (said, happened) =>
        `코인 10종, 2020~2026년. 청산 ${said}건을 예상했고 실제로 ${happened}건이 일어났습니다.`,
      stocksHead: '주식은 실패했고, 한 번 고친 뒤 통과했습니다.',
      stocks: (said, happened, fixedWeeks, fixedSaid, fixedHappened) =>
        `주식과 ETF 10종, 13개월. ${said}건을 예상했지만 실제는 ${happened}건이었습니다. 휴장일도 거래일처럼 계산했기 때문입니다. 이제 요일마다 위험을 다르게 나눕니다. 이후 ${fixedWeeks}주에서는 ${fixedSaid}건을 예상했고 ${fixedHappened}건이 일어났습니다. 고친 방법도 첫 채점에서는 실패했습니다. 주식 분할을 폭락으로 잘못 읽었기 때문입니다.`,
      oldPageHead: '이 페이지의 이전 버전은 실패했습니다.',
      oldPage: (btcMissed, btcGroups, stocksMissed, stocksGroups) =>
        `변동성을 손으로 입력해 썼습니다. BTC는 ${btcGroups}개 구간 중 ${btcMissed}개, 주식은 ${stocksGroups}개 중 ${stocksMissed}개가 빗나갔습니다. 지금은 매시간 가격에서 측정합니다.`,
      lowHead: '낮은 확률은 실제보다 낮게 나왔습니다.',
      low: (said, happened) =>
        `코인에서 1% 미만(평균 ${said})이라고 한 포지션은 실제로 ${happened}가 청산됐습니다. 그래서 1% 미만은 정확한 숫자를 표시하지 않습니다.`,
      longHead: '20일과 60일 확률은 뺐습니다.',
      long: (said20, happened20, said60, happened60) =>
        `코인에서 둘 다 실패했습니다. 20일은 ${said20}라고 했을 때 ${happened20}, 60일은 ${said60}라고 했을 때 ${happened60}가 청산됐습니다. 주식은 기록이 짧아 이 기간을 검증하지 못했습니다.`,
      formulaHead: '무료 공식도 비슷하게 맞힙니다.',
      formula:
        '같은 변동성과 요일 정보를 넣으면 교과서 공식도 이 시뮬레이션과 정확도가 비슷합니다.',
      tableCaption: '예상한 확률과 실제 결과',
      colGroup: '예상 구간',
      colCrypto: '코인',
      colStocksBefore: '주식(이전)',
      colStocksNow: '주식(현재)',
      saidHappened: '평균 예상 → 실제, %',
      missNote:
        '✕는 10%p 넘게 빗나간 구간입니다. *는 주 수가 적어 판정하지 않은 구간입니다.',
      limits:
        '3배, 5배, 10배, 20배로 1일과 7일 보유를 검증했습니다. 주식(현재)은 32주만 검증해 기간이 짧습니다. 미국 공휴일, 수수료, 거래소 장애는 반영하지 않았습니다.',
      link: '전체 방법과 모든 표, 데이터 보기',
    },
    shareCard: {
      volatilityLine: (volPct, dateKst, isOld) =>
        `30일 변동성 ${volPct}, ${dateKst} 측정${isOld ? ' (지난 값)' : ''}`,
      basis: {
        tested: '실제 과거 가격으로 검증한 방법',
        whatIf: '가정한 변동성, 검증 안 함',
        oldVolatility: '지난 변동성, 지금 시장과 다를 수 있음',
        entryMargin: '0.5/L 유지증거금, 검증에 없던 설정',
        noFunding: '펀딩 제외, 검증 조건과 다름',
      },
      sizingLabel: '포지션 크기 (2026-12-18 변동폭)',
      stopSize: '손실 한도 기준 크기',
      stopDistance: '손절 거리',
      colVenue: '거래소',
      colFunding: '펀딩 APR',
      colLiqDist: '청산 거리',
      lowestTag: '실시간 최저',
      highestTag: '실시간 최고',
      notListed: '미상장',
      maxPrefix: '최대',
      trapChip: '0.5/L 함정',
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
