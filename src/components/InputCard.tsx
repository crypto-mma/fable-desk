import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { ASSETS, type AssetId, type Direction } from '../data/markets';
import type { CopyDict } from '../lib/i18n';
import { VOLATILITY_CHOICES, type VolatilityChoice } from '../lib/odds';
import { MAX_CAPITAL_USD, readAmount, readTypedAmount, sanitizeCapital } from '../lib/urlState';

interface InputCardProps {
  asset: AssetId;
  direction: Direction;
  capitalUsd: number;
  leverage: number;
  riskPct: number;
  variationalTrap: boolean;
  variationalSafeLiqDistancePct: number | null;
  variationalTrapLiqDistancePct: number | null;
  entryPriceUsd: number | null;
  riskBudgetUsd: number;
  impliedLeverage: number;
  /** Maintenance margin behind the headline chance, as a decimal. */
  refMm: number;
  volChoice: VolatilityChoice;
  /** Measured yearly volatility as a decimal, null while it loads. */
  annualVol: number | null;
  includeFunding: boolean;
  refFundingAprPct: number | null;
  copy: CopyDict;
  onAssetChange: (asset: AssetId) => void;
  onDirectionChange: (dir: Direction) => void;
  onCapitalChange: (capital: number) => void;
  onLeverageChange: (lev: number) => void;
  onRiskPctChange: (risk: number) => void;
  onVariationalTrapToggle: () => void;
  onEntryPriceChange: (price: number | null) => void;
  onVolChoiceChange: (choice: VolatilityChoice) => void;
  onIncludeFundingToggle: () => void;
}

type Tab = 'leverage' | 'risk';

/** Puts each label where the slider's thumb stands at that value. The thumb is 22px wide. */
function SliderLabels({
  min,
  max,
  values,
  unit,
}: {
  min: number;
  max: number;
  values: number[];
  unit: string;
}) {
  return (
    <div className="relative h-4 text-[12px] leading-4 font-medium text-secondary tabular-nums">
      {values.map((value) => {
        const at = (value - min) / (max - min);
        return (
          <span
            key={value}
            data-slider-label={value}
            className="absolute -translate-x-1/2"
            style={{ left: `calc(11px + (100% - 22px) * ${at.toFixed(4)})` }}
          >
            {value}
            {unit}
          </span>
        );
      })}
    </div>
  );
}

