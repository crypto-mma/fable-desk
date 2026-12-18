import { useCallback, useMemo, useRef, useState } from 'react';
import { InputCard } from './components/InputCard';
import { ResultCard } from './components/ResultCard';
import { SafeSizingCard } from './components/SafeSizingCard';
import { ShareCard } from './components/ShareCard';
import { TopTrustBar } from './components/TopTrustBar';
import { VenueTable } from './components/VenueTable';
import type { AssetId, CardAspect, Direction } from './data/markets';
import { calculateDeskResult } from './lib/calculator';
import { exportShareCardPng } from './lib/exportCard';
import { COPY } from './lib/i18n';
import {
  parseUrlState,
  serializeUrlState,
  type UrlDeskState,
} from './lib/urlState';

export function App() {
  const [state, setState] = useState<UrlDeskState>(() =>
    parseUrlState(typeof window !== 'undefined' ? window.location.search : ''),
  );
  const [entryPriceUsd, setEntryPriceUsd] = useState<number | null>(null);
  const [aspect, setAspect] = useState<CardAspect>('16:9');
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const shareCardRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const copy = COPY[state.lang];

  const result = useMemo(
    () =>
      calculateDeskResult({
        asset: state.asset,
        direction: state.direction,
        capitalUsd: state.capitalUsd,
        leverage: state.leverage,
        riskPct: state.riskPct,
        variationalTrap: state.variationalTrap,
      }),
    [
      state.asset,
      state.direction,
      state.capitalUsd,
      state.leverage,
      state.riskPct,
      state.variationalTrap,
    ],
  );

  const variationalRow = result.venues.find(
    (venue) => venue.venue === 'Variational',
  );

  const handleAssetChange = useCallback((asset: AssetId) => {
    setState((prev) => ({ ...prev, asset }));
  }, []);

  const handleDirectionChange = useCallback((direction: Direction) => {
    setState((prev) => ({ ...prev, direction }));
  }, []);

  const handleCapitalChange = useCallback((capitalUsd: number) => {
    setState((prev) => ({ ...prev, capitalUsd }));
  }, []);

  const handleLeverageChange = useCallback((leverage: number) => {
    setState((prev) => ({ ...prev, leverage }));
  }, []);

  const handleRiskPctChange = useCallback((riskPct: number) => {
    setState((prev) => ({ ...prev, riskPct }));
  }, []);

  const handleVariationalTrapToggle = useCallback(() => {
    setState((prev) => ({ ...prev, variationalTrap: !prev.variationalTrap }));
  }, []);

  const handleToggleLang = useCallback(() => {
    setState((prev) => ({ ...prev, lang: prev.lang === 'en' ? 'ko' : 'en' }));
  }, []);

  const handleCopyShareLink = useCallback(async () => {
    const query = serializeUrlState(state);
    const fullUrl = `${window.location.origin}${window.location.pathname}${query}`;
    window.history.replaceState(null, '', query);

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(fullUrl);
      }
    } catch {
      // Clipboard API may be unavailable on non-HTTPS previews; URL bar is already synced.
    }

    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  }, [state]);

  const handleSavePng = useCallback(async () => {
    if (!shareCardRef.current || isExporting) return;
    setIsExporting(true);
    setExportError(null);
    try {
      await exportShareCardPng(
        shareCardRef.current,
        result.asset,
        result.leverage,
        aspect,
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to render PNG card.',
      );
    } finally {
      setIsExporting(false);
    }
  }, [aspect, isExporting, result.asset, result.leverage]);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <TopTrustBar
        lang={state.lang}
        onToggleLang={handleToggleLang}
        copy={copy}
      />

      <main className="flex-1 w-full max-w-[1120px] mx-auto px-4 sm:px-6 py-5 sm:py-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Input Card (sticky on desktop >= 1024px) */}
          <div className="lg:col-span-5 lg:sticky lg:top-6">
            <InputCard
              asset={state.asset}
              direction={state.direction}
              capitalUsd={state.capitalUsd}
              leverage={state.leverage}
              riskPct={state.riskPct}
              variationalTrap={state.variationalTrap}
              variationalSafeLiqDistancePct={
                variationalRow?.variationalSafeLiqDistancePct ?? null
              }
              variationalTrapLiqDistancePct={
                variationalRow?.variationalTrapLiqDistancePct ?? null
              }
              entryPriceUsd={entryPriceUsd}
              riskBudgetUsd={result.safeSizing.riskBudgetUsd}
              impliedLeverage={result.safeSizing.impliedLeverage}
              lang={state.lang}
              copy={copy}
              onAssetChange={handleAssetChange}
              onDirectionChange={handleDirectionChange}
              onCapitalChange={handleCapitalChange}
              onLeverageChange={handleLeverageChange}
              onRiskPctChange={handleRiskPctChange}
              onVariationalTrapToggle={handleVariationalTrapToggle}
              onEntryPriceChange={setEntryPriceUsd}
            />
          </div>

          {/* Right Column: Result + 4-Venue Table + Model Sizing + Actions */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <ResultCard result={result} copy={copy} />

            <VenueTable
              venues={result.venues}
              direction={result.direction}
              variationalTrap={state.variationalTrap}
              lang={state.lang}
              copy={copy}
            />

            <SafeSizingCard
              safeSizing={result.safeSizing}
              capitalUsd={result.capitalUsd}
              leverage={result.leverage}
              direction={result.direction}
              entryPriceUsd={entryPriceUsd}
              refLiqDistancePct={result.refLiqDistancePct}
              copy={copy}
            />

            {/* Action Bar & Trust Line (Aspect Toggle ABOVE Save Button on mobile < 1024px) */}
            <section className="flex flex-col items-center gap-3.5 pt-1">
              <div className="w-full flex flex-col-reverse lg:flex-row items-stretch lg:items-center gap-2.5">
                <button
                  type="button"
                  data-testid="save-png-btn"
                  disabled={isExporting}
                  onClick={handleSavePng}
                  className="w-full lg:flex-1 h-12 min-h-[48px] shrink-0 px-5 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-60 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span>
                    {isExporting ? copy.savingPngBtn : copy.savePngBtn}
                  </span>
                </button>

                {/* Aspect Ratio Selector */}
                <div
                  role="group"
                  aria-label="PNG card aspect ratio"
                  className="inline-flex w-full lg:w-auto h-12 p-1 rounded-xl bg-card border border-divider shrink-0 justify-center"
                >
                  <button
                    type="button"
                    data-testid="aspect-16x9-btn"
                    aria-pressed={aspect === '16:9'}
                    onClick={() => setAspect('16:9')}
                    className={
                      aspect === '16:9'
                        ? 'flex-1 lg:flex-none px-3 rounded-lg bg-accent-soft text-accent text-[12px] font-semibold transition-colors whitespace-nowrap'
                        : 'flex-1 lg:flex-none px-3 rounded-lg text-secondary hover:text-ink text-[12px] font-medium transition-colors whitespace-nowrap'
                    }
                  >
                    16:9
                  </button>
                  <button
                    type="button"
                    data-testid="aspect-4x5-btn"
                    aria-pressed={aspect === '4:5'}
                    onClick={() => setAspect('4:5')}
                    className={
                      aspect === '4:5'
                        ? 'flex-1 lg:flex-none px-3 rounded-lg bg-accent-soft text-accent text-[12px] font-semibold transition-colors whitespace-nowrap'
                        : 'flex-1 lg:flex-none px-3 rounded-lg text-secondary hover:text-ink text-[12px] font-medium transition-colors whitespace-nowrap'
                    }
                  >
                    4:5
                  </button>
                </div>
              </div>

              {exportError && (
                <p className="text-[12px] text-risk-high">{exportError}</p>
              )}

              <button
                type="button"
                data-testid="copy-link-btn"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent hover:opacity-80 transition-opacity"
              >
                {copied ? (
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                )}
                <span>{copied ? copy.copiedLinkBtn : copy.copyLinkBtn}</span>
              </button>

              {/* Single disclaimer location in result footer area */}
              <p className="text-[12px] leading-[18px] text-[#4E5968] text-center">
                {copy.trustLine}
              </p>
            </section>
          </div>
        </div>
      </main>

      <footer className="w-full bg-canvas border-t border-divider mt-auto">
        <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-6 py-5 flex items-center justify-center sm:justify-start text-[13px] text-[#4E5968]">
          <span>{copy.footerSummary}</span>
        </div>
      </footer>

      {/* Off-screen mounted dark shareable PNG card inside zero-size clipped wrapper (zero layout/scrollWidth impact) */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: 0,
          height: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
          zIndex: -1,
        }}
      >
        <ShareCard
          ref={shareCardRef}
          result={result}
          aspect={aspect}
          lang={state.lang}
          copy={copy}
        />
      </div>
    </div>
  );
}

export default App;
