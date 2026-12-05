import { useMemo, useState } from 'react';
import { Inbox, Lightbulb, Lock, X } from 'lucide-react';
import type {
  AnalyzedUtxo,
  EconomicParams,
  MergeRecommendation,
  MergeSimulation,
  RiskTier,
} from '../types/canton';
import {
  formatCc,
  formatDays,
  formatShortDate,
  formatUsd,
  truncateId,
} from '../utils/lifeboatMath';

interface MergePlannerProps {
  utxos: AnalyzedUtxo[];
  params: EconomicParams;
  onTargetRunwayChange: (days: number) => void;
  recommendation: MergeRecommendation | null;
  customSimulation: MergeSimulation | null;
  selectedIds: Set<string>;
  selectedCount: number;
  lockedSelectedCount: number;
  onToggleSelect: (contractId: string) => void;
  onSelectAtRisk: () => void;
  onApplyRecommendation: () => void;
  onClearSelection: () => void;
  onLoadSample: () => void;
  onGoToSettings: () => void;
}

const TIER_PILLS: Record<
  RiskTier,
  { label: string; badgeClass: string; dotClass: string }
> = {
  critical: {
    label: 'Critical',
    badgeClass:
      'bg-[#FEF2F2] text-[#DC2626] dark:bg-red-950/50 dark:text-red-400',
    dotClass: 'bg-[#DC2626] dark:bg-red-400',
  },
  urgent: {
    label: 'Warning',
    badgeClass:
      'bg-[#FFFBEB] text-[#D97706] dark:bg-amber-950/50 dark:text-amber-400',
    dotClass: 'bg-[#D97706] dark:bg-amber-400',
  },
  watch: {
    label: 'Watch',
    badgeClass:
      'bg-[#F5F5F4] text-[#78716C] dark:bg-stone-800 dark:text-stone-300',
    dotClass: 'bg-[#78716C] dark:bg-stone-400',
  },
  healthy: {
    label: 'Healthy',
    badgeClass:
      'bg-[#ECFDF5] text-[#059669] dark:bg-emerald-950/50 dark:text-emerald-400',
    dotClass: 'bg-[#059669] dark:bg-emerald-400',
  },
};

