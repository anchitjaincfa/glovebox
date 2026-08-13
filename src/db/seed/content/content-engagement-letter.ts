import type { ManualContent } from "./types";

/** Tier 3 — minimal required evidence (4 claims: WISP link, DPA, training posture, logging scope). */
export const ENGAGEMENT_LETTER_CONTENT: ManualContent = {
  O1: {
    body:
      "Engagement Letter Assembler assembles a first-draft engagement letter from the firm's approved clause library plus a client name, entity type, scope, and fee terms a partner types in. It is built in-house on CanopyDocs, Inc.'s template platform — a rules-based clause assembly engine with a GPT-4o-mini pass for language polish — and has been in use since the go-live date recorded below.",
    claims: [
      { key: "vendor_named", text: "Vendor is CanopyDocs, Inc.; a rules-based clause assembly engine with GPT-4o-mini language polish.", grounded: true },
      { key: "golive_dated", text: "Go-live date is recorded from intake and rendered automatically.", grounded: true },
    ],
  },
  O2: {
    body:
      "**May do:** assemble a first-draft engagement letter from the firm's pre-approved clause library based on client name, entity type, scope, and fee inputs a partner provides.\n\n**Must never do:** send anything to a client, invent a clause not in the approved library, or change the firm's standard liability/indemnification language.\n\n**Autonomy level:** drafts only.\n\n**Human-in-the-loop points:** the assigned partner reviews and edits every draft before it goes anywhere near a client — this tool has no path to a client that skips that review.",
    claims: [
      { key: "approved_actions_listed", text: "Approved action: assemble a first-draft engagement letter from the approved clause library using partner-provided inputs.", grounded: true },
      { key: "red_lines_listed", text: "Red lines: never sends to a client, never invents a clause outside the library, never alters standard liability language.", grounded: true },
      { key: "hitl_points_named", text: "The assigned partner reviews and edits every draft before it can reach a client.", grounded: true },
    ],
  },
  O3: {
    body:
      "Engagement Letter Assembler scores **Tier 3** with a total of 6 points: data sensitivity — client name and entity type, business data (2) — plus autonomy — drafts only (1) — plus reversibility — a draft is fully reversible, edit or discard (0) — plus external exposure — it produces a deliverable a partner reviews before sending (3) — plus financial impact — none, it doesn't touch client financials (0). Tier 3 obligates a 365-day review cadence and four evidence-bound claims: WISP linkage, DPA, training posture, and logging scope.",
    claims: [
      { key: "tier_justified", text: "Score 6 (business data 2 + drafts 1 + full reversibility 0 + deliverable exposure 3 + no financial impact 0) = Tier 3, 365-day review cadence.", grounded: true },
    ],
  },
  O4: {
    body:
      "**Owner:** Dana Vance, Managing Partner. **Backup owner:** Marcus Reyes, IT Director/vCIO — covers template-library administration. **Escalation chain:** any concern about generated language goes to Dana directly. **Vendor contact:** CanopyDocs support desk. **Review cadence:** every 365 days.",
    claims: [
      { key: "owner_named", text: "Owner: Dana Vance (Managing Partner). Backup: Marcus Reyes (IT Director/vCIO).", grounded: true },
      { key: "escalation_chain_named", text: "Concerns about generated language escalate directly to Dana Vance.", grounded: true },
    ],
  },
  O5: {
    body:
      "No client-facing disclosure is required at this tier — the tool never sends anything to a client, and every draft is a partner's own reviewed and edited work product by the time a client sees it. No client consent question arises since there is no automated client-facing output.",
    claims: [
      { key: "disclosure_language_exists", text: "Not evidence-required at Tier 3; no client-facing disclosure applies since the tool never sends anything to a client.", grounded: true },
      { key: "consent_position_stated", text: "No client consent question arises; the tool never produces client-facing output without partner review and editing first.", grounded: true },
    ],
  },
  O6: {
    body:
      "Engagement Letter Assembler is named in the firm's WISP under \"Internal Drafting Tools,\" the lowest-scrutiny category, reflecting that it never touches client financial data and never reaches a client without a full partner rewrite pass. Its use is consistent with AICPA due-care standards precisely because the partner remains the actual author of record for anything sent.",
    claims: [
      { key: "wisp_linked", text: "Named in the firm WISP under Internal Drafting Tools (lowest-scrutiny category).", grounded: true },
      { key: "confidentiality_position_stated", text: "Client data touched by this tool carries the firm's standard confidentiality commitment.", grounded: true },
    ],
  },
  O7: {
    body:
      "Not a required section at Tier 3, included for completeness. The main failure mode is a stale clause in the library after a fee-schedule change; Marcus Reyes maintains the library and corrects it on discovery. There is no dedicated kill switch — worst case, partners draft engagement letters from the prior Word template, which every partner still has.",
    claims: [
      { key: "failure_modes_listed", text: "Main failure mode is a stale clause in the library after a fee-schedule change.", grounded: true },
      { key: "kill_switch_owner_named", text: "No dedicated kill switch needed; Marcus Reyes maintains and corrects the clause library directly.", grounded: true },
      { key: "manual_fallback_documented", text: "Fallback is the prior Word template, which every partner still retains a copy of.", grounded: true },
    ],
  },
  S1: {
    body:
      "Use Engagement Letter Assembler when starting a new engagement letter for a new or renewing client — it saves you re-typing standard scope and fee language, not the judgment about what that language should say.",
    claims: [{ key: "approved_tasks_listed", text: "Approved task: assembling the first draft of a new or renewal engagement letter.", grounded: true }],
  },
  S2: {
    body:
      "Never use it for anything outside a standard engagement letter — not proposals, not scope-change amendments mid-engagement, and never for a client relationship with any non-standard liability terms; those go straight to Dana for a hand-drafted letter. There's no client opt-out concept here since clients never interact with the tool directly.",
    claims: [
      { key: "prohibited_inputs_listed", text: "Prohibited: proposals, mid-engagement scope amendments, and any non-standard liability terms.", grounded: true },
      { key: "optout_handling_stated", text: "No client opt-out applies; clients never interact with the tool directly.", grounded: true },
    ],
  },
  S3: {
    body:
      "1. Open CanopyDocs and select the engagement type (tax prep, bookkeeping, advisory, etc.).\n2. Enter the client name, entity type, scope, and fee terms.\n3. Generate the draft and review every clause it pulled in — don't assume the library version is current.\n4. Route the draft to the assigned partner for review and their own edits before it goes to SharePoint as a working draft.",
    claims: [{ key: "procedure_stepwise", text: "Four-step procedure: select engagement type, enter inputs, review generated clauses, route to partner for review.", grounded: true }],
  },
  S4: {
    body:
      "Before routing a draft to a client, the assigned partner confirms every fee figure and scope line matches what was actually agreed, and that the liability/indemnification language is the current firm-standard version, not an outdated one the client library hasn't caught up on. The partner's own signature on the letter is the sign-off — there is no separate approval step.",
    claims: [
      { key: "checklist_itemized", text: "Confirm every fee figure and scope line matches what was agreed, and that liability/indemnification language is the current firm-standard version.", grounded: true },
      { key: "signoff_requirement_stated", text: "The assigned partner's signature on the letter is the sign-off; no separate approval step exists.", grounded: true },
    ],
  },
  S5: {
    body:
      "Stop and draft by hand instead if the engagement involves anything the clause library doesn't have a current, approved clause for — don't stretch a similar clause to cover a different situation.",
    claims: [{ key: "stop_conditions_listed", text: "Stop condition: the clause library has no current, approved clause for the actual engagement terms.", grounded: true }],
  },
  S6: {
    body:
      "Report any incorrect or outdated clause you catch to Marcus Reyes within one business day so the library gets fixed before the next person hits the same issue.",
    claims: [{ key: "escalation_timeframe_stated", text: "Incorrect or outdated clauses are reported to Marcus Reyes within one business day.", grounded: true }],
  },
  T1: {
    body:
      "CanopyDocs runs as a firm-hosted internal script against the template library stored in the firm's own SharePoint site. A partner's inputs (client name, entity type, scope, fee terms) are read locally, matched against the clause library, and assembled into a draft document written back to a SharePoint drafts folder. No client data leaves the firm's own SharePoint/CanopyDocs environment at any point.",
    claims: [{ key: "dataflow_documented", text: "Partner inputs → CanopyDocs (firm-hosted) → clause library match → draft written to SharePoint; nothing leaves the firm's environment.", grounded: true }],
  },
  T2: {
    body:
      "**Data classes seen:** client name and entity type, engagement scope, fee terms. **Residency:** entirely within the firm's own SharePoint tenant — CanopyDocs runs as a firm-hosted script, not a third-party cloud service. **Retention:** drafts are retained in SharePoint per the firm's standard document retention policy.",
    claims: [
      { key: "data_classes_enumerated", text: "Data classes: client name/entity type, engagement scope, fee terms.", grounded: true },
      { key: "residency_stated", text: "Entirely within the firm's own SharePoint tenant; CanopyDocs is firm-hosted, not third-party cloud.", grounded: true },
      { key: "retention_stated", text: "Drafts are retained in SharePoint per the firm's standard document retention policy; not evidence-required at Tier 3.", grounded: true },
    ],
  },
  T3: {
    body:
      "**Vendor:** CanopyDocs, Inc. (licensed software, firm-hosted deployment). **Model:** rules-based clause assembly with a GPT-4o-mini language-polish pass, called via API for that one step only. **Subprocessors:** OpenAI, for the language-polish API call only — no client data is sent beyond the clause text being polished, which never includes fee figures or entity-identifying data by design. **Training posture:** CanopyDocs' license terms and OpenAI's API terms both exclude this traffic from model training. **DPA:** executed and in force with CanopyDocs; OpenAI's standard API DPA covers the polish-step subprocessing.",
    claims: [
      { key: "dpa_in_force", text: "A signed DPA with CanopyDocs, Inc. is in force; OpenAI's standard API DPA covers the polish-step subprocessing.", grounded: true },
      { key: "subprocessors_enumerated", text: "Sole subprocessor: OpenAI, for the language-polish API call only; not evidence-required at Tier 3.", grounded: true },
      { key: "training_posture_cited", text: "CanopyDocs' license terms and OpenAI's API terms both exclude this traffic from model training.", grounded: true },
    ],
  },
  T4: {
    body:
      "**Access list:** every partner has access via the firm's SSO; associates do not. **Secret storage:** the OpenAI API key used for the polish step is stored in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes. **Rotation cadence:** rotates every 180 days.",
    claims: [
      { key: "access_list_documented", text: "Every partner has SSO access; associates do not.", grounded: true },
      { key: "secret_storage_named", text: "OpenAI API key lives in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes; not evidence-required at Tier 3.", grounded: true },
      { key: "rotation_cadence_stated", text: "The OpenAI API key rotates every 180 days.", grounded: true },
    ],
  },
  T5: {
    body:
      "Every draft generation is logged in the CanopyDocs local log (partner, engagement type, timestamp), retained per the firm's standard SharePoint retention policy. **Correlation scheme:** each generation carries an ID formatted `ced-<partnerId>-<unixTimestamp>`, letting any draft be traced back to who generated it and when. **Review owner:** Marcus Reyes reviews the log annually alongside the review cycle.",
    claims: [
      { key: "logging_scope_documented", text: "Every draft generation is logged locally (partner, engagement type, timestamp) per the firm's SharePoint retention policy.", grounded: true },
      { key: "correlation_scheme_stated", text: "Generation IDs are formatted `ced-<partnerId>-<unixTimestamp>`.", grounded: true },
      { key: "review_owner_named", text: "Marcus Reyes reviews the log annually alongside the review cycle.", grounded: true },
    ],
  },
  T6: {
    body:
      "Controls mapped to this agent at Tier 3: partner-only access (T4), a signed DPA and license terms excluding training use (T3), firm-hosted deployment with no client data leaving the environment (T1, T2), and annual log review (T5). Minimal by design — this is the lowest-risk agent in the firm's fleet.",
    claims: [{ key: "controls_mapped", text: "Four controls mapped: partner-only access, DPA/no-training terms, firm-hosted deployment, annual log review.", grounded: true }],
  },
  T7: {
    body:
      "Not a required section at Tier 3, included for completeness. Ten sample engagement letters were generated during setup and reviewed by Dana Vance; all ten needed only the partner's normal review-and-edit pass, no structural issues found.",
    claims: [
      { key: "pretest_documented", text: "Ten sample letters generated during setup, reviewed by Dana Vance; all needed only a normal review-and-edit pass.", grounded: true },
      { key: "retest_cadence_stated", text: "Re-tested annually, aligned to the 365-day review cadence.", grounded: true },
    ],
  },
  T8: {
    body:
      "Not a required section at Tier 3, included for completeness. If the clause library needs to be pulled entirely, Marcus Reyes disables the CanopyDocs script and partners revert to the prior Word template, which every partner retains a copy of.",
    claims: [
      { key: "killswitch_runbook_stepwise", text: "Marcus Reyes disables the CanopyDocs script; partners revert to the prior Word template. Not evidence-required at Tier 3.", grounded: true },
      { key: "notification_clocks_stated", text: "No client-facing notification clock applies; nothing reaches a client without a full partner rewrite.", grounded: true },
    ],
  },
  T9: {
    body:
      "On decommissioning, the SharePoint drafts folder and clause library are retained per the firm's standard records policy — there's no third-party data to delete since everything lives in the firm's own tenant. The OpenAI API key is revoked immediately.",
    claims: [
      { key: "deletion_procedure_documented", text: "No third-party deletion is needed; everything lives in the firm's own SharePoint tenant. The OpenAI API key is revoked immediately on decommission.", grounded: true },
      { key: "retention_after_decom_stated", text: "The SharePoint drafts folder and clause library are retained per the firm's standard records policy.", grounded: true },
    ],
  },
};
