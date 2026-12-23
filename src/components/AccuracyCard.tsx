import calibration from '../data/calibration.json';
import { GITHUB_REPO_URL } from '../data/markets';
import type { CopyDict } from '../lib/i18n';

interface Group {
  said: number;
  happened: number;
  miss: boolean;
  judged: boolean;
}

interface HoldGroup {
  from: number;
  said: number;
  happened: number;
  enough: boolean;
  low: boolean;
}

const count = (n: number) => n.toLocaleString('en-US');
const whole = (pct: number) => `${Math.round(pct)}%`;
const oneDecimal = (group: HoldGroup) => `${group.happened.toFixed(1)}%`;
const { byHold } = calibration;
/** The rows that replace a single 0-10% row, which hid how low these chances were. */
const LOW_ROWS = ([1, 7] as const).flatMap((days) => [0, 1, 5].map((from) => ({ days, from })));
const holdGroup = (kind: keyof typeof byHold, days: 1 | 7, from: number): HoldGroup =>
  byHold[kind][days].find((group) => group.from === from)!;

function GroupCell({ group }: { group: Group }) {
  const isMiss = group.miss && group.judged;
  return (
    <td
      className={`py-1.5 pl-1.5 text-right whitespace-nowrap ${isMiss ? 'font-semibold risk-high-text' : 'text-ink'}`}
    >
      {isMiss && '✕ '}
      {Math.round(group.said)} → {Math.round(group.happened)}
      {!group.judged && '*'}
    </td>
  );
}

function LowCell({ group }: { group: HoldGroup }) {
  return (
    <td
      className={`py-1.5 pl-1.5 text-right whitespace-nowrap ${group.enough && group.low ? 'font-semibold risk-caution-text' : 'text-ink'}`}
    >
      {group.enough ? (
        <>
          {group.low && '▲ '}
          {group.said.toFixed(1)} → {group.happened.toFixed(1)}
        </>
      ) : (
        '-'
      )}
    </td>
  );
}

export function AccuracyCard({ copy }: { copy: CopyDict }) {
  const { crypto, stocksBefore, stocksNow, nvda10to19, crypto20d, crypto60d, oldPage } =
    calibration;
  const text = copy.accuracy;

  const findings: [string, string][] = [
    [text.cryptoHead, text.crypto(count(crypto.said), count(crypto.happened))],
    [
      text.stocksHead,
      text.stocks(
        count(stocksBefore.said),
        count(stocksBefore.happened),
        stocksNow.samples,
        count(stocksNow.said),
        count(stocksNow.happened),
        {
          said: whole(nvda10to19.said),
          happened: whole(nvda10to19.happened),
          positions: nvda10to19.positions,
        },
      ),
    ],
    [
      text.oldPageHead,
      text.oldPage(
        oldPage.crypto.missed,
        oldPage.crypto.judged,
        oldPage.stocks.missed,
        oldPage.stocks.judged,
      ),
    ],
    [
      text.lowHead,
      text.low({
        cryptoWeekUnder1: oneDecimal(holdGroup('crypto', 7, 0)),
        cryptoWeek5to9: oneDecimal(holdGroup('crypto', 7, 5)),
        stocksDay5to9: oneDecimal(holdGroup('stocksNow', 1, 5)),
        stocksDay10to19: oneDecimal(holdGroup('stocksNow', 1, 10)),
        cryptoDay80to89: whole(holdGroup('crypto', 1, 80).happened),
      }),
    ],
    [
      text.longHead,
      text.long(
        whole(crypto20d.groups[0].said),
        whole(crypto20d.groups[0].happened),
        whole(crypto60d.groups[1].said),
        whole(crypto60d.groups[1].happened),
      ),
    ],
    [text.formulaHead, text.formula],
  ];

  return (
    <section
      id="accuracy"
      data-testid="accuracy-card"
      className="card-surface p-5 sm:p-6 flex flex-col gap-4 scroll-mt-4"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-[17px] leading-6 font-semibold tracking-tight text-ink">
          {text.title}
        </h2>
        <p className="text-[14px] leading-5 text-[#4E5968]">
          {text.intro(count(crypto.positions + stocksBefore.positions))}
        </p>
      </div>

      <ul className="flex flex-col gap-2 text-[14px] leading-[21px] text-[#4E5968]">
        {findings.map(([head, body]) => (
          <li key={head}>
            <span className="font-semibold text-ink">{head}</span> {body}
          </li>
        ))}
      </ul>

      <table className="w-full border-collapse text-[12px] leading-4 tabular-nums">
        <caption className="pb-2 text-left text-[#4E5968]">
          <span className="font-semibold text-ink">{text.tableCaption}</span>{' '}
          ({text.saidHappened})
        </caption>
        <thead>
          <tr className="border-b border-divider text-[#4E5968] align-bottom">
            <th className="py-1.5 text-left font-semibold">{text.colGroup}</th>
            <th className="py-1.5 pl-1.5 text-right font-semibold">{text.colCrypto}</th>
            <th className="py-1.5 pl-1.5 text-right font-semibold">
              {text.colStocksBefore}
            </th>
            <th className="py-1.5 pl-1.5 text-right font-semibold">
              {text.colStocksNow}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-divider">
          {LOW_ROWS.map(({ days, from }) => (
            <tr key={`${days}-${from}`} data-low-row={`${days}-${from}`}>
              <th className="py-1.5 text-left font-medium text-[#4E5968] whitespace-nowrap">
                {text.splitLabel(days, from === 0 ? text.under1 : from === 1 ? '1-4%' : '5-9%')}
              </th>
              <LowCell group={holdGroup('crypto', days, from)} />
              <LowCell group={holdGroup('stocksBefore', days, from)} />
              <LowCell group={holdGroup('stocksNow', days, from)} />
            </tr>
          ))}
          {crypto.groups.slice(1).map((group, i) => (
            <tr key={group.said}>
              <th className="py-1.5 text-left font-medium text-[#4E5968] whitespace-nowrap">
                {i * 10 + 10}-{i * 10 + (i === 8 ? 20 : 19)}%
              </th>
              <GroupCell group={group} />
              <GroupCell group={stocksBefore.groups[i + 1]} />
              <GroupCell group={stocksNow.groups[i + 1]} />
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-col gap-1 pt-2 border-t border-divider text-[12px] leading-[18px] text-[#4E5968]">
        <p>{text.splitNote}</p>
        <p>{text.missNote}</p>
        <p>{text.limits}</p>
        <p>{text.dataCredit}</p>
        <a
          href={`${GITHUB_REPO_URL}/blob/main/research/calibration/REPORT.md`}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="accuracy-link"
          className="pt-1 text-[13px] font-semibold text-accent hover:opacity-80 transition-opacity"
        >
          {text.link}
        </a>
      </div>
    </section>
  );
}
