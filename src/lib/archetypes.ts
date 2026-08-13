/**
 * Ten seeded agent archetypes. Plan §8 Step 0. Picking one pre-fills
 * roughly 40% of the intake (name template, purpose, typical data classes,
 * typical autonomy level, typical systems touched) so a firm can get from
 * "we have this agent" to a scored draft in under a minute. Every prefilled
 * value stays fully editable in the wizard — this is a starting point, not
 * a locked answer.
 */

import type {
  AutonomyLevel,
  DataSensitivity,
  ExternalExposureInput,
  FinancialImpactInput,
  ReversibilityInput,
} from "@/lib/risk-tier";

export type BusinessFunctionValue =
  | "bookkeeping"
  | "tax_prep"
  | "payroll"
  | "audit"
  | "advisory"
  | "client_comms"
  | "admin"
  | "other";

export type DeploymentSurfaceValue =
  | "vendor_saas"
  | "browser_extension"
  | "api_integration"
  | "internal_script"
  | "desktop_app";

export interface Archetype {
  key: string;
  cardTitle: string;
  cardDescription: string;
  /** prefilled into intake step 1 */
  nameTemplate: string;
  purpose: string;
  businessFunction: BusinessFunctionValue;
  deploymentSurface: DeploymentSurfaceValue;
  /** prefilled into intake step 2 */
  typicalDataClasses: string[];
  typicalSystemsTouched: string[];
  /** prefilled into intake step 3 — the five risk factors */
  typicalAutonomy: AutonomyLevel;
  typicalDataSensitivity: DataSensitivity;
  typicalReversibility: ReversibilityInput;
  typicalExternalExposure: ExternalExposureInput;
  typicalFinancialImpact: FinancialImpactInput;
  typicalApprovedActions: string;
  typicalRedLines: string;
  typicalHitlPoints: string;
}

