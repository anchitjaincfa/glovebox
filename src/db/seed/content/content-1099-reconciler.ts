import type { ManualContent } from "./types";

/** Tier 1, fully bound, fully acknowledged — the "what good looks like" reference manual. */
export const RECONCILER_1099_CONTENT: ManualContent = {
  O1: {
    body:
      "1099 Reconciler matches vendor payment history against W-9 data and prior-year 1099/1098 filings, flags amount and TIN mismatches above IRS matching thresholds, and pre-fills correction worksheets for the tax team ahead of January filing deadlines. It is built by FormGuard Compliance Systems on a Claude 3.5-class reconciliation and anomaly-matching engine and has been live since the go-live date recorded below.",
    claims: [
      { key: "vendor_named", text: "Vendor is FormGuard Compliance Systems; model is a Claude 3.5-class reconciliation and anomaly-matching engine.", grounded: true },
      { key: "golive_dated", text: "Go-live date is recorded from intake and rendered automatically.", grounded: true },
    ],
  },
  O2: {
    body:
      "**May do:** automatically match vendor payments to W-9/TIN records, flag mismatches above the IRS's $600 aggregate-payment and TIN-mismatch thresholds, and pre-fill a correction worksheet for the tax team's review.\n\n**Must never do:** file or amend a 1099/1098 itself, contact a vendor directly for a corrected W-9, or override a preparer's manual TIN correction once entered.\n\n**Autonomy level:** acts autonomously within its own matching workspace — it runs the match and produces worksheets without a human triggering each run — but nothing it produces enters a filing batch without review.\n\n**Human-in-the-loop points:** the tax team reviews every flagged correction worksheet before it's added to the filing batch, and a partner signs off before anything is submitted to the IRS FIRE system.",
    claims: [
      { key: "approved_actions_listed", text: "Approved actions: auto-match vendor payments to W-9/TIN records, flag threshold mismatches, pre-fill correction worksheets.", grounded: true },
      { key: "red_lines_listed", text: "Red lines: never files/amends a 1099/1098, never contacts a vendor directly, never overrides a manual TIN correction.", grounded: true },
      { key: "hitl_points_named", text: "Tax team reviews every worksheet before batching; a partner signs off before IRS FIRE submission.", grounded: true },
    ],
  },
  O3: {
    body:
      "1099 Reconciler scores **Tier 1** with a total of 28 points: data sensitivity — TINs and SSNs (6) — plus autonomy — acts autonomously within its matching workspace (6) — plus reversibility — a bad match feeding into a filed correction is irreversible without an amended filing (5) — plus external exposure — output is sent externally to the IRS (5) — plus financial impact — feeds directly into filed/remitted 1099 corrections (6). Tier 1 obligates a 90-day review cadence and all twelve of the manual's evidence-bound claims.",
    claims: [
      { key: "tier_justified", text: "Score 28 (TIN/SSN 6 + autonomous 6 + irreversible 5 + external send 5 + filed/remitted 6) = Tier 1, 90-day review cadence.", grounded: true },
    ],
  },
  O4: {
    body:
      "**Owner:** Priya Shah, Tax Senior. **Backup owner:** Dana Vance, Managing Partner. **Escalation chain:** Priya handles day-to-day matching review; filing decisions escalate to Dana; platform issues escalate to Marcus Reyes. **Vendor contact:** FormGuard Compliance Systems support desk, contract account on file with Marcus. **Review cadence:** every 90 days, tracked automatically from certification.",
    claims: [
      { key: "owner_named", text: "Owner: Priya Shah (Tax Senior). Backup: Dana Vance (Managing Partner).", grounded: true },
      { key: "escalation_chain_named", text: "Escalation: Priya (matching review) → Dana (filing decisions) / Marcus (platform issues).", grounded: true },
    ],
  },
  O5: {
    body:
      "Every tax-prep engagement letter for clients with 1099/1098 vendor reporting carries a paragraph disclosing that the firm uses automated reconciliation software to validate vendor TINs and payment amounts before filing, with a named human reviewer of record on every batch. This is presented as a filing-accuracy control the firm applies to every applicable client, not an optional service — there is no client opt-out, because the alternative is a manual process the firm no longer runs in parallel.",
    claims: [
      { key: "disclosure_language_exists", text: "Engagement letter discloses automated TIN/amount reconciliation to every applicable tax-prep client.", grounded: true },
      { key: "consent_position_stated", text: "No client opt-out is offered; this is a mandatory filing-accuracy control, not an elective service.", grounded: true },
    ],
  },
  O6: {
    body:
      "1099 Reconciler is named in the firm's WISP under \"Third-Party Service Providers — Tax Filing Support Tools,\" the highest-scrutiny category in the plan given its direct path to an IRS filing. It is subject to the same GLBA Safeguards controls as every system touching client and vendor TINs, and its every output is reviewed by a human preparer and signed off by a partner before filing, consistent with AICPA due-care standards. Vendor TIN and payment data handled here carries the same confidentiality commitment as any other client financial record in the firm's engagement terms.",
    claims: [
      { key: "wisp_linked", text: "Named in the firm WISP under Third-Party Service Providers — Tax Filing Support Tools (highest scrutiny tier).", grounded: true },
      { key: "confidentiality_position_stated", text: "Vendor TIN/payment data carries the firm's standard confidentiality commitment; no exception for AI-assisted matching.", grounded: true },
    ],
  },
  O7: {
    body:
      "**Failure modes:** an IRS TIN-matching API outage can cause a spike in false-positive mismatches; a backlog of outstanding vendor W-9 requests near the filing deadline can cause legitimate flags to pile up faster than the tax team can clear them; a FormGuard platform outage during the last week of January is the highest-blast-radius scenario given the filing deadline.\n\n**Kill-switch owner:** Marcus Reyes — disabling the FormGuard nightly sync immediately stops new matches without affecting anything already reviewed and batched.\n\n**Manual fallback:** the firm's pre-FormGuard manual TIN-matching spreadsheet process remains documented and is re-verified every filing season specifically so it stays usable if FormGuard is unavailable during the deadline window.",
    claims: [
      { key: "failure_modes_listed", text: "IRS TIN-matching API outages, W-9 backlog near deadline, and FormGuard platform outages during filing week are the named failure modes.", grounded: true },
      { key: "kill_switch_owner_named", text: "Marcus Reyes holds the kill switch (disable the FormGuard nightly sync).", grounded: true },
      { key: "manual_fallback_documented", text: "Fallback is the firm's pre-FormGuard manual TIN-matching spreadsheet process, re-verified every filing season.", grounded: true },
    ],
  },
  S1: {
    body:
      "Use 1099 Reconciler during the November–February 1099/1098 season to work the matching queue and review flagged correction worksheets in FormGuard. It is approved for vendor 1099/1098 reconciliation only.",
    claims: [{ key: "approved_tasks_listed", text: "Approved task: work the FormGuard matching queue and review flagged 1099/1098 correction worksheets during filing season.", grounded: true }],
  },
  S2: {
    body:
      "**Never use it for:** W-2, K-1, or any filing type outside the vendor 1099/1098 workflow — FormGuard is scoped to vendor payment reconciliation and nothing else is validated by this tool.\n\n**Opt-out handling:** there is no client opt-out for this control; it runs on every applicable client's vendor payment file as a standard part of the filing-accuracy process.",
    claims: [
      { key: "prohibited_inputs_listed", text: "Prohibited: anything outside the vendor 1099/1098 workflow — no W-2s, K-1s, or other filing types.", grounded: true },
      { key: "optout_handling_stated", text: "No client opt-out; the control applies to every applicable client's vendor file as standard practice.", grounded: true },
    ],
  },
  S3: {
    body:
      "1. Open the FormGuard matching queue each morning during filing season.\n2. Review each flagged mismatch against the vendor's W-9 on file.\n3. If the W-9 is outdated or missing, request an updated one from the client before touching the correction worksheet.\n4. Approve or hand-edit the pre-filled correction worksheet once the underlying W-9 is confirmed current.\n5. Route the approved worksheet to the filing batch for partner sign-off — never submit it yourself.",
    claims: [{ key: "procedure_stepwise", text: "Five-step procedure: open queue, review flags against W-9, request updates if stale, approve/edit worksheet, route for partner sign-off.", grounded: true }],
  },
  S4: {
    body:
      "Before approving a correction worksheet, check: the vendor's W-9 on file is current (not more than 3 years old or superseded); the TIN on the worksheet matches the W-9 exactly, digit for digit; the corrected amount reconciles to QuickBooks Online payment history for the year; and the worksheet doesn't touch a vendor already flagged for a prior-year dispute without a note. A partner's signature on the filing batch is the required sign-off — no batch goes to IRS FIRE without it.",
    claims: [
      { key: "checklist_itemized", text: "Four-item checklist: current W-9, exact TIN match, amount reconciles to QBO, no unresolved prior-year dispute flag.", grounded: true },
      { key: "signoff_requirement_stated", text: "A partner's signature on the filing batch is required before any submission to IRS FIRE.", grounded: true },
    ],
  },
  S5: {
    body:
      "Stop and escalate to Dana Vance immediately if a TIN mismatch affects more than 5% of a single client's 1099 population — that's usually a sign of a systemic data problem, not individual bad W-9s — or if a proposed correction would change a client's previously filed reported amount by more than $10,000.",
    claims: [{ key: "stop_conditions_listed", text: "Stop conditions: mismatches affecting >5% of a client's 1099 population, or a correction changing filed amounts by >$10,000.", grounded: true }],
  },
  S6: {
    body:
      "Any TIN mismatch discovered after a batch has already been filed must be reported to Dana Vance within 4 hours of discovery — the IRS penalty-notice clock starts running the moment a filing is accepted, and every hour matters for a timely correction.",
    claims: [{ key: "escalation_timeframe_stated", text: "Post-filing TIN mismatches are reported to Dana Vance within 4 hours of discovery.", grounded: true }],
  },
  T1: {
    body:
      "QuickBooks Online vendor payment records are pushed nightly to FormGuard over an encrypted SFTP batch. FormGuard matches each payment record against its W-9/TIN database, flags mismatches, and returns results to the tax team's FormGuard dashboard. Approved correction worksheets are exported from FormGuard to the IRS FIRE environment (test, then production) via an encrypted upload — FormGuard never transmits directly to the IRS on the firm's behalf without an explicit export action.",
    claims: [{ key: "dataflow_documented", text: "QuickBooks Online → nightly encrypted SFTP → FormGuard match engine → dashboard flags → encrypted export to IRS FIRE on explicit action.", grounded: true }],
  },
  T2: {
    body:
      "**Data classes seen:** vendor TINs and SSNs, payment history, W-9 records, prior-year 1099/1098 filings. **Residency:** FormGuard hosts in AWS us-east-1 under SOC 2 Type II controls. **Retention:** FormGuard retains reconciliation data for 7 years, matching the firm's own IRS recordkeeping obligation for filing support records.",
    claims: [
      { key: "data_classes_enumerated", text: "Data classes: vendor TINs/SSNs, payment history, W-9 records, prior-year 1099/1098 filings.", grounded: true },
      { key: "residency_stated", text: "Hosted in AWS us-east-1 under SOC 2 Type II controls.", grounded: true },
      { key: "retention_stated", text: "FormGuard retains reconciliation data 7 years, matching the firm's IRS recordkeeping obligation.", grounded: true },
    ],
  },
  T3: {
    body:
      "**Vendor:** FormGuard Compliance Systems. **Model:** Claude 3.5-class reconciliation and anomaly-matching engine. **Hosting:** AWS us-east-1. **Subprocessors:** Amazon Web Services (hosting) and Anthropic (model API, pass-through inference only). **Training posture:** FormGuard's DPA states client TIN and payment data is never used to train or fine-tune any model, foundation or otherwise. **DPA:** executed and in force, renews annually with the firm's outside counsel reviewing changes.",
    claims: [
      { key: "dpa_in_force", text: "A signed DPA with FormGuard Compliance Systems is in force and renews annually.", grounded: true },
      { key: "subprocessors_enumerated", text: "Subprocessors: Amazon Web Services (hosting) and Anthropic (model API, pass-through only).", grounded: true },
      { key: "training_posture_cited", text: "FormGuard's DPA excludes client TIN/payment data from any model training or fine-tuning.", grounded: true },
    ],
  },
  T4: {
    body:
      "**Access list:** Priya Shah and Dana Vance hold FormGuard accounts via SSO; no one else at the firm has access, reflecting the sensitivity of TIN data. **Secret storage:** the FormGuard API credentials used for the QuickBooks SFTP integration are stored in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes. **Rotation cadence:** credentials rotate every 90 days, aligned to the review cadence.",
    claims: [
      { key: "access_list_documented", text: "Only Priya Shah and Dana Vance hold FormGuard SSO accounts, given the sensitivity of TIN data.", grounded: true },
      { key: "secret_storage_named", text: "SFTP integration credentials live in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes.", grounded: true },
      { key: "rotation_cadence_stated", text: "Credentials rotate every 90 days, aligned to the review cadence.", grounded: true },
    ],
  },
  T5: {
    body:
      "Every SFTP transfer, match run, flag, and worksheet approval is logged in FormGuard's audit log, retained for the full 7-year retention window. **Correlation scheme:** each event carries a request ID formatted `fg-<vendorId>-<taxYear>-<unixTimestamp>`, letting any single correction be traced from the nightly ingest through the matching engine to the partner who signed off on the batch. **Review owner:** Dana Vance reviews the FormGuard audit log at the close of each filing season.",
    claims: [
      { key: "logging_scope_documented", text: "Every transfer, match, flag, and approval is logged in FormGuard's audit log for the full 7-year retention window.", grounded: true },
      { key: "correlation_scheme_stated", text: "Request IDs are formatted `fg-<vendorId>-<taxYear>-<unixTimestamp>`.", grounded: true },
      { key: "review_owner_named", text: "Dana Vance reviews the audit log at the close of each filing season.", grounded: true },
    ],
  },
  T6: {
    body:
      "Controls mapped to this agent at Tier 1: restricted access to two named partners/seniors (T4), a signed DPA with a confirmed no-training posture (T3), 90-day credential rotation (T4), WISP linkage at the highest scrutiny tier (O6), mandatory tax-team review plus partner sign-off before any filing (S4), full 7-year audit logging (T5), and a documented manual fallback re-verified every season (O7). Every control is independently evidenced in the Evidence tab.",
    claims: [{ key: "controls_mapped", text: "Seven controls mapped: restricted access, DPA/no-training, credential rotation, WISP linkage, review+sign-off, full audit logging, verified manual fallback.", grounded: true }],
  },
  T7: {
    body:
      "Before go-live, FormGuard's match engine was tested against three prior filing years of the firm's own vendor payment and W-9 data — 2,140 vendor records total. It correctly flagged all 31 known historical TIN mismatches (100% recall on the labeled set) with a false-positive rate of 4.1%, reviewed and accepted as reasonable given the cost asymmetry of a missed real mismatch versus an extra five-minute manual check. **Re-test cadence:** annually, before each filing season opens, using the prior year's closed data as the comparison set.",
    claims: [
      { key: "pretest_documented", text: "Pre-deployment test: 2,140 vendor records across 3 prior filing years, 100% recall on 31 known mismatches, 4.1% false-positive rate.", grounded: true },
      { key: "retest_cadence_stated", text: "Re-tested annually before each filing season opens, against the prior year's closed data.", grounded: true },
    ],
  },
  T8: {
    body:
      "**Detection:** a partner or the tax team notices a filed correction was wrong, or FormGuard reports a platform incident. **Containment:** Marcus Reyes disables the nightly SFTP sync, which stops new matches without touching anything already filed; Dana Vance freezes the current filing batch pending review. **Notification:** for any incident involving an already-filed correction, Dana Vance notifies the client within 24 hours and, where an IRS notice deadline is implicated, files an amended correction within the IRS's stated correction window.",
    claims: [
      { key: "killswitch_runbook_stepwise", text: "Kill switch: Marcus disables the nightly SFTP sync; Dana freezes the current filing batch pending review.", grounded: true },
      { key: "notification_clocks_stated", text: "Client notified within 24 hours of a confirmed filed-correction incident; amended filing submitted within the IRS's stated correction window.", grounded: true },
    ],
  },
  T9: {
    body:
      "On contract termination, FormGuard purges TIN and payment data after the firm's 7-year retention window closes, or immediately on written request after that window, whichever the firm elects, with a deletion certificate issued either way. Credentials are revoked as the first offboarding step. The firm retains its own export of matched/flagged history in QuickBooks and internal archive independent of FormGuard's retention.",
    claims: [
      { key: "deletion_procedure_documented", text: "FormGuard purges data at the close of the 7-year retention window or on written request, with a deletion certificate issued.", grounded: true },
      { key: "retention_after_decom_stated", text: "The firm retains its own export of matched/flagged history independent of FormGuard's own retention.", grounded: true },
    ],
  },
};
