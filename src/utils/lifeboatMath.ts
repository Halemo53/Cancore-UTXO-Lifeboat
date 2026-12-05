import type {
  AnalyzedUtxo,
  EconomicParams,
  MergeRecommendation,
  MergeSimulation,
  PortfolioSummary,
  RawUtxoHolding,
  RiskTier,
} from '../types/canton';

export const DAYS_PER_YEAR = 365.25;

export const DEFAULT_ECONOMIC_PARAMS: EconomicParams = {
  ccUsdPrice: 0.005,
  annualHoldingFeeUsdPerUtxo: 1.0,
  alertThresholdDays: 30,
  targetRunwayDays: 365,
};

/**
 * Core Domain Formula:
 * lifetimeDays = (utxo_amount_cc * cc_usd_price * 365.25) / annual_holding_fee_usd_per_utxo
 */
export function calculateLifetimeDays(
  utxoAmountCc: number,
  ccUsdPrice: number,
  annualHoldingFeeUsdPerUtxo: number,
): number {
  if (!Number.isFinite(utxoAmountCc) || utxoAmountCc <= 0) {
    return 0;
  }
  if (!Number.isFinite(ccUsdPrice) || ccUsdPrice <= 0) {
    return 0;
  }
  if (!Number.isFinite(annualHoldingFeeUsdPerUtxo) || annualHoldingFeeUsdPerUtxo <= 0) {
    return 365250; // Effectively perpetual when holding fee is zero
  }
  return (utxoAmountCc * ccUsdPrice * DAYS_PER_YEAR) / annualHoldingFeeUsdPerUtxo;
}

export function calculateMinCcForRunway(
  targetDays: number,
  ccUsdPrice: number,
  annualHoldingFeeUsdPerUtxo: number,
): number {
  if (ccUsdPrice <= 0 || annualHoldingFeeUsdPerUtxo <= 0 || targetDays <= 0) {
    return 0;
  }
  return (targetDays * annualHoldingFeeUsdPerUtxo) / (ccUsdPrice * DAYS_PER_YEAR);
}

export function classifyRiskTier(lifetimeDays: number): RiskTier {
  if (lifetimeDays < 7) return 'critical';
  if (lifetimeDays < 30) return 'urgent';
  if (lifetimeDays < 90) return 'watch';
  return 'healthy';
}

export function addDaysToNow(days: number, referenceTime: Date = new Date()): Date {
  const clampedDays = Math.min(Math.max(days, 0), 36500);
  return new Date(referenceTime.getTime() + clampedDays * 86_400_000);
}

export function analyzeUtxos(
  rawUtxos: RawUtxoHolding[],
  params: EconomicParams,
  referenceTime: Date = new Date(),
): AnalyzedUtxo[] {
  const dailyBurnUsd =
    params.annualHoldingFeeUsdPerUtxo > 0
      ? params.annualHoldingFeeUsdPerUtxo / DAYS_PER_YEAR
      : 0;
  const dailyBurnCc = params.ccUsdPrice > 0 ? dailyBurnUsd / params.ccUsdPrice : 0;
  const annualBurnCc =
    params.ccUsdPrice > 0 ? params.annualHoldingFeeUsdPerUtxo / params.ccUsdPrice : 0;

  return rawUtxos.map((utxo) => {
    const usdValue = utxo.amountCc * params.ccUsdPrice;
    const lifetimeDays = calculateLifetimeDays(
      utxo.amountCc,
      params.ccUsdPrice,
      params.annualHoldingFeeUsdPerUtxo,
    );
    const riskTier = classifyRiskTier(lifetimeDays);

    return {
      ...utxo,
      usdValue,
      lifetimeDays,
      projectedExpiryDate: addDaysToNow(lifetimeDays, referenceTime),
      dailyBurnUsd,
      dailyBurnCc,
      annualBurnUsd: params.annualHoldingFeeUsdPerUtxo,
      annualBurnCc,
      riskTier,
      isAtRisk: lifetimeDays < params.alertThresholdDays,
    };
  });
}

