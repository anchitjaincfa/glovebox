/**
 * Deterministic risk-tier scoring. This NEVER runs through the model — the
 * whole point of the product is that a partner can see exactly why an
 * agent landed where it did, and reproduce the score by hand from the
 * intake answers. See plan §8 Step 2.
 */

export type DataSensitivity = "none" | "business" | "pii" | "ssn_tin_or_payroll";
export type AutonomyLevel = "suggests" | "drafts" | "acts_with_approval" | "acts_autonomously";
export type ReversibilityInput = "full" | "effortful" | "irreversible";
export type ExternalExposureInput = "internal" | "deliverable" | "external_send";
export type FinancialImpactInput = "none" | "internal" | "client_financials" | "filed_or_remitted";

export interface RiskFactors {
  dataSensitivity: DataSensitivity;
  autonomy: AutonomyLevel;
  reversibility: ReversibilityInput;
  externalExposure: ExternalExposureInput;
  financialImpact: FinancialImpactInput;
}

export interface RiskScoreBreakdown {
  dataSensitivity: { value: DataSensitivity; points: number };
  autonomy: { value: AutonomyLevel; points: number };
  reversibility: { value: ReversibilityInput; points: number };
  externalExposure: { value: ExternalExposureInput; points: number };
  financialImpact: { value: FinancialImpactInput; points: number };
  total: number;
  tier: 1 | 2 | 3;
  reviewCadenceDays: 90 | 180 | 365;
}

const DATA_SENSITIVITY_POINTS: Record<DataSensitivity, number> = {
  none: 0,
  business: 2,
  pii: 4,
  ssn_tin_or_payroll: 6,
};

const AUTONOMY_POINTS: Record<AutonomyLevel, number> = {
  suggests: 0,
  drafts: 1,
  acts_with_approval: 3,
  acts_autonomously: 6,
};

const REVERSIBILITY_POINTS: Record<ReversibilityInput, number> = {
  full: 0,
  effortful: 2,
  irreversible: 5,
};

const EXTERNAL_EXPOSURE_POINTS: Record<ExternalExposureInput, number> = {
  internal: 0,
  deliverable: 3,
  external_send: 5,
};

const FINANCIAL_IMPACT_POINTS: Record<FinancialImpactInput, number> = {
  none: 0,
  internal: 2,
  client_financials: 4,
  filed_or_remitted: 6,
};

export function scoreRisk(factors: RiskFactors): RiskScoreBreakdown {
  const dataSensitivity = { value: factors.dataSensitivity, points: DATA_SENSITIVITY_POINTS[factors.dataSensitivity] };
  const autonomy = { value: factors.autonomy, points: AUTONOMY_POINTS[factors.autonomy] };
  const reversibility = { value: factors.reversibility, points: REVERSIBILITY_POINTS[factors.reversibility] };
  const externalExposure = { value: factors.externalExposure, points: EXTERNAL_EXPOSURE_POINTS[factors.externalExposure] };
  const financialImpact = { value: factors.financialImpact, points: FINANCIAL_IMPACT_POINTS[factors.financialImpact] };

  const total = dataSensitivity.points + autonomy.points + reversibility.points + externalExposure.points + financialImpact.points;

  const tier: 1 | 2 | 3 = total >= 18 ? 1 : total >= 9 ? 2 : 3;
  const reviewCadenceDays: 90 | 180 | 365 = tier === 1 ? 90 : tier === 2 ? 180 : 365;

  return { dataSensitivity, autonomy, reversibility, externalExposure, financialImpact, total, tier, reviewCadenceDays };
}

/** Required evidence-bound claim counts by tier, per plan §7. Informational constant for UI copy. */
export const REQUIRED_CLAIM_COUNT_BY_TIER: Record<1 | 2 | 3, number> = { 1: 12, 2: 7, 3: 4 };
