import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronsUpDown,
  ChevronUp,
  Copy,
  Download,
  Inbox,
  Lock,
  Search,
} from 'lucide-react';
import type { AnalyzedUtxo, RiskTier } from '../types/canton';
import {
  formatCc,
  formatDays,
  formatShortDate,
  formatUsd,
  truncateId,
} from '../utils/lifeboatMath';

type SortField = 'lifetimeDays' | 'amountCc' | 'createdAtRound';
type SortDirection = 'asc' | 'desc';

interface UtxoTableProps {
  utxos: AnalyzedUtxo[];
  isLoading: boolean;
  hasQueried: boolean;
  tierFilter: RiskTier | 'all';
  onTierFilterChange: (tier: RiskTier | 'all') => void;
  selectedIds: Set<string>;
  onToggleSelect: (contractId: string) => void;
  onSelectMany: (ids: string[], replace?: boolean) => void;
  onOpenImportModal: () => void;
  onLoadSample: () => void;
  onGoToSettings: () => void;
}

const STATUS_BADGES: Record<
  RiskTier,
  { label: string; badgeClass: string; dotClass: string; barClass: string }
> = {
  critical: {
    label: 'Critical',
    badgeClass:
      'bg-[#FEF2F2] text-[#DC2626] dark:bg-red-950/50 dark:text-red-400',
    dotClass: 'bg-[#DC2626] dark:bg-red-400',
    barClass: 'bg-[#DC2626]',
  },
  urgent: {
    label: 'Warning',
    badgeClass:
      'bg-[#FFFBEB] text-[#D97706] dark:bg-amber-950/50 dark:text-amber-400',
    dotClass: 'bg-[#D97706] dark:bg-amber-400',
    barClass: 'bg-[#D97706]',
  },
  watch: {
    label: 'Watch',
    badgeClass:
      'bg-[#F5F5F4] text-[#78716C] dark:bg-stone-800 dark:text-stone-300',
    dotClass: 'bg-[#78716C] dark:bg-stone-400',
    barClass: 'bg-[#78716C]',
  },
  healthy: {
    label: 'Healthy',
    badgeClass:
      'bg-[#ECFDF5] text-[#059669] dark:bg-emerald-950/50 dark:text-emerald-400',
    dotClass: 'bg-[#059669] dark:bg-emerald-400',
    barClass: 'bg-[#059669]',
  },
};

