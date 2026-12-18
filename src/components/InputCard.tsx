import { useEffect, useState } from 'react';
import {
  ASSETS,
  type AssetId,
  type Direction,
  MARKET_DATA,
} from '../data/markets';
import type { CopyDict } from '../lib/i18n';
import { sanitizeCapital } from '../lib/urlState';

interface InputCardProps {
  asset: AssetId;
  direction: Direction;
  capitalUsd: number;
  leverage: number;
  riskPct: number;
  variationalTrap: boolean;
  riskBudgetUsd: number;
  impliedLeverage: number;
  lang: 'en' | 'ko';
  copy: CopyDict;
  onAssetChange: (asset: AssetId) => void;
  onDirectionChange: (dir: Direction) => void;
  onCapitalChange: (capital: number) => void;
  onLeverageChange: (lev: number) => void;
  onRiskPctChange: (risk: number) => void;
  onVariationalTrapToggle: () => void;
}

export function InputCard({
  asset,
  direction,
  capitalUsd,
  leverage,
  riskPct,
  variationalTrap,
  riskBudgetUsd,
  impliedLeverage,
  lang,
  copy,
  onAssetChange,
  onDirectionChange,
  onCapitalChange,
  onLeverageChange,
  onRiskPctChange,
  onVariationalTrapToggle,
}: InputCardProps) {
  const [activeTab, setActiveTab] = useState<'leverage' | 'risk'>('leverage');
  const [capitalText, setCapitalText] = useState<string>(
    capitalUsd.toLocaleString('en-US'),
  );
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setCapitalText(capitalUsd.toLocaleString('en-US'));
    }
  }, [capitalUsd, isFocused]);

  const spec = MARKET_DATA[asset];
  const proxyNote = lang === 'ko' ? spec.proxyNoteKo : spec.proxyNoteEn;

  return (
    <section className="card-surface p-5 sm:p-6 flex flex-col gap-6">
      {/* 4-Asset Segmented Chips */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-secondary">
            {copy.assetLabel}
          </span>
          {proxyNote && (
            <span className="text-[12px] text-secondary">{proxyNote}</span>
          )}
        </div>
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

      {/* Direction Chips (Neutral ONLY, never red/green) */}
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
                {dir}
              </button>
            );
          })}
        </div>
        {direction === 'SHORT' && (
          <p className="text-[12px] leading-4 text-secondary">
            {copy.shortNotice}
          </p>
        )}
      </div>

      {/* Position Capital (USD) */}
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
              setCapitalText(capitalUsd === 0 ? '' : String(capitalUsd));
            }}
            onChange={(e) => {
              const raw = e.target.value;
              setCapitalText(raw);
              onCapitalChange(sanitizeCapital(raw));
            }}
            onBlur={() => {
              setIsFocused(false);
              setCapitalText(capitalUsd.toLocaleString('en-US'));
            }}
            className="w-full min-w-0 bg-transparent border-none p-0 text-[36px] sm:text-[40px] leading-none font-bold tracking-tight text-ink tabular-nums focus:outline-none focus:ring-0"
          />
        </div>
        {capitalUsd === 0 && (
          <p className="text-[12px] leading-4 text-secondary">
            {copy.capitalZeroHint}
          </p>
        )}
      </div>

      {/* Tab Toggle: Leverage vs Risk % */}
      <div className="flex flex-col gap-4">
        <div
          role="tablist"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-canvas"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'leverage'}
            onClick={() => setActiveTab('leverage')}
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
            aria-selected={activeTab === 'risk'}
            onClick={() => setActiveTab('risk')}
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
            <div className="flex justify-between text-[12px] font-medium text-secondary tabular-nums">
              <span>1x</span>
              <span>5x</span>
              <span>10x</span>
              <span>20x</span>
            </div>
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
            <div className="flex justify-between text-[12px] font-medium text-secondary tabular-nums">
              <span>1%</span>
              <span>2%</span>
              <span>5%</span>
              <span>8%</span>
            </div>
            <p className="text-[12px] leading-4 text-secondary tabular-nums pt-0.5">
              {copy.riskBudgetCaption(
                `$${Math.round(riskBudgetUsd).toLocaleString('en-US')}`,
                impliedLeverage.toFixed(2),
              )}
            </p>
          </div>
        )}
      </div>

      {/* Variational Slider Mode Toggle */}
      <div className="pt-4 border-t border-divider flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <span className="text-[13px] font-semibold text-ink">
            {variationalTrap
              ? copy.variationalTitleTrap
              : copy.variationalTitleSafe}
          </span>
          <p className="text-[13px] leading-[18px] text-secondary">
            {variationalTrap
              ? copy.variationalDescTrap
              : copy.variationalDescSafe}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={variationalTrap}
          aria-label="Toggle Variational entry-leverage trap mode"
          onClick={onVariationalTrapToggle}
          className={
            variationalTrap
              ? 'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full bg-accent transition-colors focus:outline-none focus:ring-2 focus:ring-accent/30'
              : 'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full bg-canvas border border-divider transition-colors focus:outline-none focus:ring-2 focus:ring-accent/30'
          }
        >
          <span
            className={
              variationalTrap
                ? 'inline-block h-5 w-5 translate-x-5 rounded-full bg-card transition-transform'
                : 'inline-block h-5 w-5 translate-x-0.5 rounded-full bg-card border border-divider transition-transform'
            }
          />
        </button>
      </div>
    </section>
  );
}