export function MergePlanner({
  utxos,
  params,
  onTargetRunwayChange,
  recommendation,
  customSimulation,
  selectedIds,
  selectedCount,
  lockedSelectedCount,
  onToggleSelect,
  onSelectAtRisk,
  onApplyRecommendation,
  onClearSelection,
  onLoadSample,
  onGoToSettings,
}: MergePlannerProps) {
  const [showHowToMerge, setShowHowToMerge] = useState(false);

  const sortedUtxos = useMemo(
    () => [...utxos].sort((a, b) => a.lifetimeDays - b.lifetimeDays),
    [utxos],
  );

  const atRiskCount = useMemo(
    () => utxos.filter((u) => !u.isLocked && u.isAtRisk).length,
    [utxos],
  );

  if (utxos.length === 0) {
    return (
      <div className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 rounded-xl shadow-sm p-12 text-center max-w-lg mx-auto space-y-4">
        <Inbox
          className="mx-auto h-12 w-12 text-stone-300 dark:text-stone-600"
          strokeWidth={1.25}
          aria-hidden="true"
        />
        <div className="space-y-1.5">
          <h2 className="text-base font-medium text-[var(--text-primary)]">
            No UTXOs available to simulate
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Load demo portfolio data or enter your Canton Party ID in Settings to
            simulate coin consolidations.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onLoadSample}
            className="bg-teal-700 hover:bg-teal-800 text-white h-10 px-6 rounded-lg text-sm font-medium transition-colors cursor-pointer"
          >
            Load Demo Data
          </button>
          <button
            type="button"
            onClick={onGoToSettings}
            className="border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-10 px-4 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            Open Settings
          </button>
        </div>
      </div>
    );
  }

  const hasSelection = Boolean(customSimulation && customSimulation.utxoCount > 0);
  const previewSim = hasSelection
    ? customSimulation
    : recommendation?.simulation ?? null;

  return (
    <div className="space-y-6">
      {/* Main Merge Recommendation & Simulation Card */}
      <section
        id="merge-planner"
        aria-label="Merge recommendation and simulation workspace"
        className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 border-l-4 border-l-teal-600 rounded-xl p-6 shadow-sm"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Lightbulb
              className="h-5 w-5 text-teal-700 dark:text-teal-500 shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Merge Recommendation
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {hasSelection
                  ? `Live simulation for ${selectedCount} selected contracts`
                  : 'Select UTXOs below or apply the recommended consolidation set'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Target runway days"
              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 p-0.5"
            >
              {[180, 365, 730].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => onTargetRunwayChange(days)}
                  className={`rounded-md px-2.5 py-1 text-xs font-mono font-medium transition-colors duration-150 cursor-pointer ${
                    params.targetRunwayDays === days
                      ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowHowToMerge((prev) => !prev)}
              className="text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              How to merge
            </button>
          </div>
        </div>

        {showHowToMerge && (
          <div
            role="dialog"
            aria-label="How to merge Canton Coin UTXOs"
            className="mt-4 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 p-4 text-sm text-[var(--text-primary)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <p className="font-semibold text-sm">
                  Consolidating UTXOs via Self-Transfer
                </p>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  In your Canton wallet (such as Canton Loop, Splice Wallet, or
                  Validator UI), initiate a{' '}
                  <strong className="font-medium text-[var(--text-primary)]">
                    Transfer
                  </strong>{' '}
                  to your own Party ID for the combined CC amount. Canton&apos;s{' '}
                  <code className="font-mono text-[11px]">AmuletRules_Transfer</code>{' '}
                  consumes the small input contracts and mints a single consolidated
                  Amulet UTXO, cutting your annual holding fee drag.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHowToMerge(false)}
                aria-label="Close merge instructions"
                className="rounded-md p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {!hasSelection && (
          <div className="mt-4 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <p className="text-sm text-[var(--text-secondary)]">
              {recommendation ? (
                <>
                  <span className="font-medium text-[var(--text-primary)]">
                    Recommended plan:{' '}
                  </span>
                  {recommendation.recommendedActionText}
                </>
              ) : (
                'Select UTXOs from the table below to simulate a merge.'
              )}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              {atRiskCount > 0 && (
                <button
                  type="button"
                  onClick={onSelectAtRisk}
                  className="border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-9 px-3 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Select At-Risk ({atRiskCount})
                </button>
              )}
              {recommendation && (
                <button
                  type="button"
                  onClick={onApplyRecommendation}
                  className="bg-teal-700 hover:bg-teal-800 text-white h-9 px-4 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  Simulate Recommended ({recommendation.recommendedIds.length})
                </button>
              )}
            </div>
          </div>
        )}

        {lockedSelectedCount > 0 && (
          <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
            {lockedSelectedCount} locked{' '}
            {lockedSelectedCount === 1 ? 'contract' : 'contracts'} excluded until
            unlocked.
          </p>
        )}

        {previewSim && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/40 p-4">
                <p className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                  {hasSelection ? 'Selected UTXOs' : 'Recommended Inputs'}
                </p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums font-mono text-[var(--text-primary)]">
                  {previewSim.utxoCount} → 1
                </p>
                <p className="mt-1 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                  {formatCc(previewSim.totalCc)} CC ·{' '}
                  {formatUsd(previewSim.totalUsd)}
                </p>
              </div>

              <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/40 p-4">
                <p className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                  Merged Lifetime
                </p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums font-mono text-[var(--text-primary)]">
                  {formatDays(previewSim.newLifetimeDays)}
                </p>
                <p className="mt-1 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                  Expires {formatShortDate(previewSim.newProjectedExpiryDate)}
                </p>
              </div>

              <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/40 p-4">
                <p className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                  Fee Savings
                </p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums font-mono text-emerald-600 dark:text-emerald-400">
                  {formatUsd(previewSim.annualUsdSaved)}/yr
                </p>
                <p className="mt-1 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                  {formatCc(previewSim.annualCcSaved)} CC/yr ·{' '}
                  {previewSim.feeReductionPercent.toFixed(0)}% fee reduction
                </p>
              </div>
            </div>

            {/* Detailed Simulation Comparison Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-stone-200 dark:border-stone-800 pt-4 text-xs">
              <div>
                <span className="text-[var(--text-secondary)]">
                  Current Annual Fee ({previewSim.utxoCount} contracts)
                </span>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                  {formatUsd(previewSim.currentAnnualFeeUsd)}/yr
                </p>
              </div>
              <div>
                <span className="text-[var(--text-secondary)]">
                  Post-Merge Annual Fee (1 contract)
                </span>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                  {formatUsd(previewSim.postMergeAnnualFeeUsd)}/yr
                </p>
              </div>
              <div>
                <span className="text-[var(--text-secondary)]">
                  Target Runway Check ({params.targetRunwayDays}d)
                </span>
                <p
                  className={`mt-0.5 font-medium ${
                    previewSim.meetsTargetRunway
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {previewSim.meetsTargetRunway
                    ? `Clears ${params.targetRunwayDays}d target`
                    : `Needs +${formatCc(previewSim.additionalCcNeededForTarget)} CC`}
                </p>
              </div>
            </div>

            {hasSelection && (
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-9 px-4 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  Clear Selection
                </button>
                {recommendation && (
                  <button
                    type="button"
                    onClick={onApplyRecommendation}
                    className="bg-teal-700 hover:bg-teal-800 text-white h-9 px-4 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Apply Recommended ({recommendation.recommendedIds.length})
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Interactive UTXO Selector Table for Merge Planner */}
      <section
        aria-label="Select UTXOs for merge simulation"
        className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden shadow-sm"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between p-6 border-b border-stone-200 dark:border-stone-800">
          <div>
            <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
              Select Contracts to Consolidate
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Sorted by shortest remaining lifetime first. Toggle checkboxes to test
              custom merge combinations.
            </p>
          </div>
          {atRiskCount > 0 && (
            <button
              type="button"
              onClick={onSelectAtRisk}
              className="border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-9 px-3.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
            >
              Select All At-Risk (&lt;{params.alertThresholdDays}d)
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-stone-50 dark:bg-stone-800/50 border-b border-stone-200 dark:border-stone-800">
                <th className="w-10 px-4 py-3" />
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                  Contract ID
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium text-right">
                  Amount (CC)
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium text-right">
                  USD Value
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium text-right">
                  Lifetime
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedUtxos.map((utxo) => {
                const isSelected = selectedIds.has(utxo.contractId);
                const pill = TIER_PILLS[utxo.riskTier];

                return (
                  <tr
                    key={utxo.contractId}
                    onClick={() => {
                      if (!utxo.isLocked) onToggleSelect(utxo.contractId);
                    }}
                    className={`border-b border-stone-200 dark:border-stone-800 last:border-0 transition-colors duration-150 ${
                      utxo.isLocked ? 'opacity-65' : 'cursor-pointer'
                    } ${
                      isSelected
                        ? 'bg-teal-50/50 dark:bg-teal-950/25'
                        : 'hover:bg-stone-50/50 dark:hover:bg-stone-800/30'
                    }`}
                  >
                    <td
                      className="w-10 px-4 py-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {utxo.isLocked ? (
                        <Lock
                          className="h-4 w-4 text-stone-400"
                          strokeWidth={1.75}
                        />
                      ) : (
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => onToggleSelect(utxo.contractId)}
                          aria-label={`Select UTXO ${utxo.contractId}`}
                          className="h-4 w-4 rounded border-stone-300 accent-teal-700 cursor-pointer"
                        />
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-sm font-mono text-[var(--text-primary)] whitespace-nowrap">
                      {truncateId(utxo.contractId, 12, 8)}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-right font-mono tabular-nums font-medium text-[var(--text-primary)] whitespace-nowrap">
                      {formatCc(utxo.amountCc)}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {formatUsd(utxo.usdValue)}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                      {formatDays(utxo.lifetimeDays)}
                    </td>
                    <td className="px-4 py-3.5 text-sm whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${pill.badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${pill.dotClass}`}
                          aria-hidden="true"
                        />
                        {pill.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