export function summarizePortfolio(
  utxos: AnalyzedUtxo[],
  params: EconomicParams,
): PortfolioSummary {
  let totalCc = 0;
  let totalUsd = 0;
  let lockedUtxos = 0;
  let criticalCount = 0;
  let urgentCount = 0;
  let watchCount = 0;
  let healthyCount = 0;
  let atRiskCount = 0;
  let atRiskCc = 0;
  let atRiskUsd = 0;
  let earliestUtxo: AnalyzedUtxo | null = null;

  for (const u of utxos) {
    totalCc += u.amountCc;
    totalUsd += u.usdValue;
    if (u.isLocked) lockedUtxos += 1;

    if (u.riskTier === 'critical') criticalCount += 1;
    else if (u.riskTier === 'urgent') urgentCount += 1;
    else if (u.riskTier === 'watch') watchCount += 1;
    else healthyCount += 1;

    if (u.isAtRisk) {
      atRiskCount += 1;
      atRiskCc += u.amountCc;
      atRiskUsd += u.usdValue;
    }

    if (!earliestUtxo || u.lifetimeDays < earliestUtxo.lifetimeDays) {
      earliestUtxo = u;
    }
  }

  const totalUtxos = utxos.length;
  const annualFeeDragUsd = totalUtxos * params.annualHoldingFeeUsdPerUtxo;
  const annualFeeDragCc = params.ccUsdPrice > 0 ? annualFeeDragUsd / params.ccUsdPrice : 0;
  const annualDragPercent = totalUsd > 0 ? (annualFeeDragUsd / totalUsd) * 100 : 0;

  return {
    totalUtxos,
    unlockedUtxos: totalUtxos - lockedUtxos,
    lockedUtxos,
    totalCc,
    totalUsd,
    annualFeeDragUsd,
    annualFeeDragCc,
    annualDragPercent,
    earliestExpiryDays: earliestUtxo ? earliestUtxo.lifetimeDays : null,
    earliestExpiryDate: earliestUtxo ? earliestUtxo.projectedExpiryDate : null,
    criticalCount,
    urgentCount,
    watchCount,
    healthyCount,
    atRiskCount,
    atRiskCc,
    atRiskUsd,
  };
}

export function simulateMerge(
  selectedUtxos: AnalyzedUtxo[],
  params: EconomicParams,
  referenceTime: Date = new Date(),
): MergeSimulation {
  const utxoCount = selectedUtxos.length;
  const totalCc = selectedUtxos.reduce((sum, u) => sum + u.amountCc, 0);
  const totalUsd = totalCc * params.ccUsdPrice;

  const currentAnnualFeeUsd = utxoCount * params.annualHoldingFeeUsdPerUtxo;
  const postMergeAnnualFeeUsd = utxoCount > 0 ? params.annualHoldingFeeUsdPerUtxo : 0;
  const annualUsdSaved = Math.max(0, currentAnnualFeeUsd - postMergeAnnualFeeUsd);
  const annualCcSaved = params.ccUsdPrice > 0 ? annualUsdSaved / params.ccUsdPrice : 0;
  const feeReductionPercent =
    utxoCount > 1 ? ((utxoCount - 1) / utxoCount) * 100 : 0;

  const newLifetimeDays =
    utxoCount > 0
      ? calculateLifetimeDays(
          totalCc,
          params.ccUsdPrice,
          params.annualHoldingFeeUsdPerUtxo,
        )
      : 0;

  const earliestInputLifetimeDays =
    utxoCount > 0
      ? Math.min(...selectedUtxos.map((u) => u.lifetimeDays))
      : 0;

  const minCcForTarget = calculateMinCcForRunway(
    params.targetRunwayDays,
    params.ccUsdPrice,
    params.annualHoldingFeeUsdPerUtxo,
  );
  const additionalCcNeededForTarget = Math.max(0, minCcForTarget - totalCc);

  return {
    selectedUtxos,
    utxoCount,
    totalCc,
    totalUsd,
    currentAnnualFeeUsd,
    postMergeAnnualFeeUsd,
    annualUsdSaved,
    annualCcSaved,
    feeReductionPercent,
    newLifetimeDays,
    newProjectedExpiryDate: addDaysToNow(newLifetimeDays, referenceTime),
    earliestInputLifetimeDays,
    meetsTargetRunway: utxoCount > 0 && newLifetimeDays >= params.targetRunwayDays,
    additionalCcNeededForTarget,
  };
}

/**
 * Generates an actionable merge recommendation for unlocked UTXOs:
 * 1. Prioritize all unlocked UTXOs below targetRunwayDays (or alertThresholdDays if none below target).
 * 2. If only 1 small UTXO is at risk, or if the combined small UTXOs still fall short of targetRunwayDays,
 *    pull in the smallest available larger UTXO ("anchor UTXO") so the merged result survives safely.
 */
