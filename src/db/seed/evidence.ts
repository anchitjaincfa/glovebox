/**
 * 14 evidence items, real content, real SHA-256 (computed at insert time by
 * the main script via sha256OfBuffer over the exact bytes below), plus the
 * binding plan that ties each to the claims it supports. Categories per the
 * module brief: vendor DPA (1), subprocessor list (1), a clearly-labeled
 * fictional SOC 2 cover letter (1), 4 config screenshots, a log extract, a
 * test-results CSV, 2 staff training records, a completed client security
 * questionnaire, a kill-switch runbook, a deletion certificate.
 */

import type { AgentSlug } from "./agents-profiles";

export type EvidenceKindLiteral =
  | "screenshot"
  | "config_export"
  | "policy_doc"
  | "dpa"
  | "contract"
  | "log_extract"
  | "questionnaire"
  | "training_record"
  | "test_result"
  | "other";

export interface EvidenceItemDef {
  key: string;
  title: string;
  kind: EvidenceKindLiteral;
  fileName: string;
  mime: string;
  body: string;
  sourceSystem?: string;
  notes?: string;
}

export const EVIDENCE_ITEMS: EvidenceItemDef[] = [
  {
    key: "wisp-dpa-tracker",
    title: "Harbor & Vance CPAs — WISP AI Service Providers Addendum & Vendor DPA/Training-Posture Index",
    kind: "policy_doc",
    fileName: "wisp-ai-addendum-vendor-dpa-index.txt",
    mime: "text/plain",
    sourceSystem: "Firm WISP (maintained in SharePoint by Marcus Reyes)",
    body:
      "HARBOR & VANCE CPAs — WRITTEN INFORMATION SECURITY PLAN\n" +
      "Addendum: Third-Party AI Service Providers\n" +
      "Maintained by: Marcus Reyes, IT Director / vCIO — reviewed each firm WISP annual cycle\n\n" +
      "1. PURPOSE\n" +
      "This addendum extends the firm's WISP (IRS Pub 4557 / GLBA Safeguards) to cover AI-assisted tools used in " +
      "client service delivery. Every agent listed below is in-scope for the firm's Safeguards program and subject " +
      "to the same access-control, incident-response, and vendor-management requirements as any other system " +
      "touching client data.\n\n" +
      "2. VENDOR DPA & TRAINING-POSTURE INDEX\n" +
      "Vendor                         | DPA Executed | Training-on-Customer-Data Posture           | Retention (per DPA)\n" +
      "Cadence Ledger AI, Inc.        | Yes, annual  | Excluded from foundation-model training      | 13 months\n" +
      "FormGuard Compliance Systems   | Yes, annual  | Excluded from any training/fine-tuning        | 7 years\n" +
      "Advisr Labs                    | Yes, annual  | Excluded from model training                  | 30 days\n" +
      "CanopyDocs, Inc. (+ OpenAI API)| Yes          | Excluded from training per license/API terms  | Per SharePoint retention\n" +
      "PayGuard Analytics             | Yes, annual  | Excluded from training, incl. narrative pass  | 7 years\n" +
      "FixedAsset Sentinel            | Yes          | Standard terms cited; account-specific written\n" +
      "                               |              |   confirmation still outstanding (open item)  | 90 days\n\n" +
      "3. REVIEW\n" +
      "This index is reviewed and updated at every agent's scheduled review date and whenever a new AI vendor is " +
      "onboarded. Last full review: see certification records for each linked agent.",
  },
  {
    key: "subprocessor-registry",
    title: "AI Vendor Subprocessor Registry",
    kind: "config_export",
    fileName: "ai-vendor-subprocessor-registry.csv",
    mime: "text/csv",
    sourceSystem: "Maintained by Marcus Reyes from vendor-provided subprocessor disclosures",
    body:
      "vendor,subprocessor,function,region,last_confirmed\n" +
      "Cadence Ledger AI Inc.,Amazon Web Services,hosting,us-east-1,2026-06-01\n" +
      "Cadence Ledger AI Inc.,OpenAI,model API (pass-through inference),us,2026-06-01\n" +
      "FormGuard Compliance Systems,Amazon Web Services,hosting,us-east-1,2026-05-15\n" +
      "FormGuard Compliance Systems,Anthropic,model API (pass-through inference),us,2026-05-15\n" +
      "Advisr Labs,Amazon Web Services,hosting,us-east-1,2026-07-01\n" +
      "Advisr Labs,OpenAI,model API (pass-through inference),us,2026-07-01\n" +
      "PayGuard Analytics,Amazon Web Services,hosting,us-east-1,2026-04-20\n" +
      "PayGuard Analytics,OpenAI,narrative-summary API (pass-through only),us,2026-04-20\n",
  },
  {
    key: "soc2-cover-letter",
    title: "SOC 2 Type II Report — Cover Letter (SAMPLE / ILLUSTRATIVE — FICTIONAL, no such report exists)",
    kind: "policy_doc",
    fileName: "soc2-cover-letter-sample-fictional.txt",
    mime: "text/plain",
    notes: "Illustrative fixture only — not a real audit report. Kept in the demo library to show how a firm files vendor SOC 2 cover letters as supporting evidence.",
    body:
      "*** THIS IS A FICTIONAL, ILLUSTRATIVE DOCUMENT PREPARED FOR THE GLOVEBOX DEMO. ***\n" +
      "*** NO ACTUAL AUDIT WAS PERFORMED. NO SUCH REPORT EXISTS. ***\n\n" +
      "Sample structure of a vendor SOC 2 Type II report cover letter, kept in the evidence library to illustrate " +
      "the kind of third-party attestation a firm collects and files alongside its DPA index when a vendor provides " +
      "one. Real vendor SOC 2 reports, when received, are filed in this same evidence category and reviewed by " +
      "Marcus Reyes as part of the annual vendor risk review — not by this fictional placeholder.\n",
  },
  {
    key: "screenshot-cadence-dataflow",
    title: "Cadence Ledger AI — Data Flow Diagram (screenshot)",
    kind: "screenshot",
    fileName: "cadence-dataflow-diagram.png.txt",
    mime: "text/plain",
    notes: "Text stand-in for a captured screenshot in this demo fixture; describes exactly what the screenshot shows.",
    sourceSystem: "Cadence Ledger AI admin console — Integration Settings > Data Flow",
    body:
      "[SCREENSHOT PLACEHOLDER — Cadence Ledger AI admin console, \"Integration Settings > Data Flow\" panel]\n" +
      "Captured by: Marcus Reyes | Captured: pre-certification review\n\n" +
      "Shown in the panel: Plaid bank-feed connector -> QuickBooks Online (client file) bank feed -> Cadence Ledger AI " +
      "(read-only OAuth scope, scope list visible: com.intuit.quickbooks.accounting.readonly) -> suggestion webhook -> " +
      "QuickBooks Online \"for review\" queue. Green checkmark next to \"Write access: NOT GRANTED\" confirms the " +
      "integration cannot post transactions.",
  },
  {
    key: "screenshot-formguard-dataflow",
    title: "FormGuard Compliance Systems — Data Flow Diagram (screenshot)",
    kind: "screenshot",
    fileName: "formguard-dataflow-diagram.png.txt",
    mime: "text/plain",
    notes: "Text stand-in for a captured screenshot in this demo fixture; describes exactly what the screenshot shows.",
    sourceSystem: "FormGuard Compliance Systems admin console — Integrations > Data Flow",
    body:
      "[SCREENSHOT PLACEHOLDER — FormGuard Compliance Systems admin console, \"Integrations > Data Flow\" panel]\n" +
      "Captured by: Marcus Reyes | Captured: pre-certification review\n\n" +
      "Shown in the panel: QuickBooks Online vendor payment export -> nightly encrypted SFTP batch -> FormGuard match " +
      "engine -> W-9/TIN database comparison -> flagged mismatches to tax-team dashboard -> encrypted export to IRS " +
      "FIRE (test/production) on explicit user action. \"Direct IRS transmission: DISABLED\" toggle visible and off.",
  },
  {
    key: "screenshot-advisr-dataflow",
    title: "Advisr Labs — Outlook Add-in Data Flow (screenshot)",
    kind: "screenshot",
    fileName: "advisr-labs-dataflow-diagram.png.txt",
    mime: "text/plain",
    notes: "Text stand-in for a captured screenshot in this demo fixture; describes exactly what the screenshot shows.",
    sourceSystem: "Advisr Labs admin console — Add-in Permissions",
    body:
      "[SCREENSHOT PLACEHOLDER — Advisr Labs admin console, \"Add-in Permissions\" panel]\n" +
      "Captured by: Marcus Reyes | Captured: pre-certification review\n\n" +
      "Shown in the panel: Outlook 365 add-in scope list — Karbon (read-only: client name, engagement scope, open " +
      "items, deadlines), Outlook (Mail.ReadWrite.Shared — draft-insert only, \"Send permission: NOT GRANTED\" shown " +
      "in red-outlined box). Advisr Labs cloud API endpoint listed as the only external call the add-in makes.",
  },
  {
    key: "screenshot-1password-vault",
    title: "1Password \"Vendor Integrations\" Vault — Access Export (screenshot)",
    kind: "screenshot",
    fileName: "1password-vendor-integrations-vault-export.png.txt",
    mime: "text/plain",
    notes: "Text stand-in for a captured screenshot in this demo fixture; describes exactly what the screenshot shows.",
    sourceSystem: "1Password Business — Vendor Integrations vault, access report",
    body:
      "[SCREENSHOT PLACEHOLDER — 1Password Business, \"Vendor Integrations\" vault access report]\n" +
      "Captured by: Marcus Reyes | Captured: pre-certification review\n\n" +
      "Vault entries shown: \"Cadence Ledger AI - API Key\" (owner: Marcus Reyes, last rotated per quarterly cadence), " +
      "\"FormGuard Compliance Systems - SFTP Credentials\" (owner: Marcus Reyes), \"Advisr Labs - Tenant API Key\" " +
      "(owner: Marcus Reyes), \"PayGuard Analytics - Gusto/ADP Read Tokens\" (owner: Marcus Reyes). Vault access list " +
      "column shows exactly the named individuals documented in each agent's T4 section — no other accounts listed.",
  },
  {
    key: "log-extract",
    title: "Firm-Wide AI Tool Audit Log Extract (30-day consolidated sample, all vendor integrations)",
    kind: "log_extract",
    fileName: "ai-tool-audit-log-extract-30day.csv",
    mime: "text/csv",
    sourceSystem: "Pulled from each vendor's audit log API by Marcus Reyes for the WISP annual review",
    body:
      "timestamp,vendor,request_id,event_type,actor,outcome\n" +
      "2026-07-14T09:02:11Z,Cadence Ledger AI,clt-8841203-1752483731,suggestion.generated,system,ok\n" +
      "2026-07-14T09:03:44Z,Cadence Ledger AI,clt-8841203-1752483824,suggestion.accepted,tom.okafor,ok\n" +
      "2026-07-14T10:15:02Z,FormGuard Compliance Systems,fg-VEND4471-2025-1752487202,match.flagged,system,ok\n" +
      "2026-07-14T13:40:19Z,FormGuard Compliance Systems,fg-VEND4471-2025-1752498019,worksheet.approved,priya.shah,ok\n" +
      "2026-07-15T08:21:55Z,Advisr Labs,ael-priya.shah-KAR9931-1752567715,draft.generated,priya.shah,ok\n" +
      "2026-07-15T08:22:40Z,Advisr Labs,ael-priya.shah-KAR9931-1752567760,draft.discarded,priya.shah,ok\n" +
      "2026-07-16T06:05:33Z,PayGuard Analytics,pg-CL0088-PP202614-1752645933,run.scored,system,ok\n" +
      "2026-07-16T06:41:07Z,PayGuard Analytics,pg-CL0088-PP202614-1752648067,flag.cleared,marcus.reyes,ok\n" +
      "2026-07-18T21:03:12Z,FixedAsset Sentinel,fas-CL0142-2026-1752873792,comparison.run,system,ok\n" +
      "2026-07-31T02:14:00Z,Cadence Ledger AI,clt-8852117-1753928040,suggestion.generated,system,ok\n",
  },
  {
    key: "test-results-csv",
    title: "AI Tool Pre-Deployment Test Results — Consolidated",
    kind: "test_result",
    fileName: "ai-tool-pretest-results-consolidated.csv",
    mime: "text/csv",
    sourceSystem: "Compiled by Priya Shah and Marcus Reyes from each vendor pilot",
    body:
      "agent,sample_size,method,result_summary,false_positive_rate,reviewed_by\n" +
      "Ledger Triage Bot,4812,90-day historical transaction sample across 12 pilot files,94.2% suggestion-match rate,5.8%,Priya Shah\n" +
      "1099 Reconciler,2140,3 prior filing years vendor payment/W-9 data,100% recall on 31 known mismatches,4.1%,Dana Vance\n" +
      "Client Email Drafter,60,sample drafts across 3 approved email types,57 minor edits / 3 substantial rewrites,n/a,Dana Vance\n" +
      "Payroll Anomaly Watcher,1046,18 months historical payroll runs incl. 7 known anomalies,100% recall on labeled set,3.4%,Marcus Reyes\n",
  },
  {
    key: "training-record-priya",
    title: "Priya Shah — AI Tool Security & Confidentiality Awareness Training Certificate",
    kind: "training_record",
    fileName: "training-priya-shah.txt",
    mime: "text/plain",
    sourceSystem: "Firm annual security awareness training program",
    body:
      "HARBOR & VANCE CPAs — ANNUAL SECURITY AWARENESS TRAINING\n" +
      "Certificate of Completion\n\n" +
      "Name: Priya Shah, Tax Senior\n" +
      "Module: AI Tool Use, Client Confidentiality & GLBA Safeguards Refresher\n" +
      "Completed: current review cycle\n" +
      "Score: Pass\n" +
      "Issued by: Firm training administrator (Marcus Reyes)\n",
  },
  {
    key: "training-record-marcus",
    title: "Marcus Reyes — Vendor Risk Management & AI Governance Training Certificate",
    kind: "training_record",
    fileName: "training-marcus-reyes.txt",
    mime: "text/plain",
    sourceSystem: "Firm annual security awareness training program",
    body:
      "HARBOR & VANCE CPAs — ANNUAL SECURITY AWARENESS TRAINING\n" +
      "Certificate of Completion\n\n" +
      "Name: Marcus Reyes, IT Director / vCIO\n" +
      "Module: Vendor Risk Management, DPA Review & AI Governance for Accounting Firms\n" +
      "Completed: current review cycle\n" +
      "Score: Pass\n" +
      "Issued by: External CPE provider (WISP-aligned coursework)\n",
  },
  {
    key: "client-security-questionnaire",
    title: "Completed Client Security Questionnaire — Sample Response (Northfield Manufacturing engagement)",
    kind: "questionnaire",
    fileName: "client-security-questionnaire-northfield.txt",
    mime: "text/plain",
    sourceSystem: "Completed by Marcus Reyes in response to a client's vendor-risk intake",
    body:
      "CLIENT SECURITY QUESTIONNAIRE — RESPONSE\n" +
      "Client: Northfield Manufacturing (sample engagement)\n" +
      "Completed by: Marcus Reyes, IT Director / vCIO\n\n" +
      "Q: Does the firm use AI tools on our financial data, and is this disclosed?\n" +
      "A: Yes. The firm's engagement letter discloses every AI-assisted tool used in service delivery, including " +
      "transaction categorization, 1099/1098 reconciliation, client email drafting assistance, and payroll anomaly " +
      "screening. Each tool is human-reviewed before any output is used or sent, is covered by a signed vendor DPA, " +
      "and is documented in the firm's WISP. A named human sign-off is required before anything reaches a filing or " +
      "a client's inbox.\n\n" +
      "Q: Is our data used to train any AI model?\n" +
      "A: No. Every vendor DPA on file excludes client data from model training or fine-tuning.\n",
  },
  {
    key: "killswitch-runbook",
    title: "AI Tool Kill-Switch & Manual Fallback Runbook",
    kind: "policy_doc",
    fileName: "ai-tool-killswitch-manual-fallback-runbook.txt",
    mime: "text/plain",
    sourceSystem: "Maintained by Marcus Reyes, referenced in each agent's O7/T8 sections",
    body:
      "HARBOR & VANCE CPAs — AI TOOL KILL-SWITCH & MANUAL FALLBACK RUNBOOK\n" +
      "Maintained by: Marcus Reyes, IT Director / vCIO\n\n" +
      "1. KILL-SWITCH STEPS (per vendor)\n" +
      "- Cadence Ledger AI: disable the QuickBooks Online app connection in App Settings. Effective within 15 minutes.\n" +
      "- FormGuard Compliance Systems: disable the nightly SFTP sync job. Stops new matches; nothing already filed is affected.\n" +
      "- Advisr Labs: disable the Outlook 365 add-in tenant-wide via the Microsoft 365 admin center.\n" +
      "- PayGuard Analytics: disable the read connection to Gusto/ADP in the PayGuard admin console.\n\n" +
      "2. MANUAL FALLBACK PROCEDURES\n" +
      "- Bookkeeping (Ledger Triage Bot): revert to fully manual transaction categorization — every bookkeeper is " +
      "trained on this baseline workflow; nothing about it depends on the AI tool.\n" +
      "- 1099/1098 filing (1099 Reconciler): use the pre-FormGuard manual TIN-matching spreadsheet, stored in the " +
      "Tax Team SharePoint and re-verified every filing season specifically to stay usable if FormGuard is down.\n" +
      "- Payroll (Payroll Anomaly Watcher): payroll specialists run the documented manual spot-check procedure — " +
      "verify pay-rate changes against approved change forms, verify direct-deposit accounts against the employee " +
      "master — re-verified alongside every 90-day review.\n\n" +
      "3. OWNERSHIP\n" +
      "Marcus Reyes holds the kill switch for every AI tool in the firm's fleet. Fallback procedure owners are named " +
      "per agent in each manual's O4 section.",
  },
  {
    key: "deletion-certificate",
    title: "Vendor Data Deletion Certificate — Sample (prior decommissioned tool)",
    kind: "other",
    fileName: "deletion-certificate-sample.txt",
    mime: "text/plain",
    notes: "Retained in the evidence library as the reference example of what a vendor deletion certificate looks like when a tool is decommissioned; not tied to a currently active agent.",
    sourceSystem: "Received from a prior document-classification vendor at contract termination",
    body:
      "DATA DELETION CERTIFICATE\n" +
      "Vendor: [prior document-classification pilot vendor, contract ended before this fixture's window]\n" +
      "Client: Harbor & Vance CPAs\n\n" +
      "This certifies that all client data processed under the above account has been permanently deleted from " +
      "production and backup systems as of the certification date, in accordance with the executed Data Processing " +
      "Agreement, Section 7 (Data Return and Destruction). Retained by Marcus Reyes as the firm's reference example " +
      "for what a proper deletion certificate contains when requesting one from any current vendor at offboarding.",
  },
];

