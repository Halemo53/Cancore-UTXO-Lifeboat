import { Check, CheckCircle2 } from 'lucide-react';
import type { EconomicParams, PortfolioSummary } from '../types/canton';
import {
  formatCc,
  formatDays,
  formatShortDate,
  formatUsd,
} from '../utils/lifeboatMath';

interface KpiStripProps {
  summary: PortfolioSummary;
  params: EconomicParams;
  isLoading: boolean;
  onSelectAtRisk: () => void;
}

export function KpiStrip({
  summary,
  params,
  isLoading,
  onSelectAtRisk,
}: KpiStripProps) {
  if (isLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="Loading summary metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
              <div className="h-5 w-5 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
            </div>
            <div className="h-7 w-32 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
            <div className="h-3 w-28 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  if (summary.totalUtxos === 0) {
    return null;
  }

  const hasAtRisk = summary.atRiskCount > 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total UTXOs */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 shadow-sm transition-shadow duration-200 hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium">
              Total UTXOs
            </span>
            {/* Coins SVG 20px */}
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-stone-400 shrink-0"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="6" />
              <path d="M18.09 10.37A6 6 0 1 1 10.34 18" />
              <path d="M7 6h1v4" />
              <path d="m16.71 13.88.7.71-2.82 2.82" />
            </svg>
          </div>
          <p className="mt-2.5 text-2xl font-semibold tabular-nums font-mono text-[var(--text-primary)]">
            {summary.totalUtxos}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
            {summary.unlockedUtxos} unlocked
            {summary.lockedUtxos > 0 ? ` · ${summary.lockedUtxos} locked` : ''}
          </p>
        </div>

        {/* Card 2: Total Balance */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 shadow-sm transition-shadow duration-200 hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium">
              Total Balance
            </span>
            {/* Wallet SVG 20px */}
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-stone-400 shrink-0"
              aria-hidden="true"
            >
              <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
              <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
            </svg>
          </div>
          <p className="mt-2.5 text-2xl font-semibold tabular-nums font-mono text-[var(--text-primary)]">
            {formatCc(summary.totalCc)} CC
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
            {formatUsd(summary.totalUsd)} · Fee drag {formatUsd(summary.annualFeeDragUsd)}/yr
          </p>
        </div>

        {/* Card 3: At Risk */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 shadow-sm transition-shadow duration-200 hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {hasAtRisk ? (
                <span
                  className="h-2 w-2 rounded-full bg-red-600 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <Check
                  className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              )}
              <span className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                At Risk
              </span>
            </div>
            {/* Alert-triangle SVG 20px */}
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-stone-400 shrink-0"
              aria-hidden="true"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          </div>
          <p
            className={`mt-2.5 text-2xl font-semibold tabular-nums font-mono ${
              hasAtRisk
                ? 'text-red-600 dark:text-red-400'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {summary.atRiskCount}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
            {summary.earliestExpiryDays !== null && summary.earliestExpiryDate
              ? `Next expiry in ${formatDays(summary.earliestExpiryDays)} (${formatShortDate(summary.earliestExpiryDate)})`
              : `Under ${params.alertThresholdDays}d runway`}
          </p>
        </div>

        {/* Card 4: CC at Risk */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 shadow-sm transition-shadow duration-200 hover:shadow-md">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {summary.atRiskCc > 0 ? (
                <span
                  className="h-2 w-2 rounded-full bg-red-600 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <Check
                  className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              )}
              <span className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                CC at Risk
              </span>
            </div>
            {/* Shield SVG 20px */}
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-stone-400 shrink-0"
              aria-hidden="true"
            >
              <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </div>
          <p
            className={`mt-2.5 text-2xl font-semibold tabular-nums font-mono ${
              summary.atRiskCc > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {formatCc(summary.atRiskCc)} CC
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
            {formatUsd(summary.atRiskUsd)} exposed · &lt;{params.alertThresholdDays}d window
          </p>
        </div>
      </div>

      {/* Status banner: All Healthy vs At-Risk Action Bar */}
      {!hasAtRisk ? (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-5 py-3.5 text-emerald-900 dark:text-emerald-200">
          <CheckCircle2
            className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="text-sm font-medium">
            All your UTXOs are in good health. No immediate action needed.
          </p>
        </div>
      ) : (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 dark:border-red-900/80 bg-[#FEF2F2] dark:bg-red-950/30 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-red-900 dark:text-red-200">
            <span className="font-semibold">
              {summary.atRiskCount} {summary.atRiskCount === 1 ? 'UTXO' : 'UTXOs'}
            </span>{' '}
            (<span className="font-mono tabular-nums font-medium">{formatCc(summary.atRiskCc)} CC</span>) will expire via{' '}
            <code className="font-mono text-xs">Amulet_ExpireV2</code> within{' '}
            {params.alertThresholdDays} days unless consolidated.
          </p>
          <button
            type="button"
            onClick={onSelectAtRisk}
            className="rounded-lg bg-red-600 hover:bg-red-700 text-white px-4 py-2 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Select At-Risk UTXOs
          </button>
        </div>
      )}
    </div>
  );
}
