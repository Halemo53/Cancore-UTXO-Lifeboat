export type RiskTier = 'critical' | 'urgent' | 'watch' | 'healthy';

export type DataSourceMode = 'live' | 'sample' | 'pasted';

export interface EconomicParams {
  ccUsdPrice: number;
  annualHoldingFeeUsdPerUtxo: number;
  alertThresholdDays: number;
  targetRunwayDays: number;
}

export interface RawUtxoHolding {
  contractId: string;
  templateId: string;
  owner: string;
  amountCc: number;
  createdAtRound: number;
  ratePerRound: number | null;
  createdAtTime: string | null;
  isLocked: boolean;
  lockHolder: string | null;
  lockExpiresAt: string | null;
}

export interface AnalyzedUtxo extends RawUtxoHolding {
  usdValue: number;
  lifetimeDays: number;
  projectedExpiryDate: Date;
  dailyBurnUsd: number;
  dailyBurnCc: number;
  annualBurnUsd: number;
  annualBurnCc: number;
  riskTier: RiskTier;
  isAtRisk: boolean;
}

export interface PortfolioSummary {
  totalUtxos: number;
  unlockedUtxos: number;
  lockedUtxos: number;
  totalCc: number;
  totalUsd: number;
  annualFeeDragUsd: number;
  annualFeeDragCc: number;
  annualDragPercent: number;
  earliestExpiryDays: number | null;
  earliestExpiryDate: Date | null;
  criticalCount: number;
  urgentCount: number;
  watchCount: number;
  healthyCount: number;
  atRiskCount: number;
  atRiskCc: number;
  atRiskUsd: number;
}

export interface MergeSimulation {
  selectedUtxos: AnalyzedUtxo[];
  utxoCount: number;
  totalCc: number;
  totalUsd: number;
  currentAnnualFeeUsd: number;
  postMergeAnnualFeeUsd: number;
  annualUsdSaved: number;
  annualCcSaved: number;
  feeReductionPercent: number;
  newLifetimeDays: number;
  newProjectedExpiryDate: Date;
  earliestInputLifetimeDays: number;
  meetsTargetRunway: boolean;
  additionalCcNeededForTarget: number;
}

export interface MergeRecommendation {
  recommendedIds: string[];
  simulation: MergeSimulation;
  urgencyWindowDays: number;
  recommendedActionText: string;
  includesAnchorUtxo: boolean;
}
