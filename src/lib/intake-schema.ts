/**
 * Zod schemas for the 6 intake steps. Plan §8 Step 1:
 *   1. Identity and purpose
 *   2. Data and systems
 *   3. Authority and autonomy — maps directly onto RiskFactors (risk-tier.ts)
 *   4. People
 *   5. Vendor and contracts
 *   6. Controls and evidence on hand
 *
 * Each step's answers are stored verbatim as JSON in intake_responses.answers
 * (keyed by org_id + agent_id + step). Step 3's five risk-factor fields are
 * the ONLY fields that also get copied onto agents.* columns and fed to
 * scoreRisk() — everything else here is intake-only until manual generation
 * (M3) reads it.
 */

import { z } from "zod";

export const STEP_KEYS = [
  "identity",
  "data_systems",
  "authority_autonomy",
  "people",
  "vendor_contracts",
  "controls_evidence",
] as const;

export type StepKey = (typeof STEP_KEYS)[number];

export const STEP_LABELS: Record<StepKey, string> = {
  identity: "Identity and purpose",
  data_systems: "Data and systems",
  authority_autonomy: "Authority and autonomy",
  people: "People",
  vendor_contracts: "Vendor and contracts",
  controls_evidence: "Controls and evidence on hand",
};

export function stepKeyForNumber(step: number): StepKey | undefined {
  return STEP_KEYS[step - 1];
}

export function stepNumberForKey(key: StepKey): number {
  return STEP_KEYS.indexOf(key) + 1;
}

// ---------- Step 1: Identity and purpose ----------
export const businessFunctionEnum = z.enum([
  "bookkeeping",
  "tax_prep",
  "payroll",
  "audit",
  "advisory",
  "client_comms",
  "admin",
  "other",
]);

export const deploymentSurfaceEnum = z.enum([
  "vendor_saas",
  "browser_extension",
  "api_integration",
  "internal_script",
  "desktop_app",
]);

export const step1Schema = z.object({
  name: z.string().min(2, "Give this agent a name.").max(120),
  purpose: z.string().min(10, "Describe what this agent does in a sentence or two.").max(1000),
  vendor: z.string().min(1, "Name the vendor.").max(200),
  modelFamily: z.string().max(200).optional().or(z.literal("")),
  deploymentSurface: deploymentSurfaceEnum,
  businessFunction: businessFunctionEnum,
  goLiveOn: z.string().min(1, "Give a go-live date."), // ISO date string (yyyy-mm-dd)
});
export type Step1Data = z.infer<typeof step1Schema>;

// ---------- Step 2: Data and systems ----------
export const step2Schema = z.object({
  dataClasses: z.array(z.string().min(1)).min(1, "List at least one data class this agent sees."),
  systemsTouched: z.array(z.string().min(1)).min(1, "List at least one system this agent touches."),
  dataResidency: z.string().min(1, "State where the data resides (e.g. US-only, vendor default region)."),
  retentionNotes: z.string().min(1, "State how long the vendor retains this data."),
  dataFlowNotes: z.string().max(2000).optional().or(z.literal("")),
});
export type Step2Data = z.infer<typeof step2Schema>;

// ---------- Step 3: Authority and autonomy — maps onto RiskFactors ----------
export const dataSensitivityEnum = z.enum(["none", "business", "pii", "ssn_tin_or_payroll"]);
export const autonomyEnum = z.enum(["suggests", "drafts", "acts_with_approval", "acts_autonomously"]);
export const reversibilityEnum = z.enum(["full", "effortful", "irreversible"]);
export const externalExposureEnum = z.enum(["internal", "deliverable", "external_send"]);
export const financialImpactEnum = z.enum(["none", "internal", "client_financials", "filed_or_remitted"]);

export const step3Schema = z.object({
  // the five scored risk factors — recomputed live via scoreRisk() on every change
  dataSensitivity: dataSensitivityEnum,
  autonomy: autonomyEnum,
  reversibility: reversibilityEnum,
  externalExposure: externalExposureEnum,
  financialImpact: financialImpactEnum,
  // free-text authority envelope fields (feed O2 at generation time) — PII-scanned before submit
  approvedActions: z.string().min(10, "List what this agent is approved to do."),
  redLines: z.string().min(10, "List what this agent must never do."),
  hitlPoints: z.string().min(10, "Name every point a human must intervene before output is used."),
});
export type Step3Data = z.infer<typeof step3Schema>;

/** Field names on step 3 that must be scanned for literal PII before submit. */
export const STEP3_PII_SCAN_FIELDS: Array<keyof Step3Data> = ["approvedActions", "redLines", "hitlPoints"];

// ---------- Step 4: People ----------
export const step4Schema = z.object({
  ownerName: z.string().min(2, "Name the agent owner."),
  ownerEmail: z.string().email("Give the owner's email."),
  backupOwnerName: z.string().min(2, "Name a backup owner.").optional().or(z.literal("")),
  backupOwnerEmail: z.string().email("Give the backup owner's email.").optional().or(z.literal("")),
  escalationChain: z.string().min(10, "Describe who gets escalated to, in what order."),
  reviewerNotes: z.string().max(1000).optional().or(z.literal("")),
});
export type Step4Data = z.infer<typeof step4Schema>;

// ---------- Step 5: Vendor and contracts ----------
export const step5Schema = z.object({
  vendorContact: z.string().min(1, "Give a vendor support contact (name, email, or portal)."),
  dpaInForce: z.boolean(),
  dpaNotes: z.string().max(1000).optional().or(z.literal("")),
  subprocessors: z.string().min(1, "List known subprocessors, or state 'none disclosed'."),
  trainingPosture: z.string().min(1, "State the vendor's training-on-customer-data posture."),
  contractNotes: z.string().max(1000).optional().or(z.literal("")),
});
export type Step5Data = z.infer<typeof step5Schema>;

// ---------- Step 6: Controls and evidence on hand ----------
export const step6Schema = z.object({
  wispLinked: z.boolean(),
  loggingInPlace: z.boolean(),
  accessControlsInPlace: z.boolean(),
  pretestingDone: z.boolean(),
  killSwitchOwnerName: z.string().min(1, "Name who can kill this agent."),
  manualFallbackDocumented: z.boolean(),
  evidenceOnHandNotes: z.string().max(2000).optional().or(z.literal("")),
});
export type Step6Data = z.infer<typeof step6Schema>;

// ---------- combined ----------
export const STEP_SCHEMAS = {
  identity: step1Schema,
  data_systems: step2Schema,
  authority_autonomy: step3Schema,
  people: step4Schema,
  vendor_contracts: step5Schema,
  controls_evidence: step6Schema,
} as const;

export function schemaForStep(step: number) {
  const key = stepKeyForNumber(step);
  if (!key) return undefined;
  return STEP_SCHEMAS[key];
}

export interface IntakeAnswers {
  identity?: Partial<Step1Data>;
  data_systems?: Partial<Step2Data>;
  authority_autonomy?: Partial<Step3Data>;
  people?: Partial<Step4Data>;
  vendor_contracts?: Partial<Step5Data>;
  controls_evidence?: Partial<Step6Data>;
}
