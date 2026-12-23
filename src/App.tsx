import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccuracyCard } from './components/AccuracyCard';
import { InputCard } from './components/InputCard';
import { ResultCard } from './components/ResultCard';
import { ShareCard } from './components/ShareCard';
import { StopSizingCard } from './components/StopSizingCard';
import { TopTrustBar } from './components/TopTrustBar';
import { VenueTable } from './components/VenueTable';
import type { CardAspect } from './data/markets';
import { calculateDeskResult, selectRefFundingAprPct } from './lib/calculator';
import { buildCardFilename, exportShareCardPng } from './lib/exportCard';
import { COPY } from './lib/i18n';
import {
  AUTO_REFRESH_INTERVAL_MS,
  clampRefreshIntervalMs,
  createSnapshotVenuesState,
  fetchAllLiveVenues,
  formatVenueSourceLine,
  type LiveVenuesState,
  summarizeVenueSources,
} from './lib/liveVenues';
import {
  calendarGap,
  type OddsView,
  resolveOddsBasis,
  usedVolatility,
} from './lib/odds';
import {
  parseUrlState,
  serializeUrlState,
  type UrlDeskState,
} from './lib/urlState';
import { useVolatility } from './lib/useVolatility';
import {
  ensureWasmReady,
  type LiquidationOdds,
  type OddsRequest,
  runLiquidationOdds,
} from './lib/wasmRisk';

const HOUR_MS = 3_600_000;

