/**
 * The manual — exact structure. Plan §7. THE shared contract between the
 * generation engine (M3), the reader/editor (M4), and export (M6). Do not
 * duplicate this list anywhere else — import SECTION_SPEC.
 *
 * requiredClaims are declared per section; requiresEvidenceTiers says which
 * risk tiers that particular claim needs a bound evidence item at (an empty
 * array means the claim never requires evidence).
 */

export type SectionAudience = "owner" | "staff" | "it";

export interface ClaimSpec {
  key: string;
  text: string;
  requiresEvidenceTiers: Array<1 | 2 | 3>;
}

export interface SectionSpec {
  key: string;
  audience: SectionAudience;
  title: string;
  ordinal: number;
  purpose: string;
  /** tiers at which this section is required; sections not listed here are required at every tier */
  requiredAtTiers?: Array<1 | 2 | 3>;
  claims: ClaimSpec[];
  /** true for O8 / S7 — rendered from data, never model-authored */
  rendered?: boolean;
}

export const SECTION_SPEC: SectionSpec[] = [
  // ───────── OWNER / PARTNER VIEW ─────────
  {
    key: "O1",
    audience: "owner",
    ordinal: 1,
    title: "Agent identity and purpose",
    purpose:
      "What this agent is, the vendor and model behind it, where it runs, which business function it serves, when it went live, and in one sentence why the firm uses it.",
    claims: [
      { key: "vendor_named", text: "The vendor and model behind this agent are named.", requiresEvidenceTiers: [] },
      { key: "golive_dated", text: "The go-live date is recorded.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "O2",
    audience: "owner",
    ordinal: 2,
    title: "Authority envelope",
    purpose:
      "What it may do, what it must never do, its autonomy level, and every point where a human must intervene before output is used.",
    claims: [
      { key: "approved_actions_listed", text: "Approved actions are listed.", requiresEvidenceTiers: [] },
      { key: "red_lines_listed", text: "Red lines (things it must never do) are listed.", requiresEvidenceTiers: [] },
      { key: "hitl_points_named", text: "Human-in-the-loop intervention points are named.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "O3",
    audience: "owner",
    ordinal: 3,
    title: "Risk tier and rationale",
    purpose: "The computed tier, the five scored factors with their score, and what the tier obligates.",
    claims: [{ key: "tier_justified", text: "The risk tier is justified by a reproducible score breakdown.", requiresEvidenceTiers: [] }],
  },
  {
    key: "O4",
    audience: "owner",
    ordinal: 4,
    title: "Accountability",
    purpose: "Named agent owner and backup, escalation chain, vendor support contacts, and review cadence.",
    claims: [
      { key: "owner_named", text: "The agent owner and backup owner are named.", requiresEvidenceTiers: [] },
      { key: "escalation_chain_named", text: "The escalation chain is named.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "O5",
    audience: "owner",
    ordinal: 5,
    title: "Client and third-party disclosure position",
    purpose: "What the firm tells clients about this agent, engagement-letter language, consent, subprocessor status.",
    claims: [
      { key: "disclosure_language_exists", text: "Client disclosure language exists.", requiresEvidenceTiers: [1, 2] },
      { key: "consent_position_stated", text: "The client-consent position is stated.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "O6",
    audience: "owner",
    ordinal: 6,
    title: "Regulatory and professional standing",
    purpose: "How this agent sits against the firm's WISP, GLBA, AICPA due-care/confidentiality, state board rules, contract clauses.",
    claims: [
      { key: "wisp_linked", text: "This agent is linked to the firm's written information security plan.", requiresEvidenceTiers: [1, 2, 3] },
      { key: "confidentiality_position_stated", text: "The confidentiality position is stated.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "O7",
    audience: "owner",
    ordinal: 7,
    title: "Failure modes and continuity",
    purpose: "Top failure modes, blast radius, who holds the kill switch, manual fallback, recovery time.",
    requiredAtTiers: [1, 2],
    claims: [
      { key: "failure_modes_listed", text: "The most likely failure modes are listed.", requiresEvidenceTiers: [] },
      { key: "kill_switch_owner_named", text: "The kill-switch owner is named.", requiresEvidenceTiers: [] },
      { key: "manual_fallback_documented", text: "The manual fallback procedure is documented.", requiresEvidenceTiers: [1] },
    ],
  },
  {
    key: "O8",
    audience: "owner",
    ordinal: 8,
    title: "Certification and attestation record",
    purpose: "Rendered, not written: who certified this version, statement, timestamp, content hash, open exceptions, acknowledgement coverage, next review date.",
    claims: [],
    rendered: true,
  },

  // ───────── STAFF / PREPARER VIEW ─────────
  {
    key: "S1",
    audience: "staff",
    ordinal: 1,
    title: "When to use this agent",
    purpose: "The approved task list and engagement/client types it is cleared for.",
    claims: [{ key: "approved_tasks_listed", text: "Approved tasks are listed.", requiresEvidenceTiers: [] }],
  },
  {
    key: "S2",
    audience: "staff",
    ordinal: 2,
    title: "When NOT to use it",
    purpose: "Prohibited inputs, prohibited engagements, opted-out clients, and the \"if unsure, don't\" rule.",
    claims: [
      { key: "prohibited_inputs_listed", text: "Prohibited inputs are listed.", requiresEvidenceTiers: [] },
      { key: "optout_handling_stated", text: "Client opt-out handling is stated.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "S3",
    audience: "staff",
    ordinal: 3,
    title: "How to use it correctly",
    purpose: "Step-by-step operating procedure, required inputs, entry conventions.",
    claims: [{ key: "procedure_stepwise", text: "The operating procedure is stepwise and concrete.", requiresEvidenceTiers: [] }],
  },
  {
    key: "S4",
    audience: "staff",
    ordinal: 4,
    title: "What you must check before accepting output",
    purpose: "Itemized review checklist per output type and the sign-off requirement.",
    claims: [
      { key: "checklist_itemized", text: "The pre-acceptance checklist is itemized.", requiresEvidenceTiers: [1, 2] },
      { key: "signoff_requirement_stated", text: "The human sign-off requirement is stated.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "S5",
    audience: "staff",
    ordinal: 5,
    title: "Red lines and stop conditions",
    purpose: "The specific things that mean stop immediately and tell someone.",
    claims: [{ key: "stop_conditions_listed", text: "Stop conditions are listed.", requiresEvidenceTiers: [] }],
  },
  {
    key: "S6",
    audience: "staff",
    ordinal: 6,
    title: "Escalation and incident reporting",
    purpose: "Who to tell, within what time, what to capture, what happens next.",
    claims: [{ key: "escalation_timeframe_stated", text: "The escalation timeframe is stated.", requiresEvidenceTiers: [] }],
  },
  {
    key: "S7",
    audience: "staff",
    ordinal: 7,
    title: "Your acknowledgement",
    purpose: "Rendered: the statement the staff member signs, version and content hash, acknowledgement history.",
    claims: [],
    rendered: true,
  },

  // ───────── IT / SECURITY VIEW ─────────
  {
    key: "T1",
    audience: "it",
    ordinal: 1,
    title: "Architecture and data flow",
    purpose: "Systems touched, direction of flow, network path, where data comes to rest.",
    claims: [{ key: "dataflow_documented", text: "The data flow is documented.", requiresEvidenceTiers: [1, 2] }],
  },
  {
    key: "T2",
    audience: "it",
    ordinal: 2,
    title: "Data inventory and classification",
    purpose: "Every data class the agent sees, approximate volumes, residency, retention.",
    claims: [
      { key: "data_classes_enumerated", text: "Data classes are enumerated.", requiresEvidenceTiers: [] },
      { key: "residency_stated", text: "Data residency is stated.", requiresEvidenceTiers: [] },
      { key: "retention_stated", text: "Retention is stated.", requiresEvidenceTiers: [1] },
    ],
  },
  {
    key: "T3",
    audience: "it",
    ordinal: 3,
    title: "Model, vendor and subprocessor chain",
    purpose: "Vendor, model family/id, hosting region, subprocessor chain, training-on-customer-data posture, DPA status, security review record.",
    claims: [
      { key: "dpa_in_force", text: "A DPA is in force with the vendor.", requiresEvidenceTiers: [1, 2, 3] },
      { key: "subprocessors_enumerated", text: "Subprocessors are enumerated.", requiresEvidenceTiers: [1, 2] },
      { key: "training_posture_cited", text: "The training-on-customer-data posture is cited.", requiresEvidenceTiers: [1, 2, 3] },
    ],
  },
  {
    key: "T4",
    audience: "it",
    ordinal: 4,
    title: "Identity, access and secrets",
    purpose: "Who/what can invoke it, service accounts, credential storage, rotation cadence, MFA/SSO posture, deprovisioning trigger.",
    claims: [
      { key: "access_list_documented", text: "The access list is documented.", requiresEvidenceTiers: [] },
      { key: "secret_storage_named", text: "Secret storage is named.", requiresEvidenceTiers: [1, 2] },
      { key: "rotation_cadence_stated", text: "The credential rotation cadence is stated.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "T5",
    audience: "it",
    ordinal: 5,
    title: "Logging, monitoring and retention",
    purpose: "What is logged, retention window, review owner/cadence, alert thresholds, and the request-ID correlation scheme.",
    claims: [
      { key: "logging_scope_documented", text: "The logging scope is documented.", requiresEvidenceTiers: [1, 2, 3] },
      { key: "correlation_scheme_stated", text: "The request-ID correlation scheme is stated.", requiresEvidenceTiers: [] },
      { key: "review_owner_named", text: "The log review owner is named.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "T6",
    audience: "it",
    ordinal: 6,
    title: "Controls in force",
    purpose: "The mapped control statements for this tier — the anchor for the evidence tab and the exceptions register.",
    claims: [{ key: "controls_mapped", text: "Tier-appropriate controls are mapped.", requiresEvidenceTiers: [] }],
  },
  {
    key: "T7",
    audience: "it",
    ordinal: 7,
    title: "Testing and validation record",
    purpose: "Pre-deployment tests run, sample sizes, pass/fail results, known limitations, re-test cadence.",
    requiredAtTiers: [1, 2],
    claims: [
      { key: "pretest_documented", text: "Pre-deployment testing is documented.", requiresEvidenceTiers: [1, 2] },
      { key: "retest_cadence_stated", text: "The re-test cadence is stated.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "T8",
    audience: "it",
    ordinal: 8,
    title: "Incident response for this agent",
    purpose: "Detection signals, containment steps, the kill-switch runbook, notification obligations, who declares an incident.",
    requiredAtTiers: [1, 2],
    claims: [
      { key: "killswitch_runbook_stepwise", text: "The kill-switch runbook is stepwise.", requiresEvidenceTiers: [1] },
      { key: "notification_clocks_stated", text: "Notification clocks are stated.", requiresEvidenceTiers: [] },
    ],
  },
  {
    key: "T9",
    audience: "it",
    ordinal: 9,
    title: "Decommissioning",
    purpose: "Data deletion procedure and proof, credential revocation, vendor offboarding, records to retain.",
    claims: [
      { key: "deletion_procedure_documented", text: "The deletion procedure is documented.", requiresEvidenceTiers: [] },
      { key: "retention_after_decom_stated", text: "Post-decommission retention is stated.", requiresEvidenceTiers: [] },
    ],
  },
];

export function sectionsForAudience(a: SectionAudience): SectionSpec[] {
  return SECTION_SPEC.filter((s) => s.audience === a).sort((x, y) => x.ordinal - y.ordinal);
}

export function isSectionRequiredAtTier(section: SectionSpec, tier: 1 | 2 | 3): boolean {
  if (!section.requiredAtTiers) return true;
  return section.requiredAtTiers.includes(tier);
}

export function claimsRequiringEvidenceAtTier(tier: 1 | 2 | 3): { sectionKey: string; claim: ClaimSpec }[] {
  const out: { sectionKey: string; claim: ClaimSpec }[] = [];
  for (const s of SECTION_SPEC) {
    for (const c of s.claims) {
      if (c.requiresEvidenceTiers.includes(tier)) out.push({ sectionKey: s.key, claim: c });
    }
  }
  return out;
}