export const ARCHETYPES: Archetype[] = [
  {
    key: "bank_feed_categorizer",
    cardTitle: "Bank-feed categorizer",
    cardDescription: "Categorizes bank and card feed transactions into the chart of accounts.",
    nameTemplate: "Bank Feed Categorizer",
    purpose: "Categorizes incoming bank and credit card feed transactions against the client chart of accounts.",
    businessFunction: "bookkeeping",
    deploymentSurface: "vendor_saas",
    typicalDataClasses: ["business_financial_transactions", "vendor_names"],
    typicalSystemsTouched: ["QuickBooks Online", "Plaid feed"],
    typicalAutonomy: "acts_with_approval",
    typicalDataSensitivity: "business",
    typicalReversibility: "effortful",
    typicalExternalExposure: "internal",
    typicalFinancialImpact: "internal",
    typicalApprovedActions: "Propose category and class for each new bank feed transaction.",
    typicalRedLines: "Never create or post a journal entry without preparer approval.",
    typicalHitlPoints: "Preparer reviews and approves every batch before posting.",
  },
  {
    key: "1099_1098_reconciler",
    cardTitle: "1099/1098 reconciler",
    cardDescription: "Reconciles vendor payments against 1099/1098 filing thresholds and vendor TINs.",
    nameTemplate: "1099/1098 Reconciler",
    purpose: "Reconciles vendor payment totals against 1099/1098 filing thresholds and flags vendors needing forms.",
    businessFunction: "tax_prep",
    deploymentSurface: "vendor_saas",
    typicalDataClasses: ["vendor_tin", "payment_history"],
    typicalSystemsTouched: ["QuickBooks Online", "Track1099"],
    typicalAutonomy: "drafts",
    typicalDataSensitivity: "ssn_tin_or_payroll",
    typicalReversibility: "effortful",
    typicalExternalExposure: "external_send",
    typicalFinancialImpact: "filed_or_remitted",
    typicalApprovedActions: "Draft 1099/1098 forms for preparer review before e-filing.",
    typicalRedLines: "Never e-file a form without a named preparer's sign-off.",
    typicalHitlPoints: "Preparer reviews every drafted form and vendor TIN match before filing.",
  },
  {
    key: "client_email_drafter",
    cardTitle: "Client email drafter",
    cardDescription: "Drafts routine client-facing emails for staff review before sending.",
    nameTemplate: "Client Email Drafter",
    purpose: "Drafts routine client communications (status updates, document requests) for staff review.",
    businessFunction: "client_comms",
    deploymentSurface: "browser_extension",
    typicalDataClasses: ["client_contact_info", "engagement_status"],
    typicalSystemsTouched: ["Outlook", "Practice management portal"],
    typicalAutonomy: "drafts",
    typicalDataSensitivity: "business",
    typicalReversibility: "full",
    typicalExternalExposure: "external_send",
    typicalFinancialImpact: "none",
    typicalApprovedActions: "Draft client emails for routine status updates and document requests.",
    typicalRedLines: "Never send an email directly to a client without staff review.",
    typicalHitlPoints: "Staff member reviews and sends every drafted email manually.",
  },
  {
    key: "engagement_letter_assembler",
    cardTitle: "Engagement-letter assembler",
    cardDescription: "Assembles engagement letters from firm templates and client/engagement data.",
    nameTemplate: "Engagement Letter Assembler",
    purpose: "Assembles engagement letters from firm-approved templates using client and scope data.",
    businessFunction: "admin",
    deploymentSurface: "vendor_saas",
    typicalDataClasses: ["client_contact_info", "engagement_scope"],
    typicalSystemsTouched: ["DocuSign", "Practice management CRM"],
    typicalAutonomy: "drafts",
    typicalDataSensitivity: "business",
    typicalReversibility: "full",
    typicalExternalExposure: "external_send",
    typicalFinancialImpact: "none",
    typicalApprovedActions: "Assemble engagement letters from approved templates for partner review.",
    typicalRedLines: "Never send a letter to a client without partner sign-off.",
    typicalHitlPoints: "Partner reviews and approves every letter before it is sent for signature.",
  },
  {
    key: "depreciation_schedule_checker",
    cardTitle: "Depreciation schedule checker",
    cardDescription: "Checks fixed-asset depreciation schedules for method, life, and convention errors.",
    nameTemplate: "Depreciation Schedule Checker",
    purpose: "Reviews fixed-asset depreciation schedules for method, useful-life, and convention errors.",
    businessFunction: "tax_prep",
    deploymentSurface: "vendor_saas",
    typicalDataClasses: ["asset_register", "business_financial_transactions"],
    typicalSystemsTouched: ["Fixed asset software", "Tax prep software"],
    typicalAutonomy: "suggests",
    typicalDataSensitivity: "business",
    typicalReversibility: "full",
    typicalExternalExposure: "internal",
    typicalFinancialImpact: "client_financials",
    typicalApprovedActions: "Flag depreciation schedule entries that look inconsistent with method or life.",
    typicalRedLines: "Never change a depreciation schedule entry directly.",
    typicalHitlPoints: "Preparer reviews every flagged entry before making any change.",
  },
  {
    key: "payroll_anomaly_watcher",
    cardTitle: "Payroll anomaly watcher",
    cardDescription: "Flags unusual payroll runs (rate changes, duplicate payees, missing withholdings).",
    nameTemplate: "Payroll Anomaly Watcher",
    purpose: "Flags unusual payroll run patterns such as rate changes, duplicate payees, or missing withholdings.",
    businessFunction: "payroll",
    deploymentSurface: "api_integration",
    typicalDataClasses: ["payroll_data", "employee_ssn"],
    typicalSystemsTouched: ["Gusto", "ADP"],
    typicalAutonomy: "suggests",
    typicalDataSensitivity: "ssn_tin_or_payroll",
    typicalReversibility: "effortful",
    typicalExternalExposure: "internal",
    typicalFinancialImpact: "client_financials",
    typicalApprovedActions: "Flag payroll runs with anomalies for preparer review before processing.",
    typicalRedLines: "Never approve or release a payroll run.",
    typicalHitlPoints: "Preparer reviews every flagged run before payroll is released.",
  },
  {
    key: "document_classifier_ocr_router",
    cardTitle: "Document classifier / OCR router",
    cardDescription: "Classifies and routes incoming client documents to the right workpaper or folder.",
    nameTemplate: "Document Classifier / OCR Router",
    purpose: "Classifies incoming client documents via OCR and routes them to the correct workpaper or folder.",
    businessFunction: "admin",
    deploymentSurface: "api_integration",
    typicalDataClasses: ["client_documents", "mixed_business_records"],
    typicalSystemsTouched: ["SmartVault", "ShareFile"],
    typicalAutonomy: "acts_with_approval",
    typicalDataSensitivity: "pii",
    typicalReversibility: "effortful",
    typicalExternalExposure: "internal",
    typicalFinancialImpact: "none",
    typicalApprovedActions: "Classify and route incoming documents to their designated folder.",
    typicalRedLines: "Never delete or overwrite an existing document.",
    typicalHitlPoints: "Staff spot-checks routing weekly; misroutes are corrected manually.",
  },
  {
    key: "meeting_notes_summarizer",
    cardTitle: "Meeting-notes summarizer",
    cardDescription: "Summarizes client meeting recordings/notes into action items and a client-ready recap.",
    nameTemplate: "Meeting Notes Summarizer",
    purpose: "Summarizes client meeting recordings or notes into internal action items and a client-ready recap.",
    businessFunction: "advisory",
    deploymentSurface: "vendor_saas",
    typicalDataClasses: ["meeting_recordings", "client_contact_info"],
    typicalSystemsTouched: ["Zoom", "Otter.ai"],
    typicalAutonomy: "drafts",
    typicalDataSensitivity: "business",
    typicalReversibility: "full",
    typicalExternalExposure: "deliverable",
    typicalFinancialImpact: "none",
    typicalApprovedActions: "Summarize meeting recordings into action items and a draft recap.",
    typicalRedLines: "Never send the recap directly to a client without staff review.",
    typicalHitlPoints: "Staff reviews the summary and recap before it is shared internally or externally.",
  },
  {
    key: "tax_research_assistant",
    cardTitle: "Tax-research assistant",
    cardDescription: "Answers tax-technical research questions with citations for preparer verification.",
    nameTemplate: "Tax Research Assistant",
    purpose: "Answers tax-technical research questions with citations for a preparer to independently verify.",
    businessFunction: "tax_prep",
    deploymentSurface: "vendor_saas",
    typicalDataClasses: ["business", "no_client_pii"],
    typicalSystemsTouched: ["CCH AnswerConnect", "Checkpoint"],
    typicalAutonomy: "suggests",
    typicalDataSensitivity: "none",
    typicalReversibility: "full",
    typicalExternalExposure: "internal",
    typicalFinancialImpact: "none",
    typicalApprovedActions: "Answer tax-technical research questions with citations to primary sources.",
    typicalRedLines: "Never present a research answer as a filing position without preparer verification.",
    typicalHitlPoints: "Preparer independently verifies every citation before relying on the answer.",
  },
  {
    key: "workpaper_reviewer",
    cardTitle: "Workpaper reviewer",
    cardDescription: "Reviews completed workpapers against firm checklists and flags exceptions.",
    nameTemplate: "Workpaper Reviewer",
    purpose: "Reviews completed workpapers against firm review checklists and flags exceptions for the reviewer.",
    businessFunction: "audit",
    deploymentSurface: "vendor_saas",
    typicalDataClasses: ["client_financials", "workpaper_data"],
    typicalSystemsTouched: ["CCH Axcess", "Caseware"],
    typicalAutonomy: "acts_with_approval",
    typicalDataSensitivity: "pii",
    typicalReversibility: "effortful",
    typicalExternalExposure: "internal",
    typicalFinancialImpact: "client_financials",
    typicalApprovedActions: "Flag workpaper exceptions against the firm's review checklist for reviewer attention.",
    typicalRedLines: "Never sign off or clear a review point itself.",
    typicalHitlPoints: "Named reviewer clears or overrides every flagged exception.",
  },
];

export function getArchetype(key: string): Archetype | undefined {
  return ARCHETYPES.find((a) => a.key === key);
}