export function App() {
  const [state, setState] = useState<UrlDeskState>(() =>
    parseUrlState(typeof window !== 'undefined' ? window.location.search : ''),
  );
  const [entryPriceUsd, setEntryPriceUsd] = useState<number | null>(null);
  const [aspect, setAspect] = useState<CardAspect>('16:9');
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  /** The browser refused to copy, so the link is shown for copying by hand. */
  const [copyFailed, setCopyFailed] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const [wasmState, setWasmState] = useState<'loading' | 'ready' | 'failed'>('loading');

  // Stage 1: Live 4-venue feeds (fetch on load + manual Refresh + 60s auto-refresh)
  const [liveFeeds, setLiveFeeds] = useState<LiveVenuesState>(() =>
    createSnapshotVenuesState(),
  );
  const [isRefreshingVenues, setIsRefreshingVenues] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  /** Presses of Refresh. Each one also asks again for the prices behind the volatility. */
  const [refreshes, setRefreshes] = useState(0);

  const shareCardRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const liveFeedsRef = useRef<LiveVenuesState>(liveFeeds);
  liveFeedsRef.current = liveFeeds;

  useEffect(() => {
    let cancelled = false;
    ensureWasmReady()
      .then(() => {
        if (!cancelled) setWasmState('ready');
      })
      .catch((err) => {
        console.error(err);
        if (!cancelled) setWasmState('failed');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshLiveVenues = useCallback(async () => {
    setIsRefreshingVenues(true);
    try {
      const next = await fetchAllLiveVenues({
        previous: liveFeedsRef.current,
        nowMs: Date.now(),
      });
      setLiveFeeds(next);
      setNowMs(Date.now());
    } finally {
      setIsRefreshingVenues(false);
    }
  }, []);

  useEffect(() => {
    void refreshLiveVenues();
    const intervalMs = clampRefreshIntervalMs(AUTO_REFRESH_INTERVAL_MS);
    const refreshId = window.setInterval(() => {
      void refreshLiveVenues();
    }, intervalMs);
    const clockId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => {
      window.clearInterval(refreshId);
      window.clearInterval(clockId);
    };
  }, [refreshLiveVenues]);

  const patch = useCallback((change: Partial<UrlDeskState>) => {
    setState((prev) => ({ ...prev, ...change }));
  }, []);

  const copy = COPY[state.lang];
  useEffect(() => {
    document.documentElement.lang = state.lang;
  }, [state.lang]);
  const volatility = useVolatility(state.asset, nowMs, refreshes);
  const hourMs = Math.floor(nowMs / HOUR_MS) * HOUR_MS;

  const result = useMemo(
    () =>
      calculateDeskResult({
        asset: state.asset,
        direction: state.direction,
        capitalUsd: state.capitalUsd,
        leverage: state.leverage,
        riskPct: state.riskPct,
        variationalTrap: state.variationalTrap,
        liveFeeds,
        nowMs,
      }),
    [
      state.asset,
      state.direction,
      state.capitalUsd,
      state.leverage,
      state.riskPct,
      state.variationalTrap,
      liveFeeds,
      nowMs,
    ],
  );

  // Funding APR% for the chances: the marked live rate, or null when no venue is live
  const refFundingAprPct = useMemo(
    () => selectRefFundingAprPct(result.venues),
    [result.venues],
  );

  const sourceSummary = useMemo(
    () => summarizeVenueSources(result.venues),
    [result.venues],
  );
  const sourceLine = useMemo(
    () => formatVenueSourceLine(sourceSummary, state.lang),
    [sourceSummary, state.lang],
  );

  const fundingAprPct = state.includeFunding ? refFundingAprPct : null;
  const request: OddsRequest | null = useMemo(
    () =>
      wasmState === 'ready' && volatility
        ? {
            asset: result.asset,
            direction: result.direction,
            leverage: result.leverage,
            mm: result.refMm,
            annualVol: usedVolatility({ volatility, choice: state.volChoice }),
            fundingAprPct: fundingAprPct ?? 0,
            startMs: hourMs,
          }
        : null,
    [
      wasmState,
      volatility?.annualVol,
      result.asset,
      result.direction,
      result.leverage,
      result.refMm,
      state.volChoice,
      fundingAprPct,
      hourMs,
    ],
  );
  const chances: LiquidationOdds | 'failed' | null = useMemo(() => {
    if (!request) return null;
    try {
      return runLiquidationOdds(request);
    } catch (err) {
      console.error(err);
      return 'failed';
    }
  }, [request]);

  const gaps = useMemo(
    () => ({
      1: calendarGap(result.asset, hourMs, 1),
      7: calendarGap(result.asset, hourMs, 7),
    }),
    [result.asset, hourMs],
  );
  const odds: OddsView | null =
    chances && chances !== 'failed' && volatility
      ? {
          ...chances,
          volatility,
          startMs: hourMs,
          choice: state.volChoice,
          fundingAprPct,
          gaps,
          basis: resolveOddsBasis({
            choice: state.volChoice,
            volatilityIsOld: volatility.isOld,
            entryMargin: result.variationalTrap,
            fundingIncluded: fundingAprPct !== null,
            gaps,
          }),
        }
      : null;

  const variationalRow = result.venues.find(
    (venue) => venue.venue === 'Variational',
  );

  const shareQuery = serializeUrlState(state);
  const shareUrl = `${window.location.origin}${window.location.pathname}${shareQuery}`;
  const handleCopyShareLink = useCallback(async () => {
    window.history.replaceState(null, '', shareQuery);

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyFailed(false);
    } catch {
      // No clipboard on this page, or the browser refused.
      setCopied(false);
      setCopyFailed(true);
      return;
    }

    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  }, [shareQuery, shareUrl]);

  const handleSavePng = useCallback(async () => {
    if (!shareCardRef.current || isExporting || !odds) return;
    setIsExporting(true);
    setExportError(null);
    try {
      await exportShareCardPng(
        shareCardRef.current,
        buildCardFilename(result.asset, result.leverage, aspect),
        aspect,
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to render PNG card.',
      );
    } finally {
      setIsExporting(false);
    }
  }, [aspect, isExporting, odds, result.asset, result.leverage]);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <TopTrustBar
        lang={state.lang}
        onToggleLang={() => patch({ lang: state.lang === 'en' ? 'ko' : 'en' })}
        copy={copy}
      />

      <main className="flex-1 w-full max-w-[1120px] mx-auto px-4 sm:px-6 py-5 sm:py-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Input Card (sticky on desktop >= 1024px) */}
          <div
            data-testid="desktop-sticky-input"
            className="lg:col-span-5 lg:sticky lg:top-6 lg:[align-self:start]"
          >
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
              riskBudgetUsd={result.stopSizing.riskBudgetUsd}
              impliedLeverage={result.stopSizing.impliedLeverage}
              refMm={result.refMm}
              volChoice={state.volChoice}
              annualVol={volatility?.annualVol ?? null}
              includeFunding={state.includeFunding}
              refFundingAprPct={refFundingAprPct}
              copy={copy}
              onAssetChange={(asset) => patch({ asset })}
              onDirectionChange={(direction) => patch({ direction })}
              onCapitalChange={(capitalUsd) => patch({ capitalUsd })}
              onLeverageChange={(leverage) => patch({ leverage })}
              onRiskPctChange={(riskPct) => patch({ riskPct })}
              onVariationalTrapToggle={() =>
                patch({ variationalTrap: !state.variationalTrap })
              }
              onEntryPriceChange={setEntryPriceUsd}
              onVolChoiceChange={(volChoice) => patch({ volChoice })}
              onIncludeFundingToggle={() =>
                patch({ includeFunding: !state.includeFunding })
              }
            />
          </div>

          {/* Right Column: Result + Accuracy + 4-Venue Table + Position Size + Actions */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <ResultCard
              result={result}
              odds={odds}
              engineFailed={wasmState === 'failed' || chances === 'failed'}
              copy={copy}
            />

            <AccuracyCard copy={copy} />

            <VenueTable
              venues={result.venues}
              direction={result.direction}
              variationalTrap={state.variationalTrap}
              lang={state.lang}
              copy={copy}
              sourceSummary={sourceSummary}
              headline={chances === 'failed' ? null : request}
              includeFunding={state.includeFunding}
              dayGap={gaps[1]}
              isRefreshing={isRefreshingVenues}
              onRefresh={() => {
                setRefreshes((count) => count + 1);
                void refreshLiveVenues();
              }}
            />

            <StopSizingCard
              stopSizing={result.stopSizing}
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
                  disabled={isExporting || !odds}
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

              {copyFailed && (
                <label className="w-full flex flex-col gap-1.5 text-[13px] leading-5 text-[#4E5968]">
                  {copy.copyFailedLabel}
                  <input
                    readOnly
                    data-testid="copy-link-fallback"
                    value={shareUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full px-3 py-2 rounded-lg border border-divider bg-card text-[13px] text-ink"
                  />
                </label>
              )}

              {/* Single dynamic disclaimer location in result footer area */}
              <p
                data-testid="bottom-source-disclaimer"
                className="text-[12px] leading-[18px] text-[#4E5968] text-center"
              >
                {copy.trustLineWithSource(sourceLine)}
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
          odds={odds}
          aspect={aspect}
          lang={state.lang}
          copy={copy}
        />
      </div>
    </div>
  );
}

export default App;
