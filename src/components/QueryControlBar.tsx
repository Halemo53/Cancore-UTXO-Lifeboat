import { useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, Moon, RotateCcw, Sun } from 'lucide-react';
import type { DataSourceMode, EconomicParams } from '../types/canton';
import { DEFAULT_ECONOMIC_PARAMS } from '../utils/lifeboatMath';
import {
  DEFAULT_MIGRATION_ID,
  DEFAULT_SCAN_API_BASE_URL,
} from '../services/cantonScanApi';

interface QueryControlBarProps {
  partyId: string;
  onPartyIdChange: (value: string) => void;
  scanBaseUrl: string;
  onScanBaseUrlChange: (value: string) => void;
  migrationId: number;
  onMigrationIdChange: (value: number) => void;
  params: EconomicParams;
  onParamsChange: (next: EconomicParams) => void;
  onFetchHoldings: () => void;
  onResetDemoData: () => void;
  onOpenImportModal: () => void;
  isLoading: boolean;
  lastSyncedAt: string | null;
  dataSourceMode: DataSourceMode | null;
  pagesFetched: number;
  isDark: boolean;
  onToggleDark: () => void;
}

export function QueryControlBar({
  partyId,
  onPartyIdChange,
  scanBaseUrl,
  onScanBaseUrlChange,
  migrationId,
  onMigrationIdChange,
  params,
  onParamsChange,
  onFetchHoldings,
  onResetDemoData,
  onOpenImportModal,
  isLoading,
  lastSyncedAt,
  dataSourceMode,
  pagesFetched,
  isDark,
  onToggleDark,
}: QueryControlBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onFetchHoldings();
  };

  const isDefaultParams =
    params.ccUsdPrice === DEFAULT_ECONOMIC_PARAMS.ccUsdPrice &&
    params.annualHoldingFeeUsdPerUtxo ===
      DEFAULT_ECONOMIC_PARAMS.annualHoldingFeeUsdPerUtxo &&
    params.alertThresholdDays === DEFAULT_ECONOMIC_PARAMS.alertThresholdDays;

  const sourceLabel =
    dataSourceMode === 'live'
      ? 'Live Canton Scan API'
      : dataSourceMode === 'pasted'
        ? 'Imported JSON'
        : dataSourceMode === 'sample'
          ? 'Demo Portfolio'
          : null;

  return (
    <div className="space-y-6">
      {/* Main Input Panel */}
      <section
        aria-label="Canton Scan query and fee parameters"
        className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 rounded-xl p-6 shadow-sm"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Settings &amp; Data Source
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Configure your Canton party identifier, Scan endpoint, and holding fee
              assumptions.
            </p>
          </div>

          {sourceLabel && lastSyncedAt && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] font-mono tabular-nums">
              <span>{sourceLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Migration {migrationId}</span>
              {pagesFetched > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {pagesFetched} {pagesFetched === 1 ? 'page' : 'pages'}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {new Date(lastSyncedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="party-id-input"
                className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
              >
                Owner Party ID
              </label>
              <input
                id="party-id-input"
                type="text"
                value={partyId}
                onChange={(e) => onPartyIdChange(e.target.value)}
                placeholder="validator-name::1220b1431ef2..."
                className="w-full h-10 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-[var(--surface)] text-sm font-mono text-[var(--text-primary)] placeholder:text-stone-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 transition"
                spellCheck={false}
                autoComplete="off"
              />
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                Your Canton party identifier (starts with a validator name followed by ::)
              </p>
            </div>

            <div>
              <label
                htmlFor="cc-usd-price"
                className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
              >
                CC / USD Price
              </label>
              <input
                id="cc-usd-price"
                type="number"
                min={0.000001}
                step={0.001}
                value={params.ccUsdPrice}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  onParamsChange({
                    ...params,
                    ccUsdPrice: Number.isFinite(val) && val >= 0 ? val : 0,
                  });
                }}
                className="w-full h-10 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-[var(--surface)] text-sm font-mono tabular-nums text-[var(--text-primary)] focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 transition"
              />
              <p className="mt-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
                1 CC = ${params.ccUsdPrice} USD
              </p>
            </div>

            <div>
              <label
                htmlFor="annual-holding-fee"
                className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
              >
                Annual Fee / UTXO (USD)
              </label>
              <input
                id="annual-holding-fee"
                type="number"
                min={0}
                step={0.1}
                value={params.annualHoldingFeeUsdPerUtxo}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  onParamsChange({
                    ...params,
                    annualHoldingFeeUsdPerUtxo:
                      Number.isFinite(val) && val >= 0 ? val : 0,
                  });
                }}
                className="w-full h-10 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-[var(--surface)] text-sm font-mono tabular-nums text-[var(--text-primary)] focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 transition"
              />
              <p className="mt-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
                {params.ccUsdPrice > 0
                  ? `${Math.round(params.annualHoldingFeeUsdPerUtxo / params.ccUsdPrice).toLocaleString('en-US')} CC/yr burn per contract`
                  : 'Enter CC price above zero'}
              </p>
            </div>
          </div>

          {showAdvanced && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/50 p-4">
              <div className="md:col-span-6">
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="scan-base-url"
                    className="text-xs font-medium text-[var(--text-primary)]"
                  >
                    Scan API Base URL
                  </label>
                  {scanBaseUrl !== DEFAULT_SCAN_API_BASE_URL && (
                    <button
                      type="button"
                      onClick={() => onScanBaseUrlChange(DEFAULT_SCAN_API_BASE_URL)}
                      className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      Restore SV-1 Default
                    </button>
                  )}
                </div>
                <input
                  id="scan-base-url"
                  type="url"
                  value={scanBaseUrl}
                  onChange={(e) => onScanBaseUrlChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-[var(--surface)] text-xs font-mono text-[var(--text-primary)] focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 transition"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="migration-id-input"
                  className="block text-xs font-medium text-[var(--text-primary)] mb-1.5"
                >
                  Migration ID
                </label>
                <input
                  id="migration-id-input"
                  type="number"
                  min={0}
                  step={1}
                  value={migrationId}
                  onChange={(e) => {
                    const next = Number.parseInt(e.target.value, 10);
                    onMigrationIdChange(
                      Number.isFinite(next) && next >= 0 ? next : DEFAULT_MIGRATION_ID,
                    );
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-[var(--surface)] text-sm font-mono tabular-nums text-[var(--text-primary)] focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 transition"
                />
              </div>

              <div className="md:col-span-3">
                <label
                  htmlFor="alert-threshold-days"
                  className="block text-xs font-medium text-[var(--text-primary)] mb-1.5"
                >
                  Alert Window (Days)
                </label>
                <input
                  id="alert-threshold-days"
                  type="number"
                  min={1}
                  max={365}
                  step={1}
                  value={params.alertThresholdDays}
                  onChange={(e) => {
                    const val = Number.parseInt(e.target.value, 10);
                    onParamsChange({
                      ...params,
                      alertThresholdDays:
                        Number.isFinite(val) && val >= 1 ? val : 30,
                    });
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-stone-300 dark:border-stone-700 bg-[var(--surface)] text-sm font-mono tabular-nums text-[var(--text-primary)] focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 transition"
                />
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 pt-2 border-t border-stone-200 dark:border-stone-800 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowAdvanced((prev) => !prev)}
                aria-expanded={showAdvanced}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer py-1"
              >
                {showAdvanced ? (
                  <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                )}
                Endpoint &amp; Alert Settings
              </button>

              {!isDefaultParams && (
                <button
                  type="button"
                  onClick={() =>
                    onParamsChange({
                      ...DEFAULT_ECONOMIC_PARAMS,
                      targetRunwayDays: params.targetRunwayDays,
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.75} />
                  Reset fee defaults
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenImportModal}
                className="border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-10 px-4 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap cursor-pointer"
              >
                Paste JSON
              </button>

              <button
                type="button"
                onClick={onResetDemoData}
                className="border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-10 px-4 rounded-lg text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap cursor-pointer"
              >
                Reset demo data
              </button>

              <button
                type="submit"
                disabled={isLoading || !partyId.trim()}
                className="bg-teal-700 hover:bg-teal-800 disabled:bg-stone-300 dark:disabled:bg-stone-700 disabled:text-stone-500 disabled:cursor-not-allowed text-white h-10 px-6 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
              >
                {isLoading ? 'Analyzing…' : 'Analyze'}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Appearance & Theme Settings Card */}
      <section
        aria-label="Appearance settings"
        className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 rounded-xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
            Appearance
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
            Switch between warm light surface and dark slate mode.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleDark}
          role="switch"
          aria-checked={isDark}
          className="inline-flex items-center gap-2.5 border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 h-10 px-4 rounded-lg text-sm font-medium text-[var(--text-primary)] transition-colors cursor-pointer self-start sm:self-auto"
        >
          {isDark ? (
            <>
              <Sun className="h-4 w-4 text-amber-500" strokeWidth={1.75} />
              <span>Dark mode enabled</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-stone-500" strokeWidth={1.75} />
              <span>Light mode enabled</span>
            </>
          )}
        </button>
      </section>
    </div>
  );
}