export function buildMergeRecommendation(
  utxos: AnalyzedUtxo[],
  params: EconomicParams,
  referenceTime: Date = new Date(),
): MergeRecommendation | null {
  const unlocked = utxos
    .filter((u) => !u.isLocked)
    .sort((a, b) => a.lifetimeDays - b.lifetimeDays);

  if (unlocked.length < 2) {
    return null;
  }

  // Gather UTXOs under targetRunwayDays first; prioritize at-risk (< alertThresholdDays)
  const belowAlert = unlocked.filter((u) => u.lifetimeDays < params.alertThresholdDays);
  const belowTarget = unlocked.filter((u) => u.lifetimeDays < params.targetRunwayDays);

  let candidates = belowTarget.length >= 2 ? [...belowTarget] : [...belowAlert];

  // If fewer than 2 candidates, check if there is 1 at-risk UTXO that should be swept into an anchor
  if (candidates.length === 0) {
    return null;
  }

  const candidateIds = new Set(candidates.map((u) => u.contractId));
  let includesAnchorUtxo = false;

  const currentTotalCc = candidates.reduce((s, u) => s + u.amountCc, 0);
  const currentNewLifetime = calculateLifetimeDays(
    currentTotalCc,
    params.ccUsdPrice,
    params.annualHoldingFeeUsdPerUtxo,
  );

  if (candidates.length === 1 || currentNewLifetime < params.targetRunwayDays) {
    const remaining = unlocked.filter((u) => !candidateIds.has(u.contractId));
    if (remaining.length > 0) {
      // Pick the smallest remaining UTXO that helps push total lifetime past targetRunwayDays,
      // or the largest remaining if none single-handedly crosses it
      const minTargetCc = calculateMinCcForRunway(
        params.targetRunwayDays,
        params.ccUsdPrice,
        params.annualHoldingFeeUsdPerUtxo,
      );
      const neededCc = Math.max(0, minTargetCc - currentTotalCc);
      const sufficientAnchor = remaining.find((u) => u.amountCc >= neededCc);
      const chosenAnchor = sufficientAnchor ?? remaining[remaining.length - 1];
      candidates.push(chosenAnchor);
      includesAnchorUtxo = true;
    }
  }

  if (candidates.length < 2) {
    return null;
  }

  const simulation = simulateMerge(candidates, params, referenceTime);
  const urgencyWindowDays = simulation.earliestInputLifetimeDays;

  let recommendedActionText = '';
  if (urgencyWindowDays < 7) {
    recommendedActionText = `Merge ${simulation.utxoCount} UTXOs (${formatCc(simulation.totalCc)} CC) immediately — earliest contract expires in ${formatDays(urgencyWindowDays)}.`;
  } else if (urgencyWindowDays < 30) {
    recommendedActionText = `Consolidate ${simulation.utxoCount} UTXOs (${formatCc(simulation.totalCc)} CC) within ${Math.max(1, Math.floor(urgencyWindowDays))} days to prevent expiration.`;
  } else {
    recommendedActionText = `Combine ${simulation.utxoCount} smaller UTXOs (${formatCc(simulation.totalCc)} CC) to eliminate ${formatUsd(simulation.annualUsdSaved)}/yr in holding fees.`;
  }

  return {
    recommendedIds: candidates.map((u) => u.contractId),
    simulation,
    urgencyWindowDays,
    recommendedActionText,
    includesAnchorUtxo,
  };
}

export function formatCc(value: number): string {
  if (!Number.isFinite(value)) return '0.00';
  if (value >= 1000) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  if (value >= 1) {
    return value.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    });
  }
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  });
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return '$0.00';
  if (Math.abs(value) < 0.01 && value !== 0) {
    return `$${value.toFixed(4)}`;
  }
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatDays(days: number): string {
  if (!Number.isFinite(days)) return '∞';
  if (days >= 3650) return `${(days / 365.25).toFixed(1)} yrs`;
  if (days >= 100) return `${Math.round(days).toLocaleString('en-US')} d`;
  if (days >= 10) return `${days.toFixed(1)} d`;
  return `${days.toFixed(2)} d`;
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function truncateId(id: string, head = 10, tail = 8): string {
  if (id.length <= head + tail + 3) return id;
  return `${id.slice(0, head)}…${id.slice(-tail)}`;
}