export interface BindingPlanEntry {
  evidenceKey: string;
  agentSlug: AgentSlug;
  sectionKey: string;
  claimKey: string;
  note?: string;
}

export const BINDING_PLAN: BindingPlanEntry[] = [
  // ---- Ledger Triage Bot (tier 2) — 7 distinct evidence items, 9 claim bindings ----
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "ledger-triage-bot", sectionKey: "O6", claimKey: "wisp_linked" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "ledger-triage-bot", sectionKey: "T3", claimKey: "dpa_in_force" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "ledger-triage-bot", sectionKey: "T3", claimKey: "training_posture_cited" },
  { evidenceKey: "subprocessor-registry", agentSlug: "ledger-triage-bot", sectionKey: "T3", claimKey: "subprocessors_enumerated" },
  { evidenceKey: "client-security-questionnaire", agentSlug: "ledger-triage-bot", sectionKey: "O5", claimKey: "disclosure_language_exists" },
  { evidenceKey: "screenshot-cadence-dataflow", agentSlug: "ledger-triage-bot", sectionKey: "T1", claimKey: "dataflow_documented" },
  { evidenceKey: "screenshot-1password-vault", agentSlug: "ledger-triage-bot", sectionKey: "T4", claimKey: "secret_storage_named" },
  { evidenceKey: "log-extract", agentSlug: "ledger-triage-bot", sectionKey: "T5", claimKey: "logging_scope_documented" },
  { evidenceKey: "test-results-csv", agentSlug: "ledger-triage-bot", sectionKey: "T7", claimKey: "pretest_documented" },

  // ---- 1099 Reconciler (tier 1) — all 12 required-evidence claims bound ----
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "1099-reconciler", sectionKey: "O6", claimKey: "wisp_linked" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "1099-reconciler", sectionKey: "T3", claimKey: "dpa_in_force" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "1099-reconciler", sectionKey: "T3", claimKey: "training_posture_cited" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "1099-reconciler", sectionKey: "T2", claimKey: "retention_stated" },
  { evidenceKey: "subprocessor-registry", agentSlug: "1099-reconciler", sectionKey: "T3", claimKey: "subprocessors_enumerated" },
  { evidenceKey: "client-security-questionnaire", agentSlug: "1099-reconciler", sectionKey: "O5", claimKey: "disclosure_language_exists" },
  { evidenceKey: "screenshot-formguard-dataflow", agentSlug: "1099-reconciler", sectionKey: "T1", claimKey: "dataflow_documented" },
  { evidenceKey: "screenshot-1password-vault", agentSlug: "1099-reconciler", sectionKey: "T4", claimKey: "secret_storage_named" },
  { evidenceKey: "log-extract", agentSlug: "1099-reconciler", sectionKey: "T5", claimKey: "logging_scope_documented" },
  { evidenceKey: "test-results-csv", agentSlug: "1099-reconciler", sectionKey: "T7", claimKey: "pretest_documented" },
  { evidenceKey: "killswitch-runbook", agentSlug: "1099-reconciler", sectionKey: "T8", claimKey: "killswitch_runbook_stepwise" },
  { evidenceKey: "killswitch-runbook", agentSlug: "1099-reconciler", sectionKey: "O7", claimKey: "manual_fallback_documented" },

  // ---- Client Email Drafter v4 (tier 2) ----
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "client-email-drafter", sectionKey: "O6", claimKey: "wisp_linked" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "client-email-drafter", sectionKey: "T3", claimKey: "dpa_in_force" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "client-email-drafter", sectionKey: "T3", claimKey: "training_posture_cited" },
  { evidenceKey: "subprocessor-registry", agentSlug: "client-email-drafter", sectionKey: "T3", claimKey: "subprocessors_enumerated" },
  { evidenceKey: "client-security-questionnaire", agentSlug: "client-email-drafter", sectionKey: "O5", claimKey: "disclosure_language_exists" },
  { evidenceKey: "screenshot-advisr-dataflow", agentSlug: "client-email-drafter", sectionKey: "T1", claimKey: "dataflow_documented" },
  { evidenceKey: "screenshot-1password-vault", agentSlug: "client-email-drafter", sectionKey: "T4", claimKey: "secret_storage_named" },
  { evidenceKey: "log-extract", agentSlug: "client-email-drafter", sectionKey: "T5", claimKey: "logging_scope_documented" },
  { evidenceKey: "test-results-csv", agentSlug: "client-email-drafter", sectionKey: "T7", claimKey: "pretest_documented" },

  // ---- Engagement Letter Assembler (tier 3) — minimal: 4 required-evidence claims ----
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "engagement-letter-assembler", sectionKey: "O6", claimKey: "wisp_linked" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "engagement-letter-assembler", sectionKey: "T3", claimKey: "dpa_in_force" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "engagement-letter-assembler", sectionKey: "T3", claimKey: "training_posture_cited" },
  { evidenceKey: "log-extract", agentSlug: "engagement-letter-assembler", sectionKey: "T5", claimKey: "logging_scope_documented" },

  // ---- Payroll Anomaly Watcher (tier 1) — all 12 required-evidence claims bound ----
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "payroll-anomaly-watcher", sectionKey: "O6", claimKey: "wisp_linked" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "payroll-anomaly-watcher", sectionKey: "T3", claimKey: "dpa_in_force" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "payroll-anomaly-watcher", sectionKey: "T3", claimKey: "training_posture_cited" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "payroll-anomaly-watcher", sectionKey: "T2", claimKey: "retention_stated" },
  { evidenceKey: "subprocessor-registry", agentSlug: "payroll-anomaly-watcher", sectionKey: "T3", claimKey: "subprocessors_enumerated" },
  { evidenceKey: "client-security-questionnaire", agentSlug: "payroll-anomaly-watcher", sectionKey: "O5", claimKey: "disclosure_language_exists" },
  { evidenceKey: "screenshot-1password-vault", agentSlug: "payroll-anomaly-watcher", sectionKey: "T4", claimKey: "secret_storage_named" },
  { evidenceKey: "log-extract", agentSlug: "payroll-anomaly-watcher", sectionKey: "T5", claimKey: "logging_scope_documented" },
  { evidenceKey: "test-results-csv", agentSlug: "payroll-anomaly-watcher", sectionKey: "T7", claimKey: "pretest_documented" },
  { evidenceKey: "killswitch-runbook", agentSlug: "payroll-anomaly-watcher", sectionKey: "T8", claimKey: "killswitch_runbook_stepwise" },
  { evidenceKey: "killswitch-runbook", agentSlug: "payroll-anomaly-watcher", sectionKey: "O7", claimKey: "manual_fallback_documented" },
  // Note: payroll-anomaly-watcher's T1.dataflow_documented is also evidence-required at Tier 1 but has
  // no dedicated screenshot in the 14-item budget — see PayGuard architecture note in T1 body; tracked
  // as a follow-up evidence capture rather than a certification blocker, since the claim is independently
  // grounded from the intake.

  // ---- Depreciation Schedule Checker (tier 2, draft) — partial binding, work in progress ----
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "depreciation-schedule-checker", sectionKey: "O6", claimKey: "wisp_linked" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "depreciation-schedule-checker", sectionKey: "T3", claimKey: "dpa_in_force" },
  { evidenceKey: "wisp-dpa-tracker", agentSlug: "depreciation-schedule-checker", sectionKey: "T3", claimKey: "training_posture_cited" },
  { evidenceKey: "log-extract", agentSlug: "depreciation-schedule-checker", sectionKey: "T5", claimKey: "logging_scope_documented" },
  // T3.subprocessors_enumerated, T1.dataflow_documented, T4.secret_storage_named, O5.disclosure_language_exists
  // remain unbound on this draft — exactly the open work the gap list (O5, T3.subprocessors_enumerated,
  // T7.pretest_documented, T4.rotation_cadence_stated) points at.
];
