import type { AssetId, Direction, Lang } from '../data/markets';
import type {
  CalendarGap,
  ChanceNote,
  HoldDays,
  OddsBasis,
  PrintedChance,
  VolatilityChoice,
} from './odds';

export interface CopyDict {
  subtitle: string;
  noWalletBadge: string;
  openSourceBadge: string;
  assetLabel: string;
  directionLabel: string;
  directionNames: Record<Direction, string>;
  capitalLabel: string;
  capitalZeroHint: string;
  amountUnreadable: string;
  capitalLimitHint: string;
  tabLeverage: string;
  tabRisk: string;
  selectedLeverage: string;
  perTradeRisk: string;
  riskBudgetCaption: (budgetUsd: string, impliedLev: string) => string;
  advancedOptionsLabel: string;
  advancedTrapActiveChip: string;
  variationalMaxMmLabel: string;
  marginDescTested: (mmPct: string) => string;
  marginDescHalf: (mmPct: string, leverage: number) => string;
  entryPriceLabel: string;
  entryPricePlaceholder: string;
  entryPriceHint: string;
  fundingDragLabel: string;
  fundingDragDescOn: (aprPct: string, direction: Direction) => string;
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
  /** A line break shows only in the venue table on a phone. Elsewhere it is a space. */
  oldReadingAsOf: string;
  venueBasisNote: string;
  sizingBasisNote: string;
  /** "33%", or a range where the test showed that an exact number would be false. */
  chance: (printed: PrintedChance) => string;
  verdictLine: (
    leverage: number,
    asset: AssetId,
    direction: Direction,
    chance: string,
  ) => string;
  within24hLabel: string;
  within7dLabel: string;
  /** The line under each chance. */
  chanceNote: (note: ChanceNote, days: HoldDays) => string;
  /** Under the venue table, whose margins were not tested. */
  venueGapNote: (gap: CalendarGap) => string;
  colourLegend: string;
  /** Names the maintenance margin behind the headline. */
  marginLine: (mmPct: string, isHalfRule: boolean) => string;
  basisNote: Record<OddsBasis, string>;
  /** Shown whenever a range is printed. */
  rangeNote: string;
  fundingInputNote: string;
  basisLink: string;
  volatilityLine: (volPct: string, dateKst: string) => string;
  whatIfLine: (
    usedPct: string,
    factor: number,
    measuredPct: string,
    dateKst: string,
  ) => string;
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
  methodSimilar: string;
  tableTitle: string;
  colVenue: string;
  colFunding: string;
  /** A line break shows only on a phone. */
  colLiqDist: string;
  tagLowestFunding: string;
  tagHighestFunding: string;
  tagNotListed: string;
  tagExceedsMax: (maxLev: number) => string;
  tagMax: (maxLev: number) => string;
  tagTrapActive: string;
  venueOdds: (mmPct: string, within24h: string, within7d: string) => string;
  venueOddsPending: (mmPct: string) => string;
  venueOddsNote: string;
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
  copyFailedLabel: string;
  langToggleLabel: string;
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
      nvda: { said: string; happened: string; positions: number },
    ) => string;
    oldPageHead: string;
    oldPage: (
      btcMissed: number,
      btcGroups: number,
      stocksMissed: number,
      stocksGroups: number,
    ) => string;
    lowHead: string;
    low: (rates: {
      cryptoWeekUnder1: string;
      cryptoWeek5to9: string;
      stocksDay5to9: string;
      stocksDay10to19: string;
      cryptoDay80to89: string;
    }) => string;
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
    under1: string;
    splitLabel: (days: HoldDays, group: string) => string;
    missNote: string;
    splitNote: string;
    limits: string;
    dataCredit: string;
    link: string;
  };
  shareCard: {
    volatilityLine: (volPct: string, dateKst: string, isOld: boolean) => string;
    marginLine: (mmPct: string, isHalfRule: boolean) => string;
    basis: Record<OddsBasis, string>;
    rangeNote: string;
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
    footerRightWithSource: (sourceLine: string) => string;
  };
}

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const dayEn = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8))}`;
const dayKo = (iso: string) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8))}일`;
/** One decimal under 20%, where a whole number would hide the difference. */
const rate = (pct: number) => `${pct < 20 ? pct.toFixed(1) : Math.round(pct)}%`;

/** Which way the calendar pushes a chance that was not tested. A tendency, not a test result. */
function tendencyEn(gap: CalendarGap, days: HoldDays): string {
  switch (gap.kind) {
    case 'holiday': {
      const dates = gap.dates.map(dayEn).join(' and ');
      if (days === 1) {
        return gap.isAllClosed
          ? `On a US market holiday (${dates}) chances tend to come out too high.`
          : `A US market holiday (${dates}) falls in this time.`;
      }
      return gap.dates.length > 1
        ? `With US market holidays inside (${dates}), chances tend to come out too high.`
        : `With a US market holiday inside (${dates}), chances tend to come out slightly high.`;
    }
    case 'unlistedYear':
      return 'We have no US holiday list for this date.';
    case 'fridayHours':
      return 'At this hour chances tend to come out too high.';
    case 'sundayHours':
      return 'At this hour chances tend to come out too low.';
  }
}