export function UtxoTable({
  utxos,
  isLoading,
  hasQueried,
  tierFilter,
  onTierFilterChange,
  selectedIds,
  onToggleSelect,
  onSelectMany,
  onOpenImportModal,
  onLoadSample,
  onGoToSettings,
}: UtxoTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('lifetimeDays');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const tierCounts = useMemo(() => {
    const counts = { all: utxos.length, critical: 0, urgent: 0, watch: 0, healthy: 0 };
    for (const u of utxos) {
      counts[u.riskTier] += 1;
    }
    return counts;
  }, [utxos]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return utxos
      .filter((u) => {
        if (tierFilter !== 'all' && u.riskTier !== tierFilter) return false;
        if (q) {
          const matchesId = u.contractId.toLowerCase().includes(q);
          const matchesRound = String(u.createdAtRound).includes(q);
          if (!matchesId && !matchesRound) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff = a[sortField] - b[sortField];
        return sortDir === 'asc' ? diff : -diff;
      });
  }, [utxos, tierFilter, searchQuery, sortField, sortDir]);

  const unlockedFilteredIds = useMemo(
    () => filteredAndSorted.filter((u) => !u.isLocked).map((u) => u.contractId),
    [filteredAndSorted],
  );

  const allFilteredSelected =
    unlockedFilteredIds.length > 0 &&
    unlockedFilteredIds.every((id) => selectedIds.has(id));

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'amountCc' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ChevronsUpDown className="h-3.5 w-3.5 text-stone-400" />;
    }
    return sortDir === 'asc' ? (
      <ChevronUp className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
    ) : (
      <ChevronDown className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
    );
  };

  const handleCopy = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleExportCsv = () => {
    if (filteredAndSorted.length === 0) return;
    const headers = [
      'contract_id',
      'template_id',
      'locked',
      'created_round',
      'amount_cc',
      'usd_value',
      'daily_burn_cc',
      'lifetime_days',
      'projected_expiry_iso',
      'risk_tier',
    ];
    const rows = filteredAndSorted.map((u) =>
      [
        u.contractId,
        u.templateId,
        u.isLocked ? 'true' : 'false',
        u.createdAtRound,
        u.amountCc.toFixed(10),
        u.usdValue.toFixed(6),
        u.dailyBurnCc.toFixed(6),
        u.lifetimeDays.toFixed(2),
        u.projectedExpiryDate.toISOString(),
        u.riskTier,
      ].join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cancore-utxo-lifeboat-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="utxo-ledger"
      aria-label="Active UTXO holdings ledger"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-sm"
    >
      <div className="flex flex-col gap-3 border-b border-[var(--border)] p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            Active UTXO Ledger
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Select unlocked contracts to simulate consolidation and fee savings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Filter UTXOs by risk tier"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-stone-100 dark:bg-stone-800/80 p-1"
          >
            {(
              [
                ['all', `All (${tierCounts.all})`],
                ['critical', `Critical (${tierCounts.critical})`],
                ['urgent', `Warning (${tierCounts.urgent})`],
                ['watch', `Watch (${tierCounts.watch})`],
                ['healthy', `Healthy (${tierCounts.healthy})`],
              ] as Array<[RiskTier | 'all', string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tierFilter === key}
                onClick={() => onTierFilterChange(key)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  tierFilter === key
                    ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search contract or round"
              aria-label="Search by contract ID or round"
              className="w-44 sm:w-52 h-9 rounded-lg border border-stone-300 dark:border-stone-700 bg-[var(--surface)] pl-8 pr-3 text-xs font-mono text-[var(--text-primary)] placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredAndSorted.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-[var(--surface)] h-9 px-3 text-xs font-medium text-[var(--text-secondary)] hover:bg-stone-50 dark:hover:bg-stone-800 hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            Export CSV
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-6 space-y-3" aria-busy="true" aria-label="Loading UTXO rows">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 gap-4 items-center py-2 border-b border-[var(--border)] last:border-0"
            >
              <div className="col-span-1 h-4 w-4 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
              <div className="col-span-3 h-4 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
              <div className="col-span-2 h-4 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
              <div className="col-span-2 h-4 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
              <div className="col-span-2 h-4 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
              <div className="col-span-2 h-5 rounded-full bg-stone-200 dark:bg-stone-800 animate-pulse" />
            </div>
          ))}
        </div>
      ) : utxos.length === 0 ? (
        <div className="p-12 text-center max-w-md mx-auto space-y-4">
          <Inbox
            className="mx-auto h-12 w-12 text-stone-300 dark:text-stone-600"
            strokeWidth={1.25}
            aria-hidden="true"
          />
          <div className="space-y-1.5">
            <h3 className="text-base font-medium text-[var(--text-primary)]">
              {hasQueried
                ? 'No active UTXOs found'
                : 'No holdings loaded yet'}
            </h3>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {hasQueried
                ? 'Canton Scan returned zero active Amulet contracts for this Party ID at the current record time.'
                : 'Load demo data to inspect sample UTXO lifetimes immediately, or enter your Canton Party ID in Settings.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onLoadSample}
              className="bg-teal-700 hover:bg-teal-800 text-white h-10 px-6 rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              Load Demo Data
            </button>
            <button
              type="button"
              onClick={onGoToSettings}
              className="border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-10 px-4 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              Open Settings
            </button>
            <button
              type="button"
              onClick={onOpenImportModal}
              className="border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-10 px-4 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              Paste JSON
            </button>
          </div>
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            No UTXOs match your current filter
          </p>
          <button
            type="button"
            onClick={() => {
              onTierFilterChange('all');
              setSearchQuery('');
            }}
            className="text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
          >
            Reset table filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-stone-50 dark:bg-stone-800/50 border-b border-[var(--border)]">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all unlocked UTXOs in view"
                    checked={allFilteredSelected}
                    disabled={unlockedFilteredIds.length === 0}
                    onChange={() => {
                      if (allFilteredSelected) {
                        const remaining = Array.from(selectedIds).filter(
                          (id) => !unlockedFilteredIds.includes(id),
                        );
                        onSelectMany(remaining, true);
                      } else {
                        onSelectMany(unlockedFilteredIds, false);
                      }
                    }}
                    className="h-4 w-4 rounded border-stone-300 accent-teal-700 cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium whitespace-nowrap">
                  Contract ID
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('createdAtRound')}
                    className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer uppercase"
                  >
                    Round
                    {renderSortIcon('createdAtRound')}
                  </button>
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('amountCc')}
                    className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer uppercase"
                  >
                    Amount (CC)
                    {renderSortIcon('amountCc')}
                  </button>
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium text-right whitespace-nowrap">
                  USD Value
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium text-right whitespace-nowrap">
                  Daily Fee
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort('lifetimeDays')}
                    className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer uppercase"
                  >
                    Lifetime
                    {renderSortIcon('lifetimeDays')}
                  </button>
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium text-right whitespace-nowrap">
                  Expiry Date
                </th>
                <th className="px-4 py-3 text-xs uppercase tracking-wider text-[var(--text-secondary)] font-medium whitespace-nowrap">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSorted.map((utxo) => {
                const isSelected = selectedIds.has(utxo.contractId);
                const badge = STATUS_BADGES[utxo.riskTier];
                const barWidth = Math.min(
                  100,
                  Math.max(4, (utxo.lifetimeDays / 365.25) * 100),
                );

                return (
                  <tr
                    key={utxo.contractId}
                    className={`border-b border-[var(--border)] last:border-0 transition-colors duration-150 ${
                      isSelected
                        ? 'bg-teal-50/50 dark:bg-teal-950/20'
                        : 'hover:bg-stone-50/50 dark:hover:bg-stone-800/30'
                    }`}
                  >
                    <td className="w-10 px-4 py-3.5">
                      {utxo.isLocked ? (
                        <span
                          title="LockedAmulet cannot be merged until unlocked"
                          className="inline-flex items-center justify-center text-stone-400"
                        >
                          <Lock className="h-4 w-4" strokeWidth={1.75} />
                        </span>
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
                      <div className="inline-flex items-center gap-2">
                        <span title={utxo.contractId}>
                          {truncateId(utxo.contractId, 10, 6)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(utxo.contractId)}
                          aria-label={`Copy contract ID ${utxo.contractId}`}
                          className="text-stone-400 hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer"
                        >
                          {copiedId === utxo.contractId ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-sm text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {utxo.createdAtRound > 0
                        ? utxo.createdAtRound.toLocaleString('en-US')
                        : '—'}
                    </td>

                    <td className="px-4 py-3.5 text-sm text-right font-mono tabular-nums font-medium text-[var(--text-primary)] whitespace-nowrap">
                      {formatCc(utxo.amountCc)}
                    </td>

                    <td className="px-4 py-3.5 text-sm text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {formatUsd(utxo.usdValue)}
                    </td>

                    <td className="px-4 py-3.5 text-sm text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {formatCc(utxo.dailyBurnCc)} CC
                    </td>

                    <td className="px-4 py-3.5 text-sm text-right whitespace-nowrap">
                      <div className="inline-flex flex-col items-end gap-1.5 min-w-[84px]">
                        <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">
                          {formatDays(utxo.lifetimeDays)}
                        </span>
                        <div className="w-20 h-1 bg-stone-200 dark:bg-stone-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${badge.barClass}`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-sm text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {formatShortDate(utxo.projectedExpiryDate)}
                    </td>

                    <td className="px-4 py-3.5 text-sm whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${badge.badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`}
                          aria-hidden="true"
                        />
                        {badge.label}
                      </span>
                      {utxo.isLocked && (
                        <span className="ml-2 text-xs text-[var(--text-secondary)]">
                          Locked
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
