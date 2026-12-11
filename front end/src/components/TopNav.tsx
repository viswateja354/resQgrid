import React from 'react';

export type AppView = 'report' | 'dashboard';

interface TopNavProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  activeIncidentCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  onNavigate,
  activeIncidentCount,
  isDark,
  onToggleTheme,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
      <div className="max-w-[1440px] mx-auto px-gutter-lg sm:px-gutter-xl h-16 flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          onClick={() => onNavigate('report')}
          className="flex items-center gap-gutter-md text-left shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-md"
        >
          <div className="w-10 h-10 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              shield
            </span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface leading-none whitespace-nowrap">
              ResQGrid
            </span>
            <span className="hidden sm:inline font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
              Emergency Response &amp; Resource Coordination
            </span>
          </div>
        </button>

        <div className="flex items-center gap-gutter-sm sm:gap-gutter-md shrink-0">
          <nav
            aria-label="Primary views"
            className="flex items-center p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant gap-gutter-xs"
          >
            <button
              type="button"
              onClick={() => onNavigate('report')}
              aria-current={activeView === 'report' ? 'page' : undefined}
              className={`px-gutter-md sm:px-gutter-lg py-gutter-sm rounded-DEFAULT font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                activeView === 'report'
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              Report Emergency
            </button>

            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              aria-current={activeView === 'dashboard' ? 'page' : undefined}
              className={`px-gutter-md sm:px-gutter-lg py-gutter-sm rounded-DEFAULT font-label text-label-md flex items-center gap-gutter-sm transition-colors duration-state-change whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                activeView === 'dashboard'
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              <span>Live Dashboard</span>
              <span
                role="status"
                aria-label={`${activeIncidentCount} active incidents`}
                className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded-full bg-status-critical text-on-status-critical font-label text-label-sm tabular-nums"
              >
                {activeIncidentCount}
              </span>
            </button>
          </nav>

          <button
            id="theme-toggle"
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors duration-state-change ease-state-change inline-flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {isDark ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
