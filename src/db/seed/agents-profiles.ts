/**
 * The six agents Harbor & Vance CPAs runs, and the intake facts that drive
 * both the risk-tier score (via src/lib/risk-tier.ts — never hand-picked)
 * and the section content. Every prose block in content/*.ts references
 * these fields, so keep them internally consistent with the manuals.
 */

import { newId } from "@/lib/ids";
import type { RiskFactors } from "@/lib/risk-tier";
import { scoreRisk } from "@/lib/risk-tier";
import { DANA_VANCE, ELAINE_CHO, MARCUS_REYES, PRIYA_SHAH, TOM_OKAFOR, type SeedPerson } from "./people";
import { monthsBeforeNow } from "./constants";

export type AgentSlug =
  | "ledger-triage-bot"
  | "1099-reconciler"
  | "client-email-drafter"
  | "engagement-letter-assembler"
  | "depreciation-schedule-checker"
  | "payroll-anomaly-watcher";

export interface AgentProfile {
  id: string;
  slug: AgentSlug;
  name: string;
  purpose: string;
  vendor: string;
  modelFamily: string;
  deploymentSurface: "vendor_saas" | "browser_extension" | "api_integration" | "internal_script" | "desktop_app";
  businessFunction: "bookkeeping" | "tax_prep" | "payroll" | "audit" | "advisory" | "client_comms" | "admin" | "other";
  owner: SeedPerson;
  backupOwner: SeedPerson;
  autonomyLevel: 0 | 1 | 2 | 3;
  dataClasses: string[];
  systemsTouched: string[];
  riskFactors: RiskFactors;
  goLiveOn: Date;
  status: "draft" | "certified" | "suspended" | "retired";
  ackRosterSize: number;
}

const AUTONOMY_ORDINAL: Record<RiskFactors["autonomy"], 0 | 1 | 2 | 3> = {
  suggests: 0,
  drafts: 1,
  acts_with_approval: 2,
  acts_autonomously: 3,
};

function mk(p: Omit<AgentProfile, "id" | "autonomyLevel">): AgentProfile {
  return { ...p, id: newId(), autonomyLevel: AUTONOMY_ORDINAL[p.riskFactors.autonomy] };
}

export const LEDGER_TRIAGE_BOT = mk({
  slug: "ledger-triage-bot",
  name: "Ledger Triage Bot",
  purpose:
    "Reads incoming bank-feed and card-feed transactions across client QuickBooks Online files, proposes a GL account and class for each line, and queues anything it isn't confident about for a bookkeeper to categorize by hand.",
  vendor: "Cadence Ledger AI, Inc.",
  modelFamily: "GPT-4o-class transaction classifier (Cadence Categorize v4)",
  deploymentSurface: "vendor_saas",
  businessFunction: "bookkeeping",
  owner: PRIYA_SHAH,
  backupOwner: TOM_OKAFOR,
  dataClasses: ["bank_transaction_lines", "vendor_and_payee_names", "gl_account_codes", "transaction_memos"],
  systemsTouched: ["QuickBooks Online (client files)", "Plaid bank-feed connector", "Cadence Ledger AI cloud"],
  riskFactors: {
    dataSensitivity: "business",
    autonomy: "acts_with_approval",
    reversibility: "effortful",
    externalExposure: "internal",
    financialImpact: "internal",
  },
  goLiveOn: monthsBeforeNow(13, 4),
  status: "certified",
  ackRosterSize: 24,
});

export const RECONCILER_1099 = mk({
  slug: "1099-reconciler",
  name: "1099 Reconciler",
  purpose:
    "Matches vendor payment history against W-9 data and prior-year 1099/1098 filings, flags amount and TIN mismatches above IRS thresholds, and pre-fills correction worksheets for the tax team before January filing deadlines.",
  vendor: "FormGuard Compliance Systems",
  modelFamily: "Claude 3.5-class reconciliation and anomaly-matching engine",
  deploymentSurface: "vendor_saas",
  businessFunction: "tax_prep",
  owner: PRIYA_SHAH,
  backupOwner: DANA_VANCE,
  dataClasses: ["vendor_tins_and_ssns", "payment_history", "w9_records", "prior_year_1099_1098_filings"],
  systemsTouched: ["FormGuard Compliance Systems portal", "QuickBooks Online (vendor payments)", "IRS FIRE test environment"],
  riskFactors: {
    dataSensitivity: "ssn_tin_or_payroll",
    autonomy: "acts_autonomously",
    reversibility: "irreversible",
    externalExposure: "external_send",
    financialImpact: "filed_or_remitted",
  },
  goLiveOn: monthsBeforeNow(11, 10),
  status: "certified",
  ackRosterSize: 14,
});

