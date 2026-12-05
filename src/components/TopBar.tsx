import { useState } from 'react';
import { Menu, X } from 'lucide-react';

export type NavTab = 'dashboard' | 'merge' | 'analytics' | 'settings';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  atRiskCount: number;
}

const TABS: Array<{ id: NavTab; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'merge', label: 'Merge Planner' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'settings', label: 'Settings' },
];

export function TopBar({ activeTab, onSelectTab, atRiskCount }: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleTabClick = (tab: NavTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 backdrop-blur-md bg-white/80 dark:bg-stone-900/80 border-b border-stone-200 dark:border-stone-800">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand Left */}
        <button
          type="button"
          onClick={() => handleTabClick('dashboard')}
          className="flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-md"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label="Cancore"
            className="shrink-0 text-teal-700 dark:text-teal-500"
          >
            <circle
              cx="12"
              cy="12"
              r="9"
              stroke="currentColor"
              strokeWidth="1.75"
            />
            <circle
              cx="12"
              cy="12"
              r="4"
              stroke="currentColor"
              strokeWidth="1.75"
            />
            <path
              d="M12 3V8M12 16V21M3 12H8M16 12H21"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
          <span className="font-semibold text-lg tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            Cancore
          </span>
          <span
            className="h-4 w-px bg-stone-200 dark:bg-stone-700 shrink-0"
            aria-hidden="true"
          />
          <span className="text-sm text-[var(--text-secondary)] whitespace-nowrap">
            UTXO Lifeboat
          </span>
        </button>

        {/* Desktop Tabs */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1.5">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabClick(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  isActive
                    ? 'bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-stone-100/70 dark:hover:bg-stone-800/60'
                }`}
              >
                {tab.label}
                {tab.id === 'merge' && atRiskCount > 0 && (
                  <span className="ml-1.5 font-mono tabular-nums text-xs text-red-600 dark:text-red-400">
                    ({atRiskCount})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors duration-150 cursor-pointer"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" strokeWidth={1.75} />
          ) : (
            <Menu className="h-5 w-5" strokeWidth={1.75} />
          )}
        </button>
      </div>

      {/* Mobile Slide-Down Panel */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-stone-200 dark:border-stone-800 bg-[var(--surface)] px-4 py-3 space-y-1 shadow-sm"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabClick(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-stone-50 dark:hover:bg-stone-800/60'
                }`}
              >
                <span>{tab.label}</span>
                {tab.id === 'merge' && atRiskCount > 0 && (
                  <span className="font-mono tabular-nums text-xs text-red-600 dark:text-red-400">
                    {atRiskCount} at risk
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
