import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, X } from 'lucide-react';
import { TopBar, type NavTab } from './components/TopBar';
import { QueryControlBar } from './components/QueryControlBar';
import { KpiStrip } from './components/KpiStrip';
import { RunwayChart } from './components/RunwayChart';
import { MergePlanner } from './components/MergePlanner';
import { UtxoTable } from './components/UtxoTable';
import { PasteJsonModal } from './components/PasteJsonModal';
import { FeeModelSection } from './components/FeeModelSection';
import {
  buildSampleScanHoldingsJson,
  DEFAULT_MIGRATION_ID,
  DEFAULT_SCAN_API_BASE_URL,
  fetchCantonHoldings,
  parseScanHoldingsPayload,
} from './services/cantonScanApi';
import type {
  DataSourceMode,
  EconomicParams,
  RawUtxoHolding,
  RiskTier,
} from './types/canton';
import {
  analyzeUtxos,
  buildMergeRecommendation,
  DEFAULT_ECONOMIC_PARAMS,
  simulateMerge,
  summarizePortfolio,
} from './utils/lifeboatMath';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [isDark, setIsDark] = useState(false);

  const [partyId, setPartyId] = useState('');
  const [scanBaseUrl, setScanBaseUrl] = useState(DEFAULT_SCAN_API_BASE_URL);
  const [migrationId, setMigrationId] = useState(DEFAULT_MIGRATION_ID);
  const [params, setParams] = useState<EconomicParams>(DEFAULT_ECONOMIC_PARAMS);

  const [rawUtxos, setRawUtxos] = useState<RawUtxoHolding[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);
  const [hasQueried, setHasQueried] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [dataSourceMode, setDataSourceMode] = useState<DataSourceMode | null>(
    null,
  );
  const [pagesFetched, setPagesFetched] = useState(0);

  const [tierFilter, setTierFilter] = useState<RiskTier | 'all'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Auto-dismiss error toast after 5s
  useEffect(() => {
    if (!toastError) return;
    const timer = window.setTimeout(() => {
      setToastError(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [toastError]);

  const analyzedUtxos = useMemo(
    () => analyzeUtxos(rawUtxos, params),
    [rawUtxos, params],
  );

  const summary = useMemo(
    () => summarizePortfolio(analyzedUtxos, params),
    [analyzedUtxos, params],
  );

  const recommendation = useMemo(
    () => buildMergeRecommendation(analyzedUtxos, params),
    [analyzedUtxos, params],
  );

  const selectedUnlockedUtxos = useMemo(
    () =>
      analyzedUtxos.filter(
        (u) => !u.isLocked && selectedIds.has(u.contractId),
      ),
    [analyzedUtxos, selectedIds],
  );

  const lockedSelectedCount = useMemo(
    () =>
      analyzedUtxos.filter(
        (u) => u.isLocked && selectedIds.has(u.contractId),
      ).length,
    [analyzedUtxos, selectedIds],
  );

  const customSimulation = useMemo(() => {
    if (selectedUnlockedUtxos.length === 0) return null;
    return simulateMerge(selectedUnlockedUtxos, params);
  }, [selectedUnlockedUtxos, params]);

  const handleFetchHoldings = useCallback(async () => {
    if (!partyId.trim()) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setToastError(null);
    setHasQueried(true);

    try {
      const result = await fetchCantonHoldings({
        baseUrl: scanBaseUrl,
        migrationId,
        ownerPartyId: partyId,
        signal: controller.signal,
      });

      setRawUtxos(result.utxos);
      setLastSyncedAt(result.recordTime);
      setDataSourceMode('live');
      setPagesFetched(result.pagesFetched);
      setSelectedIds(new Set());
      setTierFilter('all');
      setActiveTab('dashboard');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setToastError(
        err instanceof Error
          ? err.message
          : 'Failed to fetch holdings from Canton Scan API.',
      );
      setRawUtxos([]);
    } finally {
      setIsLoading(false);
    }
  }, [partyId, scanBaseUrl, migrationId]);

  const handleImportJson = useCallback(
    (jsonText: string) => {
      const parsedJson: unknown = JSON.parse(jsonText);
      const { utxos } = parseScanHoldingsPayload(
        parsedJson,
        partyId.trim() || 'imported-party',
      );
      setRawUtxos(utxos);
      setToastError(null);
      setHasQueried(true);
      setLastSyncedAt(new Date().toISOString());
      setDataSourceMode('pasted');
      setPagesFetched(1);
      setSelectedIds(new Set());
      setTierFilter('all');
      setActiveTab('dashboard');
    },
    [partyId],
  );

  const handleLoadSample = useCallback(() => {
    const sampleParty =
      'validator-treasury::1220df4d3b75e0f5c9991d6137ce91979b79b680c3a54cd76d5afbba31383f6d2357';
    const samplePayload = buildSampleScanHoldingsJson(sampleParty);
    const { utxos } = parseScanHoldingsPayload(samplePayload, sampleParty);

    setPartyId(sampleParty);
    setParams(DEFAULT_ECONOMIC_PARAMS);
    setRawUtxos(utxos);
    setToastError(null);
    setHasQueried(true);
    setLastSyncedAt(samplePayload.record_time);
    setDataSourceMode('sample');
    setPagesFetched(1);
    setSelectedIds(new Set());
    setTierFilter('all');
  }, []);

  const handleToggleSelect = useCallback((contractId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(contractId)) {
        next.delete(contractId);
      } else {
        next.add(contractId);
      }
      return next;
    });
  }, []);

  const handleSelectMany = useCallback((ids: string[], replace = false) => {
    setSelectedIds((prev) => {
      const next = replace ? new Set<string>() : new Set(prev);
      for (const id of ids) {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleSelectAtRisk = useCallback(() => {
    const atRiskUnlocked = analyzedUtxos
      .filter((u) => !u.isLocked && u.isAtRisk)
      .map((u) => u.contractId);
    setSelectedIds(new Set(atRiskUnlocked));
    setActiveTab('merge');
  }, [analyzedUtxos]);

  const handleApplyRecommendation = useCallback(() => {
    if (!recommendation) return;
    setSelectedIds(new Set(recommendation.recommendedIds));
  }, [recommendation]);

  const handleClearSelection = useCallback(() => {
    setSelectedIds(new Set());
  }, []);

  const sourceLabel =
    dataSourceMode === 'live'
      ? 'Live Canton Scan API'
      : dataSourceMode === 'pasted'
        ? 'Imported JSON'
        : dataSourceMode === 'sample'
          ? 'Demo Portfolio'
          : null;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Navbar */}
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        atRiskCount={summary.atRiskCount}
      />

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* DashboardTab */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                  Portfolio Overview
                </h1>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Monitor active Canton Coin UTXO lifetimes and prevent{' '}
                  <code className="font-mono text-xs text-[var(--text-primary)]">
                    Amulet_ExpireV2
                  </code>{' '}
                  dust burns.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {sourceLabel && lastSyncedAt && (
                  <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                    {sourceLabel} · CC ${params.ccUsdPrice}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-9 px-3.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Configure Source
                </button>
              </div>
            </div>

            <KpiStrip
              summary={summary}
              params={params}
              isLoading={isLoading}
              onSelectAtRisk={handleSelectAtRisk}
            />

            <RunwayChart
              utxos={analyzedUtxos}
              params={params}
              isLoading={isLoading}
              activeFilter={tierFilter}
              onFilterByTier={setTierFilter}
              showHistogram={false}
            />

            <UtxoTable
              utxos={analyzedUtxos}
              isLoading={isLoading}
              hasQueried={hasQueried}
              tierFilter={tierFilter}
              onTierFilterChange={setTierFilter}
              selectedIds={selectedIds}
              onToggleSelect={handleToggleSelect}
              onSelectMany={handleSelectMany}
              onOpenImportModal={() => setIsImportModalOpen(true)}
              onLoadSample={handleLoadSample}
              onGoToSettings={() => setActiveTab('settings')}
            />
          </div>
        )}

        {/* MergePlannerTab */}
        {activeTab === 'merge' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Merge Planner
              </h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Simulate consolidating small UTXOs into a single contract to
                extend lifetime and cut holding fee drag.
              </p>
            </div>

            <MergePlanner
              utxos={analyzedUtxos}
              params={params}
              onTargetRunwayChange={(days) =>
                setParams((prev) => ({ ...prev, targetRunwayDays: days }))
              }
              recommendation={recommendation}
              customSimulation={customSimulation}
              selectedIds={selectedIds}
              selectedCount={selectedUnlockedUtxos.length}
              lockedSelectedCount={lockedSelectedCount}
              onToggleSelect={handleToggleSelect}
              onSelectAtRisk={handleSelectAtRisk}
              onApplyRecommendation={handleApplyRecommendation}
              onClearSelection={handleClearSelection}
              onLoadSample={handleLoadSample}
              onGoToSettings={() => setActiveTab('settings')}
            />
          </div>
        )}

        {/* AnalyticsTab */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Portfolio Analytics
              </h1>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Inspect risk horizon breakdown, tier distribution, and contract
                lifetime histograms.
              </p>
            </div>

            {analyzedUtxos.length === 0 && !isLoading ? (
              <div className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 rounded-xl shadow-sm p-12 text-center max-w-lg mx-auto space-y-4">
                <BarChart3
                  className="mx-auto h-12 w-12 text-stone-300 dark:text-stone-600"
                  strokeWidth={1.25}
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <h2 className="text-base font-medium text-[var(--text-primary)]">
                    No analytics data loaded
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Load demo data or query a Canton Party ID in Settings to view
                    charts and the lifetime distribution histogram.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="bg-teal-700 hover:bg-teal-800 text-white h-10 px-6 rounded-lg text-sm font-medium transition-colors cursor-pointer"
                  >
                    Load Demo Data
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-10 px-4 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    Open Settings
                  </button>
                </div>
              </div>
            ) : (
              <RunwayChart
                utxos={analyzedUtxos}
                params={params}
                isLoading={isLoading}
                activeFilter={tierFilter}
                onFilterByTier={(tier) => {
                  setTierFilter(tier);
                  setActiveTab('dashboard');
                }}
                showHistogram={true}
              />
            )}

            <FeeModelSection params={params} />
          </div>
        )}

        {/* SettingsTab */}
        {activeTab === 'settings' && (
          <QueryControlBar
            partyId={partyId}
            onPartyIdChange={setPartyId}
            scanBaseUrl={scanBaseUrl}
            onScanBaseUrlChange={setScanBaseUrl}
            migrationId={migrationId}
            onMigrationIdChange={setMigrationId}
            params={params}
            onParamsChange={setParams}
            onFetchHoldings={handleFetchHoldings}
            onResetDemoData={handleLoadSample}
            onOpenImportModal={() => setIsImportModalOpen(true)}
            isLoading={isLoading}
            lastSyncedAt={lastSyncedAt}
            dataSourceMode={dataSourceMode}
            pagesFetched={pagesFetched}
            isDark={isDark}
            onToggleDark={() => setIsDark((prev) => !prev)}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-200 dark:border-stone-800 mt-12 py-8 text-center text-xs text-[var(--text-secondary)] px-4">
        <p>
          Cancore UTXO Lifeboat · Read-only holding fee estimator for Canton
          Network CC holders. Holding fee rates and CC market prices are
          user-configured estimates; verify contract state in your Canton wallet
          before submitting transfers.{' '}
          <a
            href="https://docs.sync.global/"
            target="_blank"
            rel="noreferrer"
            className="text-teal-700 dark:text-teal-400 hover:underline font-medium"
          >
            Canton Network Docs
          </a>
        </p>
      </footer>

      {/* Error Toast (bottom-right, auto-dismiss after 5s) */}
      {toastError && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed bottom-5 right-5 z-50 max-w-md bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 rounded-lg shadow-lg p-4 flex items-start gap-3"
        >
          <div className="flex-1 text-xs leading-relaxed">
            <p className="font-semibold mb-0.5">Scan API Request Failed</p>
            <p>{toastError}</p>
          </div>
          <button
            type="button"
            onClick={() => setToastError(null)}
            aria-label="Dismiss error notification"
            className="rounded p-1 text-red-600 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 transition-colors duration-150 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <PasteJsonModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImportJson={handleImportJson}
      />
    </div>
  );
}
