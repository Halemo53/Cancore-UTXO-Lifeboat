import { useMemo, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import type { AnalyzedUtxo, EconomicParams, RiskTier } from '../types/canton';
import { formatCc, formatUsd } from '../utils/lifeboatMath';

interface RunwayChartProps {
  utxos: AnalyzedUtxo[];
  params: EconomicParams;
  isLoading: boolean;
  activeFilter: RiskTier | 'all';
  onFilterByTier: (tier: RiskTier | 'all') => void;
  showHistogram?: boolean;
}

interface BarBucket {
  id: string;
  tier: RiskTier;
  shortLabel: string;
  label: string;
  color: string;
  count: number;
  totalCc: number;
  totalUsd: number;
}

interface HistogramBucket {
  id: string;
  rangeLabel: string;
  description: string;
  color: string;
  count: number;
  totalCc: number;
  totalUsd: number;
}

interface DonutSlice {
  tier: RiskTier;
  label: string;
  color: string;
  totalCc: number;
  count: number;
  pct: number;
}

function roundedTopRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): string {
  if (height <= 0) return '';
  const r = Math.min(radius, width / 2, height);
  return [
    `M ${x} ${y + height}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    `L ${x + width - r} ${y}`,
    `Q ${x + width} ${y} ${x + width} ${y + r}`,
    `L ${x + width} ${y + height}`,
    'Z',
  ].join(' ');
}

export function RunwayChart({
  utxos,
  params,
  isLoading,
  activeFilter,
  onFilterByTier,
  showHistogram = false,
}: RunwayChartProps) {
  const [hoveredBarId, setHoveredBarId] = useState<string | null>(null);
  const [hoveredHistId, setHoveredHistId] = useState<string | null>(null);
  const [hoveredSliceTier, setHoveredSliceTier] = useState<RiskTier | null>(null);
  const [showBarHelp, setShowBarHelp] = useState(false);
  const [showPieHelp, setShowPieHelp] = useState(false);
  const [showHistHelp, setShowHistHelp] = useState(false);

  const buckets = useMemo<BarBucket[]>(() => {
    const specs: Array<{
      id: string;
      tier: RiskTier;
      shortLabel: string;
      label: string;
      color: string;
      predicate: (days: number) => boolean;
    }> = [
      {
        id: 'critical',
        tier: 'critical',
        shortLabel: '< 7d',
        label: 'Critical (< 7 days)',
        color: '#DC2626',
        predicate: (d) => d < 7,
      },
      {
        id: 'urgent',
        tier: 'urgent',
        shortLabel: '7–30d',
        label: 'Warning (7–30 days)',
        color: '#D97706',
        predicate: (d) => d >= 7 && d < 30,
      },
      {
        id: 'watch',
        tier: 'watch',
        shortLabel: '30–90d',
        label: 'Watch (30–90 days)',
        color: '#78716C',
        predicate: (d) => d >= 30 && d < 90,
      },
      {
        id: 'healthy-mid',
        tier: 'healthy',
        shortLabel: '90–365d',
        label: 'Healthy (90–365 days)',
        color: '#0F766E',
        predicate: (d) => d >= 90 && d < 365.25,
      },
      {
        id: 'healthy-long',
        tier: 'healthy',
        shortLabel: '365d+',
        label: 'Healthy (365+ days)',
        color: '#059669',
        predicate: (d) => d >= 365.25,
      },
    ];

    return specs.map((spec) => {
      const matched = utxos.filter((u) => spec.predicate(u.lifetimeDays));
      return {
        id: spec.id,
        tier: spec.tier,
        shortLabel: spec.shortLabel,
        label: spec.label,
        color: spec.color,
        count: matched.length,
        totalCc: matched.reduce((s, u) => s + u.amountCc, 0),
        totalUsd: matched.reduce((s, u) => s + u.usdValue, 0),
      };
    });
  }, [utxos]);

  const histogramBuckets = useMemo<HistogramBucket[]>(() => {
    const specs: Array<{
      id: string;
      rangeLabel: string;
      description: string;
      color: string;
      predicate: (days: number) => boolean;
    }> = [
      {
        id: 'h-0-10',
        rangeLabel: '0–10 days',
        description: 'Immediate burn zone (0–10 days)',
        color: '#DC2626',
        predicate: (d) => d >= 0 && d < 10,
      },
      {
        id: 'h-10-30',
        rangeLabel: '10–30 days',
        description: 'Short-term warning (10–30 days)',
        color: '#D97706',
        predicate: (d) => d >= 10 && d < 30,
      },
      {
        id: 'h-30-90',
        rangeLabel: '30–90 days',
        description: 'Watch window (30–90 days)',
        color: '#78716C',
        predicate: (d) => d >= 30 && d < 90,
      },
      {
        id: 'h-90-180',
        rangeLabel: '90–180 days',
        description: 'Medium runway (90–180 days)',
        color: '#0F766E',
        predicate: (d) => d >= 90 && d < 180,
      },
      {
        id: 'h-180-plus',
        rangeLabel: '180+ days',
        description: 'Long-term runway (180+ days)',
        color: '#059669',
        predicate: (d) => d >= 180,
      },
    ];

    return specs.map((spec) => {
      const matched = utxos.filter((u) => spec.predicate(u.lifetimeDays));
      return {
        id: spec.id,
        rangeLabel: spec.rangeLabel,
        description: spec.description,
        color: spec.color,
        count: matched.length,
        totalCc: matched.reduce((s, u) => s + u.amountCc, 0),
        totalUsd: matched.reduce((s, u) => s + u.usdValue, 0),
      };
    });
  }, [utxos]);

  const maxCount = useMemo(
    () => Math.max(1, ...buckets.map((b) => b.count)),
    [buckets],
  );

  const maxHistCount = useMemo(
    () => Math.max(1, ...histogramBuckets.map((b) => b.count)),
    [histogramBuckets],
  );

  const totalCc = useMemo(
    () => utxos.reduce((sum, u) => sum + u.amountCc, 0),
    [utxos],
  );

  const donutSlices = useMemo<DonutSlice[]>(() => {
    const tiers: Array<{ tier: RiskTier; label: string; color: string }> = [
      { tier: 'healthy', label: 'Healthy', color: '#0F766E' },
      { tier: 'watch', label: 'Watch', color: '#78716C' },
      { tier: 'urgent', label: 'Warning', color: '#D97706' },
      { tier: 'critical', label: 'Critical', color: '#DC2626' },
    ];

    return tiers.map((t) => {
      const matched = utxos.filter((u) => u.riskTier === t.tier);
      const cc = matched.reduce((s, u) => s + u.amountCc, 0);
      return {
        tier: t.tier,
        label: t.label,
        color: t.color,
        totalCc: cc,
        count: matched.length,
        pct: totalCc > 0 ? (cc / totalCc) * 100 : 0,
      };
    });
  }, [utxos, totalCc]);

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[300, 280].map((h, i) => (
            <div
              key={i}
              className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 rounded-xl p-6 shadow-sm space-y-4"
            >
              <div className="h-5 w-44 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
              <div
                className="w-full rounded-lg bg-stone-100 dark:bg-stone-800/60 animate-pulse"
                style={{ height: `${h}px` }}
              />
            </div>
          ))}
        </div>
        {showHistogram && (
          <div className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 rounded-xl p-6 shadow-sm space-y-4">
            <div className="h-5 w-52 rounded bg-stone-200 dark:bg-stone-800 animate-pulse" />
            <div className="w-full h-[280px] rounded-lg bg-stone-100 dark:bg-stone-800/60 animate-pulse" />
          </div>
        )}
      </div>
    );
  }

  if (utxos.length === 0) {
    return null;
  }

  const hoveredBar = buckets.find((b) => b.id === hoveredBarId) ?? null;
  const hoveredHist =
    histogramBuckets.find((b) => b.id === hoveredHistId) ?? null;

  const chartLeft = 36;
  const chartRight = 500;
  const chartTop = 18;
  const chartBottom = 220;
  const plotWidth = chartRight - chartLeft;
  const plotHeight = chartBottom - chartTop;
  const slotWidth = plotWidth / buckets.length;
  const barWidth = Math.min(54, slotWidth * 0.54);

  const histLeft = 40;
  const histRight = 840;
  const histTop = 18;
  const histBottom = 220;
  const histPlotW = histRight - histLeft;
  const histPlotH = histBottom - histTop;
  const histSlotW = histPlotW / histogramBuckets.length;
  const histBarW = Math.min(86, histSlotW * 0.56);

  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  const donutRadius = 70;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let cumulativeOffset = 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart Card */}
        <section
          aria-label="UTXO runway bar chart"
          className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow duration-200"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Risk Horizon Breakdown
            </h2>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowBarHelp((p) => !p)}
                onMouseEnter={() => setShowBarHelp(true)}
                onMouseLeave={() => setShowBarHelp(false)}
                aria-label="Explain risk horizon bar chart"
                className="text-stone-400 hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer p-1"
              >
                <HelpCircle className="h-4 w-4" strokeWidth={1.75} />
              </button>
              {showBarHelp && (
                <div className="absolute right-0 top-7 z-20 w-60 rounded-lg border border-stone-200 dark:border-stone-800 bg-[var(--surface)] p-3 text-xs text-[var(--text-secondary)] shadow-md">
                  Count of active UTXOs grouped by remaining days before{' '}
                  <code className="font-mono">Amulet_ExpireV2</code>. Click any bar
                  to filter.
                </div>
              )}
            </div>
          </div>

          <div className="min-h-[20px] mb-1 text-xs text-[var(--text-secondary)] font-mono tabular-nums">
            {hoveredBar ? (
              <span className="text-[var(--text-primary)]">
                {hoveredBar.label}: {hoveredBar.count} UTXOs ·{' '}
                {formatCc(hoveredBar.totalCc)} CC ({formatUsd(hoveredBar.totalUsd)})
              </span>
            ) : (
              <span>Alert threshold set at {params.alertThresholdDays} days</span>
            )}
          </div>

          <div className="w-full h-[300px]">
            <svg
              viewBox="0 0 520 250"
              className="w-full h-full overflow-visible"
              role="img"
              aria-label="Bar chart of UTXO counts by remaining lifetime"
            >
              {yTicks.map((t) => {
                const y = chartBottom - t * plotHeight;
                const tickVal = Math.round(t * maxCount);
                return (
                  <g key={t}>
                    <line
                      x1={chartLeft}
                      x2={chartRight}
                      y1={y}
                      y2={y}
                      className="stroke-[#E7E5E4] dark:stroke-[#292524]"
                      strokeWidth="1"
                      strokeDasharray={t === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={chartLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[var(--text-secondary)] text-[11px] font-mono tabular-nums"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {buckets.map((bucket, idx) => {
                const barH =
                  bucket.count > 0
                    ? Math.max(8, (bucket.count / maxCount) * plotHeight)
                    : 0;
                const x =
                  chartLeft + idx * slotWidth + (slotWidth - barWidth) / 2;
                const y = chartBottom - barH;
                const isActive =
                  activeFilter !== 'all' && activeFilter === bucket.tier;

                return (
                  <g
                    key={bucket.id}
                    onMouseEnter={() => setHoveredBarId(bucket.id)}
                    onMouseLeave={() => setHoveredBarId(null)}
                    onClick={() =>
                      onFilterByTier(
                        activeFilter === bucket.tier ? 'all' : bucket.tier,
                      )
                    }
                    className="cursor-pointer"
                  >
                    <rect
                      x={chartLeft + idx * slotWidth}
                      y={chartTop}
                      width={slotWidth}
                      height={plotHeight}
                      fill="transparent"
                    />
                    {barH > 0 && (
                      <path
                        d={roundedTopRectPath(x, y, barWidth, barH, 4)}
                        fill={bucket.color}
                        opacity={
                          activeFilter !== 'all' && !isActive
                            ? 0.35
                            : hoveredBarId && hoveredBarId !== bucket.id
                              ? 0.75
                              : 1
                        }
                        className="transition-opacity duration-150"
                      />
                    )}
                    {bucket.count > 0 && (
                      <text
                        x={x + barWidth / 2}
                        y={y - 6}
                        textAnchor="middle"
                        className="fill-[var(--text-primary)] text-[11px] font-mono font-medium tabular-nums"
                      >
                        {bucket.count}
                      </text>
                    )}
                    <text
                      x={x + barWidth / 2}
                      y={chartBottom + 18}
                      textAnchor="middle"
                      className="fill-[var(--text-secondary)] text-[11px] font-medium"
                    >
                      {bucket.shortLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Donut Pie Chart Card */}
        <section
          aria-label="Canton Coin balance by health tier"
          className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow duration-200 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
              Balance by Health Tier
            </h2>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowPieHelp((p) => !p)}
                onMouseEnter={() => setShowPieHelp(true)}
                onMouseLeave={() => setShowPieHelp(false)}
                aria-label="Explain balance by health tier chart"
                className="text-stone-400 hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer p-1"
              >
                <HelpCircle className="h-4 w-4" strokeWidth={1.75} />
              </button>
              {showPieHelp && (
                <div className="absolute right-0 top-7 z-20 w-60 rounded-lg border border-stone-200 dark:border-stone-800 bg-[var(--surface)] p-3 text-xs text-[var(--text-secondary)] shadow-md">
                  Share of total Canton Coin balance across risk tiers. Center
                  label shows total active CC.
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center h-[280px]">
            <svg
              viewBox="0 0 200 200"
              className="w-[200px] h-[200px] shrink-0"
              role="img"
              aria-label="Donut chart of Canton Coin balance by health status"
            >
              <circle
                cx="100"
                cy="100"
                r={donutRadius}
                fill="none"
                className="stroke-stone-100 dark:stroke-stone-800"
                strokeWidth="20"
              />

              {donutSlices.map((slice) => {
                if (slice.totalCc <= 0 || totalCc <= 0) return null;
                const segLen = (slice.totalCc / totalCc) * donutCircumference;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += segLen;

                return (
                  <circle
                    key={slice.tier}
                    cx="100"
                    cy="100"
                    r={donutRadius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth="20"
                    strokeDasharray={`${segLen} ${donutCircumference - segLen}`}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 100 100)"
                    opacity={
                      hoveredSliceTier && hoveredSliceTier !== slice.tier ? 0.45 : 1
                    }
                    onMouseEnter={() => setHoveredSliceTier(slice.tier)}
                    onMouseLeave={() => setHoveredSliceTier(null)}
                    onClick={() =>
                      onFilterByTier(
                        activeFilter === slice.tier ? 'all' : slice.tier,
                      )
                    }
                    className="cursor-pointer transition-opacity duration-150"
                  />
                );
              })}

              <text
                x="100"
                y="96"
                textAnchor="middle"
                className="fill-[var(--text-primary)] text-[14px] font-mono font-semibold tabular-nums"
              >
                {formatCc(totalCc)}
              </text>
              <text
                x="100"
                y="114"
                textAnchor="middle"
                className="fill-[var(--text-secondary)] text-[10px] uppercase tracking-wider font-medium"
              >
                Total CC
              </text>
            </svg>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs">
              {donutSlices.map((slice) => (
                <button
                  key={slice.tier}
                  type="button"
                  onClick={() =>
                    onFilterByTier(
                      activeFilter === slice.tier ? 'all' : slice.tier,
                    )
                  }
                  onMouseEnter={() => setHoveredSliceTier(slice.tier)}
                  onMouseLeave={() => setHoveredSliceTier(null)}
                  className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: slice.color }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[var(--text-primary)]">
                    {slice.label}
                  </span>
                  <span className="font-mono tabular-nums">
                    {slice.pct.toFixed(0)}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Analytics Tab: Lifetime Distribution Histogram (0-10, 10-30, 30-90, 90-180, 180+ days) */}
      {showHistogram && (
        <section
          aria-label="Lifetime distribution histogram"
          className="bg-[var(--surface)] border border-stone-200 dark:border-stone-800 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow duration-200"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                Lifetime distribution
              </h2>
              <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                Histogram across 0–10, 10–30, 30–90, 90–180, and 180+ day survival buckets
              </p>
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowHistHelp((p) => !p)}
                onMouseEnter={() => setShowHistHelp(true)}
                onMouseLeave={() => setShowHistHelp(false)}
                aria-label="Explain lifetime distribution histogram"
                className="text-stone-400 hover:text-[var(--text-primary)] transition-colors duration-150 cursor-pointer p-1"
              >
                <HelpCircle className="h-4 w-4" strokeWidth={1.75} />
              </button>
              {showHistHelp && (
                <div className="absolute right-0 top-7 z-20 w-64 rounded-lg border border-stone-200 dark:border-stone-800 bg-[var(--surface)] p-3 text-xs text-[var(--text-secondary)] shadow-md">
                  Groups active UTXOs into fixed day intervals to highlight
                  concentration in near-term expiry windows versus long-term
                  holdings.
                </div>
              )}
            </div>
          </div>

          <div className="min-h-[20px] mb-2 text-xs text-[var(--text-secondary)] font-mono tabular-nums">
            {hoveredHist ? (
              <span className="text-[var(--text-primary)]">
                {hoveredHist.description}: {hoveredHist.count} UTXOs ·{' '}
                {formatCc(hoveredHist.totalCc)} CC ({formatUsd(hoveredHist.totalUsd)})
              </span>
            ) : (
              <span>Hover any bucket to inspect contract count and CC exposure</span>
            )}
          </div>

          <div className="w-full h-[290px]">
            <svg
              viewBox="0 0 880 250"
              className="w-full h-full overflow-visible"
              role="img"
              aria-label="Histogram of UTXO lifetimes across 0-10, 10-30, 30-90, 90-180, and 180+ day buckets"
            >
              {yTicks.map((t) => {
                const y = histBottom - t * histPlotH;
                const tickVal = Math.round(t * maxHistCount);
                return (
                  <g key={t}>
                    <line
                      x1={histLeft}
                      x2={histRight}
                      y1={y}
                      y2={y}
                      className="stroke-[#E7E5E4] dark:stroke-[#292524]"
                      strokeWidth="1"
                      strokeDasharray={t === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={histLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[var(--text-secondary)] text-[11px] font-mono tabular-nums"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {histogramBuckets.map((bucket, idx) => {
                const barH =
                  bucket.count > 0
                    ? Math.max(8, (bucket.count / maxHistCount) * histPlotH)
                    : 0;
                const x =
                  histLeft + idx * histSlotW + (histSlotW - histBarW) / 2;
                const y = histBottom - barH;

                return (
                  <g
                    key={bucket.id}
                    onMouseEnter={() => setHoveredHistId(bucket.id)}
                    onMouseLeave={() => setHoveredHistId(null)}
                    className="cursor-default"
                  >
                    <rect
                      x={histLeft + idx * histSlotW}
                      y={histTop}
                      width={histSlotW}
                      height={histPlotH}
                      fill="transparent"
                    />
                    {barH > 0 && (
                      <path
                        d={roundedTopRectPath(x, y, histBarW, barH, 4)}
                        fill={bucket.color}
                        opacity={
                          hoveredHistId && hoveredHistId !== bucket.id ? 0.65 : 1
                        }
                        className="transition-opacity duration-150"
                      />
                    )}
                    {bucket.count > 0 && (
                      <text
                        x={x + histBarW / 2}
                        y={y - 7}
                        textAnchor="middle"
                        className="fill-[var(--text-primary)] text-[12px] font-mono font-medium tabular-nums"
                      >
                        {bucket.count}
                      </text>
                    )}
                    <text
                      x={x + histBarW / 2}
                      y={histBottom + 20}
                      textAnchor="middle"
                      className="fill-[var(--text-secondary)] text-[12px] font-medium"
                    >
                      {bucket.rangeLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-4 pt-4 border-t border-stone-200 dark:border-stone-800 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {histogramBuckets.map((b) => (
              <div key={b.id} className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: b.color }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-[var(--text-primary)]">
                    {b.rangeLabel}
                  </span>
                </div>
                <p className="font-mono tabular-nums text-[var(--text-secondary)]">
                  {b.totalCc > 0 ? `${formatCc(b.totalCc)} CC` : '0.00 CC'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