export function InputCard({
  asset,
  direction,
  capitalUsd,
  leverage,
  riskPct,
  variationalTrap,
  variationalSafeLiqDistancePct,
  variationalTrapLiqDistancePct,
  entryPriceUsd,
  riskBudgetUsd,
  impliedLeverage,
  refMm,
  volChoice,
  annualVol,
  includeFunding,
  refFundingAprPct,
  copy,
  onAssetChange,
  onDirectionChange,
  onCapitalChange,
  onLeverageChange,
  onRiskPctChange,
  onVariationalTrapToggle,
  onEntryPriceChange,
  onVolChoiceChange,
  onIncludeFundingToggle,
}: InputCardProps) {
  const [activeTab, setActiveTab] = useState<Tab>('leverage');
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ leverage: null, risk: null });
  const [capitalText, setCapitalText] = useState<string>(
    capitalUsd.toLocaleString('en-US'),
  );
  const [isFocused, setIsFocused] = useState(false);
  const [capitalUnreadable, setCapitalUnreadable] = useState(false);
  /** The commas in the field were written by this page, not typed. */
  const ownCommas = useRef(true);
  const [entryPriceText, setEntryPriceText] = useState<string>(
    entryPriceUsd !== null ? String(entryPriceUsd) : '',
  );
  const [advancedOpen, setAdvancedOpen] = useState<boolean>(variationalTrap);

  useEffect(() => {
    // An amount that cannot be read stays in the field next to the hint.
    if (!isFocused && !capitalUnreadable) {
      setCapitalText(capitalUsd.toLocaleString('en-US'));
      ownCommas.current = true;
    }
  }, [capitalUsd, isFocused, capitalUnreadable]);

  useEffect(() => {
    if (variationalTrap) {
      setAdvancedOpen(true);
    }
  }, [variationalTrap]);

  const handleCapitalText = (raw: string) => {
    const commas = (text: string) => text.split(',').length;
    if (commas(raw) > commas(capitalText)) ownCommas.current = false;
    setCapitalText(raw);
    const amount = readTypedAmount(raw, ownCommas.current);
    setCapitalUnreadable(amount === null);
    if (amount !== 'unfinished') onCapitalChange(sanitizeCapital(amount ?? 0));
  };

  const handleTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next: Tab = activeTab === 'leverage' ? 'risk' : 'leverage';
    setActiveTab(next);
    tabRefs.current[next]?.focus();
  };

  const fundingApr = refFundingAprPct ?? 0;
  const formattedFundingApr = `${fundingApr >= 0 ? '+' : ''}${fundingApr.toFixed(1)}%`;
  const formattedMm = `${(refMm * 100).toFixed(1)}%`;
  const maxLeverageMmEnabled = !variationalTrap;
  const showTrapDelta =
    variationalSafeLiqDistancePct !== null &&
    variationalTrapLiqDistancePct !== null &&
    Math.abs(variationalSafeLiqDistancePct - variationalTrapLiqDistancePct) >
      0.05;

  return (
    <section className="card-surface p-5 sm:p-6 flex flex-col gap-6">
      {/* 1. 4-Asset Segmented Chips */}
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold text-secondary">
          {copy.assetLabel}
        </span>
        <div
          role="group"
          aria-label={copy.assetLabel}
          className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-canvas"
        >
          {ASSETS.map((item) => {
            const active = item === asset;
            return (
              <button
                key={item}
                type="button"
                data-asset={item}
                aria-pressed={active}
                onClick={() => onAssetChange(item)}
                className={
                  active
                    ? 'py-2 rounded-lg text-[14px] font-semibold bg-accent text-white transition-colors'
                    : 'py-2 rounded-lg text-[14px] font-semibold text-secondary hover:text-ink transition-colors'
                }
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Direction Chips (Neutral ONLY, never red/green) */}
      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold text-secondary">
          {copy.directionLabel}
        </span>
        <div
          role="group"
          aria-label={copy.directionLabel}
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-canvas"
        >
          {(['LONG', 'SHORT'] as const).map((dir) => {
            const active = dir === direction;
            return (
              <button
                key={dir}
                type="button"
                data-dir={dir}
                aria-pressed={active}
                onClick={() => onDirectionChange(dir)}
                className={
                  active
                    ? 'py-2 rounded-lg text-[14px] font-semibold bg-card text-ink border border-divider transition-colors'
                    : 'py-2 rounded-lg text-[14px] font-semibold text-secondary hover:text-ink border border-transparent transition-colors'
                }
              >
                {copy.directionNames[dir]}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Position Capital (USD) */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="capital-input"
          className="text-[13px] font-semibold text-secondary"
        >
          {copy.capitalLabel}
        </label>
        <div className="flex items-center px-4 py-3 rounded-xl border border-divider bg-card focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
          <span className="text-[36px] sm:text-[40px] leading-none font-bold text-secondary mr-2 select-none tabular-nums">
            $
          </span>
          <input
            id="capital-input"
            type="text"
            inputMode="numeric"
            aria-label={copy.capitalLabel}
            value={capitalText}
            onFocus={() => {
              setIsFocused(true);
              // Rewriting the text here would drop the browser's select-all on Tab.
              if (capitalUsd === 0 && !capitalUnreadable) setCapitalText('');
            }}
            onChange={(e) => handleCapitalText(e.target.value)}
            onBlur={() => {
              setIsFocused(false);
              if (readTypedAmount(capitalText, ownCommas.current) === 'unfinished') {
                setCapitalUnreadable(true);
                onCapitalChange(0);
              }
            }}
            aria-invalid={capitalUnreadable}
            aria-describedby="capital-hint"
            className="w-full min-w-0 bg-transparent border-none p-0 text-[36px] sm:text-[40px] leading-none font-bold tracking-tight text-ink tabular-nums focus:outline-none focus:ring-0"
          />
        </div>
        {(capitalUsd === 0 || capitalUsd === MAX_CAPITAL_USD) && (
          <p
            id="capital-hint"
            data-testid="capital-hint"
            className={`text-[12px] leading-4 ${capitalUnreadable ? 'font-semibold risk-caution-text' : 'text-[#4E5968]'}`}
          >
            {capitalUnreadable
              ? copy.amountUnreadable
              : capitalUsd === 0
                ? copy.capitalZeroHint
                : copy.capitalLimitHint}
          </p>
        )}
      </div>

      {/* 4. Tab Toggle: Leverage vs Risk % */}
      <div className="flex flex-col gap-4">
        <div
          role="tablist"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-canvas"
        >
          <button
            type="button"
            role="tab"
            ref={(el) => {
              tabRefs.current.leverage = el;
            }}
            aria-selected={activeTab === 'leverage'}
            tabIndex={activeTab === 'leverage' ? 0 : -1}
            onClick={() => setActiveTab('leverage')}
            onKeyDown={handleTabKey}
            className={
              activeTab === 'leverage'
                ? 'py-2 rounded-lg text-[14px] font-semibold bg-accent text-white transition-colors'
                : 'py-2 rounded-lg text-[14px] font-semibold text-secondary hover:text-ink transition-colors'
            }
          >
            {copy.tabLeverage}
          </button>
          <button
            type="button"
            role="tab"
            ref={(el) => {
              tabRefs.current.risk = el;
            }}
            aria-selected={activeTab === 'risk'}
            tabIndex={activeTab === 'risk' ? 0 : -1}
            onClick={() => setActiveTab('risk')}
            onKeyDown={handleTabKey}
            className={
              activeTab === 'risk'
                ? 'py-2 rounded-lg text-[14px] font-semibold bg-accent text-white transition-colors'
                : 'py-2 rounded-lg text-[14px] font-semibold text-secondary hover:text-ink transition-colors'
            }
          >
            {copy.tabRisk}
          </button>
        </div>

        {activeTab === 'leverage' ? (
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] font-semibold text-secondary">
                {copy.selectedLeverage}
              </span>
              <span
                data-testid="leverage-readout"
                className="text-[32px] leading-10 font-bold tracking-tight text-ink tabular-nums"
              >
                {leverage}x
              </span>
            </div>
            <input
              type="range"
              aria-label={copy.selectedLeverage}
              min={1}
              max={20}
              step={1}
              value={leverage}
              onChange={(e) => onLeverageChange(Number(e.target.value))}
              className="fable-slider my-1.5"
            />
            <SliderLabels min={1} max={20} values={[1, 5, 10, 20]} unit="x" />
          </div>
        ) : (
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] font-semibold text-secondary">
                {copy.perTradeRisk}
              </span>
              <span
                data-testid="risk-readout"
                className="text-[32px] leading-10 font-bold tracking-tight text-ink tabular-nums"
              >
                {riskPct}%
              </span>
            </div>
            <input
              type="range"
              aria-label={copy.perTradeRisk}
              min={1}
              max={8}
              step={0.5}
              value={riskPct}
              onChange={(e) => onRiskPctChange(Number(e.target.value))}
              className="fable-slider my-1.5"
            />
            <SliderLabels min={1} max={8} values={[1, 2, 5, 8]} unit="%" />
            <p className="text-[12px] leading-4 text-[#4E5968] tabular-nums pt-0.5">
              {copy.riskBudgetCaption(
                `$${Math.round(riskBudgetUsd).toLocaleString('en-US')}`,
                impliedLeverage.toFixed(2),
              )}
            </p>
          </div>
        )}
      </div>

      {/* Collapsible Advanced Options (Variational MM toggle + optional Entry Price) */}
      <details
        data-testid="advanced-options"
        open={advancedOpen}
        onToggle={(e) => setAdvancedOpen(e.currentTarget.open)}
        className="pt-4 border-t border-divider group"
      >
        <summary className="list-none cursor-pointer flex items-center justify-between gap-2 text-[13px] font-semibold text-secondary hover:text-ink transition-colors select-none">
          <span className="inline-flex items-center gap-2">
            <span>{copy.advancedOptionsLabel}</span>
            {variationalTrap && (
              <span className="px-2 py-0.5 rounded-full bg-risk-caution/10 text-risk-caution text-[11px] font-semibold leading-4">
                {copy.advancedTrapActiveChip}
              </span>
            )}
          </span>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="transition-transform group-open:rotate-180 text-secondary"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </summary>

        <div className="pt-4 flex flex-col gap-4">
          {/* ON: the tested maintenance margin. OFF: half of the starting margin, 0.5 / leverage */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[13px] font-semibold text-ink">
                {copy.variationalMaxMmLabel}
              </span>
              <p
                className={
                  variationalTrap
                    ? 'text-[12px] leading-[18px] text-risk-caution font-medium'
                    : 'text-[12px] leading-[18px] text-[#4E5968]'
                }
              >
                {variationalTrap
                  ? copy.marginDescHalf(formattedMm, leverage)
                  : copy.marginDescTested(formattedMm)}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              data-testid="variational-mm-switch"
              aria-checked={maxLeverageMmEnabled}
              aria-label={copy.variationalMaxMmLabel}
              onClick={onVariationalTrapToggle}
              className={
                maxLeverageMmEnabled
                  ? 'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full bg-accent transition-colors focus:outline-none focus:ring-2 focus:ring-accent/30'
                  : 'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full bg-canvas border border-divider transition-colors focus:outline-none focus:ring-2 focus:ring-accent/30'
              }
            >
              <span
                className={
                  maxLeverageMmEnabled
                    ? 'inline-block h-5 w-5 translate-x-5 rounded-full bg-card transition-transform'
                    : 'inline-block h-5 w-5 translate-x-0.5 rounded-full bg-card border border-divider transition-transform'
                }
              />
            </button>
          </div>

          {showTrapDelta && (
            <p
              data-testid="variational-trap-impact"
              className="px-3 py-2 rounded-lg bg-[#F5F7FA] text-[12px] leading-[18px] text-[#4E5968] tabular-nums"
            >
              {copy.variationalTrapCaption(
                `${variationalSafeLiqDistancePct!.toFixed(1)}%`,
                `${variationalTrapLiqDistancePct!.toFixed(1)}%`,
              )}
            </p>
          )}

          {/* Measured volatility, or a what-if multiple of it */}
          <div className="flex flex-col gap-2 pt-3 border-t border-divider/70">
            <span className="text-[12px] font-semibold text-secondary">
              {copy.volChoiceLabel}
            </span>
            <div
              role="group"
              aria-label={copy.volChoiceLabel}
              className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-canvas"
            >
              {(Object.keys(VOLATILITY_CHOICES) as VolatilityChoice[]).map((id) => {
                const active = volChoice === id;
                return (
                  <button
                    key={id}
                    type="button"
                    data-vol-choice={id}
                    aria-pressed={active}
                    onClick={() => onVolChoiceChange(id)}
                    className={
                      active
                        ? 'py-1.5 px-2 rounded-lg text-[12px] font-semibold bg-accent text-white transition-colors whitespace-nowrap'
                        : 'py-1.5 px-2 rounded-lg text-[12px] font-semibold text-secondary hover:text-ink transition-colors whitespace-nowrap'
                    }
                  >
                    {copy.volChoices[id]}
                  </button>
                );
              })}
            </div>
            {annualVol !== null && (
              <p
                data-testid="vol-choice-note"
                className="text-[12px] leading-[18px] text-[#4E5968] tabular-nums"
              >
                {(volChoice === 'measured'
                  ? copy.volChoiceMeasured
                  : copy.volChoiceWhatIf)(
                  `${Math.round(annualVol * VOLATILITY_CHOICES[volChoice] * 100)}%`,
                )}
              </p>
            )}
          </div>

          {/* Include Funding Drag (default ON) */}
          <div className="flex items-start justify-between gap-4 pt-3 border-t border-divider/70">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[13px] font-semibold text-ink">
                {copy.fundingDragLabel}
              </span>
              <p className="text-[12px] leading-[18px] text-[#4E5968] tabular-nums">
                {includeFunding
                  ? refFundingAprPct === null
                    ? copy.fundingDragDescNoLive
                    : copy.fundingDragDescOn(formattedFundingApr, direction)
                  : copy.fundingDragDescOff}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              data-testid="funding-drag-switch"
              aria-checked={includeFunding}
              aria-label={copy.fundingDragLabel}
              onClick={onIncludeFundingToggle}
              className={
                includeFunding
                  ? 'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full bg-accent transition-colors focus:outline-none focus:ring-2 focus:ring-accent/30'
                  : 'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full bg-canvas border border-divider transition-colors focus:outline-none focus:ring-2 focus:ring-accent/30'
              }
            >
              <span
                className={
                  includeFunding
                    ? 'inline-block h-5 w-5 translate-x-5 rounded-full bg-card transition-transform'
                    : 'inline-block h-5 w-5 translate-x-0.5 rounded-full bg-card border border-divider transition-transform'
                }
              />
            </button>
          </div>

          {/* Optional Entry Price for exact Stop Price calculation */}
          <div className="flex flex-col gap-1.5 pt-3 border-t border-divider/70">
            <label
              htmlFor="entry-price-input"
              className="text-[12px] font-semibold text-secondary"
            >
              {copy.entryPriceLabel}
            </label>
            <div className="flex items-center px-3 py-2 rounded-lg border border-divider bg-card focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15">
              <span className="text-[14px] font-semibold text-secondary mr-1.5 select-none">
                $
              </span>
              <input
                id="entry-price-input"
                type="text"
                inputMode="decimal"
                placeholder={copy.entryPricePlaceholder}
                value={entryPriceText}
                onChange={(e) => {
                  const raw = e.target.value;
                  setEntryPriceText(raw);
                  onEntryPriceChange(readAmount(raw) || null);
                }}
                className="w-full min-w-0 bg-transparent border-none p-0 text-[14px] font-medium text-ink tabular-nums focus:outline-none focus:ring-0"
              />
            </div>
            <p className="text-[12px] leading-4 text-[#4E5968]">
              {entryPriceText.trim() !== '' && readAmount(entryPriceText) === null
                ? copy.amountUnreadable
                : copy.entryPriceHint}
            </p>
          </div>
        </div>
      </details>
    </section>
  );
}