export const CLIENT_EMAIL_DRAFTER = mk({
  slug: "client-email-drafter",
  name: "Client Email Drafter",
  purpose:
    "Drafts routine client-facing emails — document requests, deadline reminders, status updates — from a prompt and the client's engagement context. Every draft lands in a human's outbox unsent; nothing leaves the firm without a person clicking send.",
  vendor: "Advisr Labs",
  modelFamily: "GPT-4o drafting assistant",
  deploymentSurface: "browser_extension",
  businessFunction: "client_comms",
  owner: DANA_VANCE,
  backupOwner: PRIYA_SHAH,
  dataClasses: ["client_names_and_contacts", "engagement_scope_notes", "deadline_and_status_metadata"],
  systemsTouched: ["Outlook 365 (draft-only add-in)", "Advisr Labs cloud", "Karbon practice management (context read)"],
  riskFactors: {
    dataSensitivity: "pii",
    autonomy: "drafts",
    reversibility: "full",
    externalExposure: "deliverable",
    financialImpact: "internal",
  },
  goLiveOn: monthsBeforeNow(14, 2),
  status: "certified",
  ackRosterSize: 18,
});

export const ENGAGEMENT_LETTER_ASSEMBLER = mk({
  slug: "engagement-letter-assembler",
  name: "Engagement Letter Assembler",
  purpose:
    "Assembles a first-draft engagement letter from the firm's approved clause library plus client name, scope, and fee inputs a partner types in. Output always routes to the assigned partner for review before it goes anywhere near a client.",
  vendor: "CanopyDocs, Inc.",
  modelFamily: "Rules-based clause assembly engine with GPT-4o-mini language polish",
  deploymentSurface: "internal_script",
  businessFunction: "admin",
  owner: DANA_VANCE,
  backupOwner: MARCUS_REYES,
  dataClasses: ["client_name_and_entity_type", "engagement_scope", "fee_terms"],
  systemsTouched: ["CanopyDocs template library (firm-hosted)", "SharePoint (draft storage)"],
  riskFactors: {
    dataSensitivity: "business",
    autonomy: "drafts",
    reversibility: "full",
    externalExposure: "deliverable",
    financialImpact: "none",
  },
  goLiveOn: monthsBeforeNow(6, 8),
  status: "certified",
  ackRosterSize: 6,
});

export const DEPRECIATION_SCHEDULE_CHECKER = mk({
  slug: "depreciation-schedule-checker",
  name: "Depreciation Schedule Checker",
  purpose:
    "Cross-checks each client's fixed-asset register against the depreciation schedule in the return-prep software, flags method, basis, and convention mismatches, and drafts a discrepancy memo for the preparer to review before the schedule is finalized.",
  vendor: "FixedAsset Sentinel",
  modelFamily: "Claude 3.5-class discrepancy detector",
  deploymentSurface: "api_integration",
  businessFunction: "tax_prep",
  owner: PRIYA_SHAH,
  backupOwner: ELAINE_CHO,
  dataClasses: ["fixed_asset_register", "depreciation_schedules", "cost_basis_and_acquisition_dates"],
  systemsTouched: ["FixedAsset Sentinel API", "UltraTax CS (schedule export)", "Client fixed-asset spreadsheets"],
  riskFactors: {
    dataSensitivity: "business",
    autonomy: "acts_with_approval",
    reversibility: "effortful",
    externalExposure: "internal",
    financialImpact: "client_financials",
  },
  goLiveOn: monthsBeforeNow(1, 20),
  status: "draft",
  ackRosterSize: 0,
});

export const PAYROLL_ANOMALY_WATCHER = mk({
  slug: "payroll-anomaly-watcher",
  name: "Payroll Anomaly Watcher",
  purpose:
    "Watches each client's payroll run before submission for anomalies — sudden pay-rate changes, duplicate direct-deposit accounts, terminated employees still on the run, missed garnishments — and blocks nothing itself, but flags the run for a human hold before it is remitted.",
  vendor: "PayGuard Analytics",
  modelFamily: "Gradient-boosted anomaly model with GPT-4o-mini narrative summaries",
  deploymentSurface: "api_integration",
  businessFunction: "payroll",
  owner: MARCUS_REYES,
  backupOwner: DANA_VANCE,
  dataClasses: ["payroll_run_data", "employee_ssns", "direct_deposit_account_numbers", "pay_rate_history"],
  systemsTouched: ["Gusto (client payroll)", "PayGuard Analytics cloud", "ADP (subset of clients)"],
  riskFactors: {
    dataSensitivity: "ssn_tin_or_payroll",
    autonomy: "acts_with_approval",
    reversibility: "irreversible",
    externalExposure: "internal",
    financialImpact: "filed_or_remitted",
  },
  goLiveOn: monthsBeforeNow(9, 15),
  status: "certified",
  ackRosterSize: 9,
});

export const AGENT_PROFILES: AgentProfile[] = [
  LEDGER_TRIAGE_BOT,
  RECONCILER_1099,
  CLIENT_EMAIL_DRAFTER,
  ENGAGEMENT_LETTER_ASSEMBLER,
  DEPRECIATION_SCHEDULE_CHECKER,
  PAYROLL_ANOMALY_WATCHER,
];

export function riskTierOf(p: AgentProfile): 1 | 2 | 3 {
  return scoreRisk(p.riskFactors).tier;
}
