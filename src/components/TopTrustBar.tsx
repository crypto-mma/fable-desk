import { GITHUB_REPO_URL, type Lang } from '../data/markets';
import type { CopyDict } from '../lib/i18n';

interface TopTrustBarProps {
  lang: Lang;
  onToggleLang: () => void;
  copy: CopyDict;
}

export function TopTrustBar({ lang, onToggleLang, copy }: TopTrustBarProps) {
  return (
    <header className="w-full bg-card border-b border-divider">
      <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-6 py-4 flex items-start sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[19px] leading-6 font-bold tracking-tight text-ink">
              Fable Desk
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-canvas text-secondary text-[12px] font-medium leading-4">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              <span>{copy.noWalletBadge}</span>
            </span>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-canvas text-secondary hover:text-accent text-[12px] font-medium leading-4 transition-colors"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
              </svg>
              <span>{copy.openSourceBadge}</span>
            </a>
          </div>
          <p className="text-[14px] leading-5 text-secondary">{copy.subtitle}</p>
        </div>

        <button
          type="button"
          data-testid="lang-toggle-btn"
          onClick={onToggleLang}
          aria-label={copy.langToggleLabel}
          className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-canvas border border-divider text-[12px] font-semibold text-secondary hover:text-ink transition-colors"
        >
          <span className={lang === 'en' ? 'text-accent' : 'text-secondary'}>
            EN
          </span>
          <span className="text-divider">/</span>
          <span className={lang === 'ko' ? 'text-accent' : 'text-secondary'}>
            KO
          </span>
        </button>
      </div>
    </header>
  );
}