function tendencyKo(gap: CalendarGap, days: HoldDays): string {
  switch (gap.kind) {
    case 'holiday': {
      const dates = gap.dates.map(dayKo).join('과 ');
      if (days === 1) {
        return gap.isAllClosed
          ? `미국 휴장일(${dates})에는 실제보다 높게 나오는 편입니다.`
          : `${dates} 미국 휴장일이 끼어 있습니다.`;
      }
      return `${dates} 미국 휴장일이 끼면 ${gap.dates.length > 1 ? '실제보다' : '조금'} 높게 나오는 편입니다.`;
    }
    case 'unlistedYear':
      return '이 날짜의 미국 휴장일 목록이 없습니다.';
    case 'fridayHours':
      return '이 시간대에는 실제보다 높게 나오는 편입니다.';
    case 'sundayHours':
      return '이 시간대에는 실제보다 낮게 나오는 편입니다.';
  }
}

export const COPY: Record<Lang, CopyDict> = {
  en: {
    subtitle: 'See how often a leveraged position gets liquidated, without connecting a wallet',
    noWalletBadge: 'No wallet connect',
    openSourceBadge: 'Open source',
    assetLabel: 'Asset',
    directionLabel: 'Direction',
    directionNames: { LONG: 'LONG', SHORT: 'SHORT' },
    capitalLabel: 'Position Capital (USD)',
    capitalZeroHint: 'Enter capital above $0 to compute a position size.',
    amountUnreadable: 'This amount cannot be read. Type it like 2500 or 2,500.',
    capitalLimitHint: 'The largest amount here is $100,000,000, so that is what is used.',
    tabLeverage: 'Leverage',
    tabRisk: 'Risk %',
    selectedLeverage: 'Selected Leverage',
    perTradeRisk: 'Loss Limit per Trade',
    riskBudgetCaption: (budgetUsd, impliedLev) =>
      `Loss limit ${budgetUsd} (position size ${impliedLev}x your capital)`,
    advancedOptionsLabel: 'Advanced options',
    advancedTrapActiveChip: 'Half-margin rule on',
    variationalMaxMmLabel: 'Maintenance margin as tested',
    marginDescTested: (mmPct) => `ON (default): ${mmPct}, the margin used in the test.`,
    marginDescHalf: (mmPct, lev) =>
      `OFF: ${mmPct}, half of your starting margin at ${lev}x. Variational can apply this rule. You are liquidated earlier, so the chance on this page goes up. Not tested.`,
    entryPriceLabel: 'Entry Price (optional, USD)',
    entryPricePlaceholder: 'e.g. 100',
    entryPriceHint: 'Optional: computes an exact stop price from your entry.',
    fundingDragLabel: 'Include funding',
    fundingDragDescOn: (aprPct, direction) =>
      `ON (default): includes the ${direction === 'LONG' ? 'lowest' : 'highest'} live rate (${aprPct} a year).`,
    fundingDragDescOff: 'OFF: price moves only, no funding.',
    fundingDragDescNoLive:
      'No live funding rate right now, so funding is left out.',
    mcEngineBadge: (ms) => `10,000 simulated price paths in ${ms}ms`,
    mcLoading: 'Loading fresh prices...',
    mcError: 'The calculation could not start. Reload the page to try again.',
    mcTailLossNote:
      'On liquidation you lose all the money you put into this position.',
    refreshBtn: 'Refresh',
    refreshingBtn: 'Refreshing...',
    updatedAtKst: (hhmm) => `Updated ${hhmm} KST`,
    snapshotAtShort: 'Snapshot 2026-12-18',
    badgeLive: 'Live',
    badgeStale: 'Minutes old',
    badgeSnapshot: 'Old reading',
    badgeOutlier: 'Unusual',
    oldReadingAsOf: 'old, from\n2026-12-18',
    venueBasisNote:
      'Max leverage and liquidation distance use venue rules saved on 2026-12-18. Only live funding rates are compared.',
    sizingBasisNote:
      'The stop distance uses price swings saved on 2026-12-18, not the current market. This is arithmetic, not a suggested size.',
    chance: ({ from, to }) =>
      from === to
        ? `${from}%`
        : from === 0
          ? `under ${to}%`
          : to === 100
            ? `over ${from}%`
            : `${from} to ${to}%`,
    verdictLine: (lev, asset, dir, chance) =>
      `${lev}x ${asset} ${dir}: ${chance} chance of liquidation within 7 days`,
    within24hLabel: 'Next 24 hours',
    within7dLabel: 'Next 7 days',
    chanceNote: (note, days) => {
      switch (note.kind) {
        case 'rate':
          return `In our test, ${rate(note.happenedPct)} of similar ${
            {
              coins: 'positions in 10 coins',
              pageStocks: 'NVDA, MU and SOXL positions',
              stocks: 'positions in 10 stocks and ETFs',
            }[note.of]
          } were liquidated.`;
        case 'few':
          return 'Our test had too few similar positions to give a rate.';
        case 'untested':
          return `Not tested with these settings.${note.gap ? ` ${tendencyEn(note.gap, days)}` : ''}`;
        case 'holiday': {
          const dates = note.dates.map(dayEn).join(' and ');
          if (days === 1) {
            return note.isAllClosed
              ? `US market holiday (${dates}): this number is too high.`
              : `US market holiday (${dates}) in this time: this number is not tested.`;
          }
          return note.dates.length > 1
            ? `US market holidays inside (${dates}): this number may be too high.`
            : `US market holiday inside (${dates}): this number may be slightly high.`;
        }
        case 'unlistedYear':
          return 'We have no US holiday list for this date. Not tested.';
        case 'fridayHours':
          return 'Friday 16:00 to 24:00 UTC: this number came out too high in our test.';
        case 'sundayHours':
          return 'Sunday 15:00 to 24:00 UTC: this number came out too low in our test.';
      }
    },
    venueGapNote: (gap) =>
      `The 24-hour chances here were not tested. ${tendencyEn(gap, 1)}`,
    colourLegend: 'Grey: under 10%. Orange: up to 30%. Red: over 30%.',
    marginLine: (mmPct, isHalfRule) =>
      isHalfRule
        ? `Uses a maintenance margin of ${mmPct}, half of your starting margin. You are liquidated when what is left of your money falls to this share of the position.`
        : `Uses Lighter's maintenance margin of ${mmPct}: you are liquidated when what is left of your money falls to this share of the position. A venue with a higher one liquidates you earlier, see each venue's own chance below.`,
    basisNote: {
      tested: 'This method was tested against real past prices.',
      whatIf: 'What-if volatility. These chances were not tested.',
      oldVolatility:
        'Fresh prices could not be loaded. These chances use old volatility and may not fit the current market.',
      entryMargin:
        'Uses the half-margin rule, which was not part of the test.',
      noFunding: 'Funding is left out here. The test included it.',
      marked:
        'A number with an orange note under it does not count as tested. The method itself was tested against real past prices.',
    },
    basisLink: 'How accurate is it?',
    rangeNote:
      'A range means that our test showed an exact number would be wrong here. We chose the ranges after seeing the results, so they have not passed a test of their own. A range is wider than a single number, not lower or higher.',
    fundingInputNote:
      "Funding here is one venue's live rate. The test used the average of the 24 hours before.",
    volatilityLine: (volPct, dateKst) =>
      `30-day volatility ${volPct} a year, measured ${dateKst}`,
    whatIfLine: (usedPct, factor, measuredPct, dateKst) =>
      `What if volatility is ${usedPct} a year: ${factor}x the ${measuredPct} measured ${dateKst}`,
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
      'Volatility is how much the price has moved lately: the last 720 hourly prices (30 days) on Lighter, an exchange with a free public price feed.',
    methodStockCalendar: (sharePct) =>
      `Stocks barely move while the market is closed. The next 24 hours carry ${sharePct} of a normal week's movement, measured by weekday. US holidays are not in this calendar.`,
    methodCryptoCalendar: 'Every day is counted the same. In the test, Saturdays were quieter than that.',
    methodShape:
      'Large daily moves come up more often than in a standard bell curve, as in real markets.',
    methodMargin: (mmPct) =>
      `Maintenance margin ${mmPct}: the position is closed when what is left of your money falls to this share of its value.`,
    methodFunding: (aprPct, direction) =>
      `Funding is a fee that long and short holders pay each other. Used here: ${aprPct} a year, the ${direction === 'LONG' ? 'lowest' : 'highest'} live rate.`,
    methodNoFunding: 'Funding, the fee that long and short holders pay each other, is left out.',
    methodSimilar:
      'Similar positions are the ones in our test with the same holding time and a calculated chance in the same group. For BTC we count 10 coins. For stocks we count NVDA, MU and SOXL, and also all 10 stocks and ETFs, and show the higher rate where both groups are large enough.',
    tableTitle: '4-Venue Comparison',
    colVenue: 'Venue',
    colFunding: 'Funding / year',
    colLiqDist: 'To\nliquidation',
    tagLowestFunding: 'Lowest live rate',
    tagHighestFunding: 'Highest live rate',
    tagNotListed: 'Not listed',
    tagExceedsMax: (maxLev) => `Max ${maxLev}x`,
    tagMax: (maxLev) => `${maxLev}x max`,
    tagTrapActive: 'Half-margin rule',
    venueOdds: (mmPct, within24h, within7d) =>
      `Margin ${mmPct}: ${within24h} in 24 hours, ${within7d} in 7 days`,
    venueOddsPending: (mmPct) => `Margin ${mmPct}`,
    venueOddsNote:
      "Each chance uses that venue's own maintenance margin and live funding rate, or the rate used above if it has none. Only Lighter's margin was tested. The order is fixed and is not a ranking.",
    negativeFundingLong: 'Longs receive',
    negativeFundingShort: 'Shorts pay',
    variationalTrapCaption: (safePct, trapPct) =>
      `On Variational the distance to liquidation drops from ${safePct} to ${trapPct} under the half-margin rule.`,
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
    formulaLine:
      'Stop distance = twice the average hourly price range, but never more than 40% of the distance to liquidation.',
    guardActiveNotice: (baseStop, cappedStop, liqDist) =>
      `The stop was moved closer, from ${baseStop} to ${cappedStop}, so that it comes before liquidation at ${liqDist}.`,
    savePngBtn: 'Save result card (PNG)',
    savingPngBtn: 'Rendering PNG...',
    copyLinkBtn: 'Copy share link',
    copiedLinkBtn: 'Link copied',
    copyFailedLabel: 'The browser did not allow copying. Copy this link by hand:',
    langToggleLabel: 'Switch to Korean',
    trustLineWithSource: (sourceLine) =>
      `${sourceLine} · Model estimate, not financial advice.`,
    footerSummary:
      'Fable Desk · Educational liquidation chance and position size calculator',
    accuracy: {
      title: 'How accurate is this?',
      intro: (positions) =>
        `We replayed ${positions} past positions using only what was known when each one opened, then counted how many were really liquidated.`,
      cryptoHead: 'Crypto passed.',
      crypto: (said, happened) =>
        `10 coins, 2020 to 2026. We said ${said} liquidations and ${happened} happened.`,
      stocksHead: 'Stocks failed, then passed after one fix.',
      stocks: (said, happened, fixedWeeks, fixedSaid, fixedHappened, nvda) =>
        `10 stocks and ETFs, 13 months. We said ${said} and ${happened} happened, because closed markets counted as open. Each weekday now carries its own share of the risk. On ${fixedWeeks} later weeks we said ${fixedSaid} and ${fixedHappened} happened. The first scoring of that fix failed too, because we had read a stock split as a crash. NVDA alone still missed once: where we said ${nvda.said}, ${nvda.happened} of ${nvda.positions} positions were liquidated.`,
      oldPageHead: 'The old version of this page failed.',
      oldPage: (btcMissed, btcGroups, stocksMissed, stocksGroups) =>
        `Its volatility was typed in by hand. ${btcMissed} of ${btcGroups} groups missed for BTC, and ${stocksMissed} of ${stocksGroups} for stocks. Volatility is now measured from prices every hour.`,
      lowHead: 'Low chances were too low, and very high ones too high.',
      low: (r) =>
        `Crypto held for 7 days: ${r.cryptoWeekUnder1} were liquidated where we said under 1%, and ${r.cryptoWeek5to9} where we said 5 to 9%. Stocks held for 24 hours: ${r.stocksDay5to9} where we said 5 to 9%, and ${r.stocksDay10to19} where we said 10 to 19%. Crypto held for 24 hours: ${r.cryptoDay80to89} where we said 80 to 89%. The page now prints ranges for these chances. We chose the ranges after seeing the results, so they are not a passed test.`,
      longHead: '20 and 60 days are gone.',
      long: (said20, happened20, said60, happened60) =>
        `Both failed on crypto. At 20 days the simulation was slightly less accurate than the free formula, and its low chances were too low: we said ${said20} and ${happened20} happened. At 60 days we said ${said60} and ${happened60} happened. Stocks were not tested that far, their history is too short.`,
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
        '✕ marks a miss under the rule we fixed first: more than 10 points off. * marks a group with too few weeks to judge.',
      under1: 'Under 1%',
      splitLabel: (days, group) => `${group}, ${days === 1 ? '24h' : '7d'}`,
      splitNote:
        'The rows under 10% are split by holding time. We made this split after seeing the results, because a single row hid how low these chances were. ▲ marks chances that were clearly too low. A dash means too few positions to say.',
      limits:
        "Tested at 3x, 5x, 10x and 20x with Lighter's margins, for holds of 1 and 7 days. Stocks now were tested on 32 weeks only, which is short. For stocks held 24 hours, US market holidays and starts on Friday from 16:00 or Sunday from 15:00 UTC came out wrong, so the page marks them. Days when the US market closes early are not marked. Fees and exchange outages are not included.",
      dataCredit:
        'Test data: calculated from Binance Vision and Lighter prices, shared under CC BY-NC-SA 4.0.',
      link: 'Full method, every table and the data',
    },
    shareCard: {
      volatilityLine: (volPct, dateKst, isOld) =>
        `30-day volatility ${volPct}, measured ${dateKst}${isOld ? ' (old value)' : ''}`,
      basis: {
        tested: 'Method tested against real past prices',
        whatIf: 'What-if volatility, not tested',
        oldVolatility: 'Old volatility, may not fit the current market',
        entryMargin: 'Half-margin rule, not part of the test',
        noFunding: 'Funding left out, unlike the test',
        marked: 'Numbers with an orange note do not count as tested',
      },
      rangeNote: 'Ranges were chosen after seeing the test results',
      marginLine: (mmPct, isHalfRule) =>
        isHalfRule
          ? `Maintenance margin ${mmPct}, half of the starting margin`
          : `Lighter's maintenance margin, ${mmPct}. A higher one liquidates earlier.`,
      sizingLabel: 'Position size (price swings saved 2026-12-18)',
      stopSize: 'Size at Loss Limit',
      stopDistance: 'Stop Distance',
      colVenue: 'Venue',
      colFunding: 'Funding / year',
      colLiqDist: 'To liquidation',
      lowestTag: 'Lowest live rate',
      highestTag: 'Highest live rate',
      notListed: 'Not listed',
      maxPrefix: 'Max',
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
    directionNames: { LONG: '롱', SHORT: '숏' },
    capitalLabel: '포지션 원금 (USD)',
    capitalZeroHint: '포지션 크기를 계산하려면 $0보다 큰 원금을 입력하세요.',
    amountUnreadable: '읽을 수 없는 금액입니다. 2500 또는 2,500처럼 입력하세요.',
    capitalLimitHint: '입력할 수 있는 최대 금액은 $100,000,000이라 이 금액으로 계산합니다.',
    tabLeverage: '레버리지',
    tabRisk: '리스크 %',
    selectedLeverage: '선택 레버리지',
    perTradeRisk: '트레이드당 손실 한도',
    riskBudgetCaption: (budgetUsd, impliedLev) =>
      `손실 한도 ${budgetUsd} (포지션 크기는 원금의 ${impliedLev}배)`,
    advancedOptionsLabel: '고급 옵션',
    advancedTrapActiveChip: '절반 증거금 규칙 적용',
    variationalMaxMmLabel: '검증에 쓴 유지증거금으로 계산',
    marginDescTested: (mmPct) => `켜짐 (기본값): 검증에 쓴 유지증거금 ${mmPct}로 계산합니다.`,
    marginDescHalf: (mmPct, lev) =>
      `꺼짐: ${lev}배일 때 처음 넣는 증거금의 절반인 ${mmPct}로 계산합니다. Variational이 이렇게 정할 수 있습니다. 더 빨리 청산되므로 이 페이지의 확률이 올라갑니다. 검증하지 않은 설정입니다.`,
    entryPriceLabel: '진입가 (선택, USD)',
    entryPricePlaceholder: '예: 100',
    entryPriceHint: '입력 시 진입가 기준 예상 손절가를 계산합니다.',
    fundingDragLabel: '펀딩 반영',
    fundingDragDescOn: (aprPct, direction) =>
      `켜짐 (기본값): 실시간 펀딩 중 가장 ${direction === 'LONG' ? '낮은' : '높은'} 값(연 ${aprPct})을 반영합니다.`,
    fundingDragDescOff: '꺼짐: 펀딩 없이 가격 변동만 계산합니다.',
    fundingDragDescNoLive:
      '지금은 실시간 펀딩 값이 없어 펀딩을 빼고 계산합니다.',
    mcEngineBadge: (ms) => `가격 경로 10,000개를 ${ms}ms에 계산`,
    mcLoading: '최신 가격을 불러오는 중...',
    mcError: '계산을 시작하지 못했습니다. 페이지를 새로고침해 주세요.',
    mcTailLossNote:
      '청산되면 이 포지션에 넣은 돈을 모두 잃습니다.',
    refreshBtn: '새로고침',
    refreshingBtn: '갱신 중...',
    updatedAtKst: (hhmm) => `업데이트 ${hhmm} KST`,
    snapshotAtShort: '스냅샷 2026-12-18',
    badgeLive: '실시간',
    badgeStale: '몇 분 전',
    badgeSnapshot: '지난 값',
    badgeOutlier: '이상값',
    oldReadingAsOf: '2026-12-18 지난 값',
    venueBasisNote:
      '최대 레버리지와 청산 거리는 2026-12-18에 저장한 거래소 규칙 기준입니다. 펀딩은 실시간 값만 비교합니다.',
    sizingBasisNote:
      '손절 거리는 현재 시장이 아니라 2026-12-18에 저장한 가격 변동폭 기준입니다. 단순 계산값이며 권장 크기가 아닙니다.',
    chance: ({ from, to }) =>
      from === to
        ? `${from}%`
        : from === 0
          ? `${to}% 미만`
          : to === 100
            ? `${from}% 이상`
            : `${from}~${to}%`,
    verdictLine: (lev, asset, dir, chance) =>
      `${asset} ${lev}배 ${dir === 'LONG' ? '롱' : '숏'}: 7일 안에 청산될 확률 ${chance}`,
    within24hLabel: '24시간 안',
    within7dLabel: '7일 안',
    chanceNote: (note, days) => {
      switch (note.kind) {
        case 'rate':
          return `과거 가격으로 검증했을 때 ${
            {
              coins: '코인 10종의',
              pageStocks: 'NVDA, MU, SOXL의',
              stocks: '주식·ETF 10종의',
            }[note.of]
          } 비슷한 포지션 중 ${rate(note.happenedPct)}\u2060가 청산됐습니다.`;
        case 'few':
          return '검증에 비슷한 포지션이 너무 적어 실제 비율은 알 수 없습니다.';
        case 'untested':
          return `이 설정은 검증하지 않았습니다.${note.gap ? ` ${tendencyKo(note.gap, days)}` : ''}`;
        case 'holiday': {
          const dates = note.dates.map(dayKo).join('과 ');
          if (days === 1) {
            return note.isAllClosed
              ? `${dates}은 미국 휴장일이라 실제보다 높게 나온 숫자입니다.`
              : `${dates} 미국 휴장일이 끼어 있어 검증하지 않은 숫자입니다.`;
          }
          return note.dates.length > 1
            ? `${dates} 미국 휴장일이 끼어 있어 실제보다 높게 나왔을 수 있습니다.`
            : `${dates} 미국 휴장일이 끼어 있어 조금 높게 나왔을 수 있습니다.`;
        }
        case 'unlistedYear':
          return '이 날짜의 미국 휴장일 목록이 없습니다. 검증하지 않은 값입니다.';
        case 'fridayHours':
          return '한국시간 토요일 1~9시에는 실제보다 높게 나오는 숫자입니다.';
        case 'sundayHours':
          return '한국시간 월요일 0~9시에는 실제보다 낮게 나오는 숫자입니다.';
      }
    },
    venueGapNote: (gap) =>
      `이 표의 24시간 확률은 검증하지 않았습니다. ${tendencyKo(gap, 1)}`,
    colourLegend: '회색은 10% 미만, 주황은 30%까지, 빨강은 30% 초과입니다.',
    marginLine: (mmPct, isHalfRule) =>
      isHalfRule
        ? `유지증거금 ${mmPct}(처음 넣는 증거금의 절반) 기준입니다. 남은 돈이 포지션 금액의 이 비율까지 줄면 청산됩니다.`
        : `Lighter 거래소의 유지증거금 ${mmPct} 기준입니다. 남은 돈이 포지션 금액의 이 비율까지 줄면 청산된다는 뜻입니다. 이 비율이 더 높은 거래소에서는 더 빨리 청산됩니다. 거래소별 확률은 아래 표에 있습니다.`,
    basisNote: {
      tested: '이 계산 방법은 실제 과거 가격으로 검증했습니다.',
      whatIf: '가정한 변동성입니다. 이 확률은 검증하지 않았습니다.',
      oldVolatility:
        '최신 가격을 불러오지 못했습니다. 지난 변동성으로 계산한 값이라 지금 시장과 다를 수 있습니다.',
      entryMargin: '절반 증거금 규칙으로 계산했습니다. 이 설정은 검증에 넣지 않았습니다.',
      noFunding: '펀딩을 뺀 값입니다. 검증은 펀딩을 넣고 했습니다.',
      marked:
        '주황색 설명이 붙은 숫자는 검증된 값이 아닙니다. 계산 방법 자체는 실제 과거 가격으로 검증했습니다.',
    },
    basisLink: '얼마나 정확한가요?',
    rangeNote:
      '검증에서 숫자 하나로는 맞지 않았던 확률은 범위로 표시합니다. 범위는 결과를 본 뒤에 정했으므로 범위 자체가 검증을 통과한 것은 아닙니다. 범위는 숫자 하나보다 폭이 넓을 뿐, 위험이 더 낮거나 높다는 뜻이 아닙니다.',
    fundingInputNote:
      '펀딩은 한 거래소의 실시간 값입니다. 검증에는 직전 24시간 평균을 썼습니다.',
    volatilityLine: (volPct, dateKst) =>
      `30일 변동성 연 ${volPct}, ${dateKst} 측정`,
    whatIfLine: (usedPct, factor, measuredPct, dateKst) =>
      `변동성을 연 ${usedPct}로 가정: ${dateKst}에 측정한 ${measuredPct}의 ${factor}배`,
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
      '변동성은 최근 가격이 얼마나 크게 움직였는지를 나타냅니다. 무료 공개 시세를 제공하는 거래소 Lighter의 최근 720시간(30일) 가격으로 측정합니다.',
    methodStockCalendar: (sharePct) =>
      `주식은 휴장 중에 거의 움직이지 않습니다. 앞으로 24시간은 평소 일주일 변동의 ${sharePct}를 차지합니다(요일별 측정값). 미국 휴장일은 이 달력에 없습니다.`,
    methodCryptoCalendar: '모든 날을 똑같이 계산합니다. 검증에서 토요일은 이보다 조용했습니다.',
    methodShape:
      '실제 시장처럼, 하루에 크게 움직이는 날이 교과서 분포보다 자주 나오도록 계산합니다.',
    methodMargin: (mmPct) =>
      `유지증거금 ${mmPct}: 남은 돈이 포지션 금액의 이 비율까지 줄면 강제로 청산됩니다.`,
    methodFunding: (aprPct, direction) =>
      `펀딩은 롱과 숏이 서로 주고받는 수수료입니다. 여기서는 실시간 값 중 가장 ${direction === 'LONG' ? '낮은' : '높은'} 연 ${aprPct}를 씁니다.`,
    methodNoFunding: '롱과 숏이 서로 주고받는 수수료인 펀딩은 뺐습니다.',
    methodSimilar:
      '비슷한 포지션이란 검증에서 보유 기간이 같고 계산된 확률이 같은 구간에 든 포지션을 말합니다. BTC는 코인 10종으로 셉니다. 주식은 NVDA, MU, SOXL만으로도 세고 주식·ETF 10종 전체로도 셉니다. 둘 다 수가 충분하면 더 높은 비율을 보여 줍니다.',
    tableTitle: '4개 거래소 비교',
    colVenue: '거래소',
    colFunding: '연 펀딩',
    colLiqDist: '청산 거리',
    tagLowestFunding: '실시간 최저',
    tagHighestFunding: '실시간 최고',
    tagNotListed: '미상장',
    tagExceedsMax: (maxLev) => `최대 ${maxLev}x`,
    tagMax: (maxLev) => `최대 ${maxLev}x`,
    tagTrapActive: '절반 증거금',
    venueOdds: (mmPct, within24h, within7d) =>
      `유지증거금 ${mmPct}: 24시간 ${within24h}, 7일 ${within7d}`,
    venueOddsPending: (mmPct) => `유지증거금 ${mmPct}`,
    venueOddsNote:
      '확률은 거래소마다 자기 유지증거금과 실시간 펀딩으로 계산했고, 실시간 펀딩이 없으면 위 계산에 쓴 값을 넣었습니다. 검증한 것은 Lighter의 유지증거금뿐입니다. 표의 순서는 고정이며 순위가 아닙니다.',
    negativeFundingLong: '롱이 받음',
    negativeFundingShort: '숏이 지불',
    variationalTrapCaption: (safePct, trapPct) =>
      `Variational에서 절반 증거금 규칙이 적용되면 청산 거리가 ${safePct}에서 ${trapPct}로 줄어듭니다.`,
    stopSizingTitle: '손실 한도에 맞춘 포지션 크기',
    sizingVerdictLine: (stopPct, notional, lossUsd, plannedNotional, leverage) =>
      `가격이 ${stopPct} 움직이면 ${notional} 포지션에서 ${lossUsd} 손실이 납니다. 입력한 포지션은 ${leverage}배, ${plannedNotional}입니다.`,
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
    formulaLine:
      '손절 거리 = 평균 1시간 가격 변동폭의 2배. 단, 청산 거리의 40%를 넘지 않습니다.',
    guardActiveNotice: (baseStop, cappedStop, liqDist) =>
      `청산(${liqDist})보다 먼저 손절되도록 손절 거리를 ${baseStop}에서 ${cappedStop}로 줄였습니다.`,
    savePngBtn: '결과 카드 저장 (PNG)',
    savingPngBtn: 'PNG 생성 중...',
    copyLinkBtn: '공유 링크 복사',
    copiedLinkBtn: '링크 복사됨',
    copyFailedLabel: '브라우저가 복사를 막았습니다. 이 링크를 직접 복사하세요.',
    langToggleLabel: '영어로 바꾸기',
    trustLineWithSource: (sourceLine) =>
      `${sourceLine} · 모델 추정치이며 투자 조언이 아닙니다.`,
    footerSummary:
      'Fable Desk · 교육용 청산 확률 및 포지션 크기 계산기',
    accuracy: {
      title: '얼마나 정확한가요?',
      intro: (positions) =>
        `과거 포지션 ${positions}개를 진입 시점에 알 수 있던 정보만으로 계산한 뒤, 실제로 몇 개가 청산됐는지 세어 봤습니다.`,
      cryptoHead: '코인은 통과했습니다.',
      crypto: (said, happened) =>
        `코인 10종, 2020~2026년. 청산 ${said}건을 예상했고 실제로 ${happened}건이 일어났습니다.`,
      stocksHead: '주식은 실패했고, 한 번 고친 뒤 통과했습니다.',
      stocks: (said, happened, fixedWeeks, fixedSaid, fixedHappened, nvda) =>
        `주식과 ETF 10종, 13개월. ${said}건을 예상했지만 실제는 ${happened}건이었습니다. 장이 쉬는 주말도 거래일처럼 계산했기 때문입니다. 이제 요일마다 위험을 다르게 나눕니다. 이후 ${fixedWeeks}주에서는 ${fixedSaid}건을 예상했고 ${fixedHappened}건이 일어났습니다. 고친 방법도 첫 채점에서는 실패했습니다. 주식 분할을 폭락으로 잘못 읽었기 때문입니다. NVDA만 따로 보면 한 구간이 여전히 빗나갔습니다. ${nvda.said}라고 한 포지션 ${nvda.positions}개 중 ${nvda.happened}가 청산됐습니다.`,
      oldPageHead: '이 페이지의 이전 버전은 실패했습니다.',
      oldPage: (btcMissed, btcGroups, stocksMissed, stocksGroups) =>
        `변동성을 손으로 입력해 썼습니다. BTC는 ${btcGroups}개 구간 중 ${btcMissed}개, 주식은 ${stocksGroups}개 중 ${stocksMissed}개가 빗나갔습니다. 지금은 매시간 가격에서 측정합니다.`,
      lowHead: '낮은 확률은 실제보다 낮게, 아주 높은 확률은 높게 나왔습니다.',
      low: (r) =>
        `코인 7일 보유: 1% 미만이라고 한 포지션은 ${r.cryptoWeekUnder1}, 5~9%라고 한 포지션은 ${r.cryptoWeek5to9}가 청산됐습니다. 주식 24시간 보유: 5~9%라고 한 포지션은 ${r.stocksDay5to9}, 10~19%라고 한 포지션은 ${r.stocksDay10to19}가 청산됐습니다. 코인 24시간 보유: 80~89%라고 한 포지션은 ${r.cryptoDay80to89}가 청산됐습니다. 그래서 이런 확률은 범위로 표시합니다. 범위는 결과를 본 뒤에 정한 것이라 검증을 통과한 값이 아닙니다.`,
      longHead: '20일과 60일 확률은 뺐습니다.',
      long: (said20, happened20, said60, happened60) =>
        `코인에서 둘 다 실패했습니다. 20일은 무료 공식보다 조금 덜 정확했고, 낮은 확률이 실제보다 낮게 나왔습니다(예상 ${said20}, 실제 ${happened20}). 60일은 ${said60}라고 했을 때 ${happened60}가 청산됐습니다. 주식은 기록이 짧아 이 기간을 검증하지 못했습니다.`,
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
        '✕는 처음에 정한 기준으로 빗나간 구간(10%p 넘게 차이)입니다. *는 주 수가 적어 판정하지 않은 구간입니다.',
      under1: '1% 미만',
      splitLabel: (days, group) => `${group}, ${days === 1 ? '24시간' : '7일'}`,
      splitNote:
        '10% 미만은 보유 기간별로 나눴습니다. 한 줄로 묶으면 확률이 얼마나 낮게 나왔는지 가려져서, 결과를 본 뒤에 나눈 것입니다. ▲는 실제보다 확실히 낮게 나온 확률, -는 포지션이 너무 적어 말할 수 없는 구간입니다.',
      limits:
        '3배, 5배, 10배, 20배와 Lighter의 유지증거금으로 1일과 7일 보유를 검증했습니다. 주식(현재)은 32주만 검증해 기간이 짧습니다. 주식을 24시간 보유할 때 미국 휴장일, 그리고 한국시간 토요일 1~9시와 월요일 0~9시에 시작한 경우는 잘 맞지 않아 페이지에 따로 표시합니다. 미국 증시가 일찍 닫는 날은 표시하지 않습니다. 수수료와 거래소 장애는 반영하지 않았습니다.',
      dataCredit:
        '검증 데이터: Binance Vision과 Lighter의 가격으로 계산했으며 CC BY-NC-SA 4.0으로 공개합니다.',
      link: '전체 방법과 모든 표, 데이터 보기',
    },
    shareCard: {
      volatilityLine: (volPct, dateKst, isOld) =>
        `30일 변동성 ${volPct}, ${dateKst} 측정${isOld ? ' (지난 값)' : ''}`,
      basis: {
        tested: '실제 과거 가격으로 검증한 방법',
        whatIf: '가정한 변동성, 검증 안 함',
        oldVolatility: '지난 변동성, 지금 시장과 다를 수 있음',
        entryMargin: '절반 증거금 규칙, 검증에 없던 설정',
        noFunding: '펀딩 제외, 검증 조건과 다름',
        marked: '주황색 설명이 붙은 숫자는 검증된 값이 아님',
      },
      rangeNote: '범위는 검증 결과를 본 뒤에 정함',
      marginLine: (mmPct, isHalfRule) =>
        isHalfRule
          ? `유지증거금 ${mmPct}(처음 넣는 증거금의 절반) 기준`
          : `Lighter 유지증거금 ${mmPct} 기준. 더 높은 거래소는 더 빨리 청산됩니다.`,
      sizingLabel: '포지션 크기 (2026-12-18 변동폭)',
      stopSize: '손실 한도 기준 크기',
      stopDistance: '손절 거리',
      colVenue: '거래소',
      colFunding: '연 펀딩',
      colLiqDist: '청산 거리',
      lowestTag: '실시간 최저',
      highestTag: '실시간 최고',
      notListed: '미상장',
      maxPrefix: '최대',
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
