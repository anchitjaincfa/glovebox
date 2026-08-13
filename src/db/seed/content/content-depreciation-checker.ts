import type { ManualContent } from "./types";

/**
 * Tier 2, draft v1 — NOT certified. Four claims are intentionally ungrounded
 * with real gap_questions: O5.disclosure_language_exists, T3.subprocessors_enumerated,
 * T4.rotation_cadence_stated, T7.pretest_documented. Three of the four require
 * evidence at Tier 2, which is exactly why this version can't certify yet.
 */
export const DEPRECIATION_CHECKER_CONTENT: ManualContent = {
  O1: {
    body:
      "Depreciation Schedule Checker cross-checks each client's fixed-asset register against the depreciation schedule in the return-prep software, flags method, basis, and convention mismatches, and drafts a discrepancy memo for the preparer to review before the schedule is finalized. It is built by FixedAsset Sentinel on a Claude 3.5-class discrepancy detector. Go-live is recorded below — the firm is still in the intake and gap-review phase and this manual has not yet been certified.",
    claims: [
      { key: "vendor_named", text: "Vendor is FixedAsset Sentinel; model is a Claude 3.5-class discrepancy detector.", grounded: true },
      { key: "golive_dated", text: "Go-live date is recorded from intake and rendered automatically.", grounded: true },
    ],
  },
  O2: {
    body:
      "**May do:** compare the fixed-asset register against the UltraTax CS depreciation schedule for each client, flag method, basis, and convention mismatches, and draft a discrepancy memo.\n\n**Must never do:** change a depreciation schedule itself, or draft a memo that recommends a specific correction without flagging it as a suggestion requiring preparer judgment.\n\n**Autonomy level:** acts with approval — every flagged discrepancy sits in a queue until a preparer accepts, edits, or dismisses it.\n\n**Human-in-the-loop points:** the preparer assigned to the return reviews every flagged discrepancy before the schedule is finalized for filing.",
    claims: [
      { key: "approved_actions_listed", text: "Approved actions: compare register to schedule, flag method/basis/convention mismatches, draft a discrepancy memo.", grounded: true },
      { key: "red_lines_listed", text: "Red lines: never changes a schedule itself; never presents a suggested correction as anything but preparer-reviewable.", grounded: true },
      { key: "hitl_points_named", text: "The assigned preparer reviews every flagged discrepancy before the schedule is finalized.", grounded: true },
    ],
  },
  O3: {
    body:
      "Depreciation Schedule Checker scores **Tier 2** with a total of 11 points: data sensitivity — fixed-asset and cost-basis data, business financial data (2) — plus autonomy — acts with approval (3) — plus reversibility — a wrong flag costs a reclass or a schedule correction, effortful but not irreversible (2) — plus external exposure — stays internal to the prep workflow (0) — plus financial impact — directly touches client financial statements via depreciation (4). Tier 2 obligates a 180-day review cadence.",
    claims: [
      { key: "tier_justified", text: "Score 11 (business data 2 + acts-with-approval 3 + effortful reversibility 2 + internal exposure 0 + client-financials impact 4) = Tier 2, 180-day review cadence.", grounded: true },
    ],
  },
  O4: {
    body:
      "**Owner:** Priya Shah, Tax Senior. **Backup owner:** Elaine Cho, Quality Reviewer. **Escalation chain:** discrepancy-review questions go to Priya; platform issues go to Marcus Reyes. **Vendor contact:** FixedAsset Sentinel support desk — being finalized as part of onboarding. **Review cadence:** every 180 days once certified.",
    claims: [
      { key: "owner_named", text: "Owner: Priya Shah (Tax Senior). Backup: Elaine Cho (Quality Reviewer).", grounded: true },
      { key: "escalation_chain_named", text: "Discrepancy-review questions go to Priya Shah; platform issues go to Marcus Reyes.", grounded: true },
    ],
  },
  O5: {
    body:
      "No client-facing disclosure language has been drafted for this tool yet — it's an internal review aid, similar in spirit to Ledger Triage Bot's engagement-letter addendum, but nobody has actually written or approved the addendum text for depreciation-schedule review specifically. That is an open gap, tracked below. The consent position is easier: since the tool never sends anything to a client and every flag is preparer-reviewed, no separate client consent is anticipated once disclosure language exists.",
    claims: [
      {
        key: "disclosure_language_exists",
        text: "No engagement-letter disclosure language has been drafted for this tool yet.",
        grounded: false,
        gapQuestion: "Has engagement-letter or client-facing disclosure language been drafted disclosing that AI reviews depreciation schedules, and who needs to approve it before certification?",
      },
      { key: "consent_position_stated", text: "No separate client consent is anticipated since the tool never produces client-facing output without preparer review.", grounded: true },
    ],
  },
  O6: {
    body:
      "Depreciation Schedule Checker will be named in the firm's WISP under \"Third-Party Service Providers — Tax Filing Support Tools\" once certified, alongside 1099 Reconciler. Its use is consistent with AICPA due-care standards since every flag requires preparer judgment before it affects a filed return. Client fixed-asset and cost-basis data it touches carries the firm's standard confidentiality commitment.",
    claims: [
      { key: "wisp_linked", text: "Will be named in the firm WISP under Third-Party Service Providers — Tax Filing Support Tools.", grounded: true },
      { key: "confidentiality_position_stated", text: "Client fixed-asset/cost-basis data carries the firm's standard confidentiality commitment.", grounded: true },
    ],
  },
  O7: {
    body:
      "**Failure modes:** a stale UltraTax CS export causing false discrepancy flags against an already-corrected schedule; a client fixed-asset spreadsheet with inconsistent column headers the parser misreads; and a systematic misread of a less-common depreciation method (e.g., units-of-production) that the pretest set didn't cover well.\n\n**Kill-switch owner:** Marcus Reyes — disabling the FixedAsset Sentinel API integration stops new discrepancy flags without touching anything already reviewed.\n\n**Manual fallback:** preparers already reconcile fixed-asset registers to depreciation schedules by hand during workpaper review; this tool is additive, not a replacement for that step.",
    claims: [
      { key: "failure_modes_listed", text: "Stale UltraTax exports, inconsistent spreadsheet headers, and under-tested less-common depreciation methods are the named failure modes.", grounded: true },
      { key: "kill_switch_owner_named", text: "Marcus Reyes holds the kill switch (disable the FixedAsset Sentinel API integration).", grounded: true },
      { key: "manual_fallback_documented", text: "Fallback is the preparer's existing manual reconciliation during workpaper review; not evidence-required at Tier 2.", grounded: true },
    ],
  },
  S1: {
    body:
      "Once certified, use Depreciation Schedule Checker during return preparation to cross-check a client's fixed-asset register against their UltraTax CS depreciation schedule before finalizing.",
    claims: [{ key: "approved_tasks_listed", text: "Approved task (pending certification): cross-check fixed-asset register against the UltraTax CS schedule during return prep.", grounded: true }],
  },
  S2: {
    body:
      "**Never use it for:** anything outside fixed-asset/depreciation review — it isn't scoped to touch any other part of the return. **Opt-out handling:** no clients have been identified for opt-out yet; this will be revisited once the tool is certified and disclosure language exists.",
    claims: [
      { key: "prohibited_inputs_listed", text: "Prohibited: anything outside fixed-asset/depreciation review.", grounded: true },
      { key: "optout_handling_stated", text: "No client opt-outs identified yet; to be revisited once disclosure language exists and the tool is certified.", grounded: true },
    ],
  },
  S3: {
    body:
      "1. Export the client's current depreciation schedule from UltraTax CS.\n2. Upload the client's fixed-asset register (or connect the FixedAsset Sentinel API where already wired up).\n3. Review each flagged mismatch — method, basis, or convention — against the underlying asset documentation.\n4. Accept, correct, or dismiss each flag with a one-line reason before moving the return forward.",
    claims: [{ key: "procedure_stepwise", text: "Four-step procedure: export schedule, upload/connect register, review flags against documentation, accept/correct/dismiss with reason.", grounded: true }],
  },
  S4: {
    body:
      "Before accepting a flag, check: the asset's acquisition date and cost basis on the register match the client's actual purchase documentation; the depreciation method flagged as a mismatch is genuinely wrong and not just a client-specific election the tool doesn't know about; and the flag doesn't duplicate one already resolved in a prior year. Preparer initials in UltraTax CS workpaper notes are the sign-off.",
    claims: [
      { key: "checklist_itemized", text: "Three-item checklist: verify acquisition date/basis, confirm the method mismatch isn't a known client election, check for duplicate prior-year flags.", grounded: true },
      { key: "signoff_requirement_stated", text: "Preparer initials in UltraTax CS workpaper notes are the sign-off.", grounded: true },
    ],
  },
  S5: {
    body:
      "Stop and escalate to Priya Shah if a flag would change a client's current-year depreciation deduction by more than $25,000, or if the same asset class is flagged incorrectly across multiple clients in the same week — that usually means the parser is misreading something systemic, not a one-off data issue.",
    claims: [{ key: "stop_conditions_listed", text: "Stop conditions: a flag changing current-year depreciation by >$25,000, or the same asset class misflagged across multiple clients in one week.", grounded: true }],
  },
  S6: {
    body:
      "Report a confirmed misflag that already reached a filed return to Priya Shah within 4 hours of discovery. Report a suspected systemic parsing issue to Marcus Reyes the same day.",
    claims: [{ key: "escalation_timeframe_stated", text: "Filed-return misflags: report to Priya within 4 hours. Suspected systemic parsing issues: report to Marcus same day.", grounded: true }],
  },
  T1: {
    body:
      "The UltraTax CS depreciation schedule is exported (CSV) and, where a client's fixed-asset spreadsheet is available, both are uploaded to the FixedAsset Sentinel API for comparison. FixedAsset Sentinel runs the comparison and returns flagged mismatches to a review dashboard in the preparer's browser; nothing is written back to UltraTax CS automatically. No data is retained by FixedAsset Sentinel beyond the retention period stated in T2.",
    claims: [{ key: "dataflow_documented", text: "UltraTax CS export + fixed-asset register → FixedAsset Sentinel API comparison → flags returned to a review dashboard; nothing written back automatically.", grounded: true }],
  },
  T2: {
    body:
      "**Data classes seen:** fixed-asset register entries, depreciation schedules, cost basis and acquisition dates. No SSNs, TINs, or payroll data are involved. **Residency:** FixedAsset Sentinel hosts in AWS us-east-1. **Retention:** FixedAsset Sentinel retains uploaded schedules for 90 days for comparison-quality purposes, then purges; not evidence-required at Tier 2.",
    claims: [
      { key: "data_classes_enumerated", text: "Data classes: fixed-asset register entries, depreciation schedules, cost basis and acquisition dates.", grounded: true },
      { key: "residency_stated", text: "Hosted in AWS us-east-1.", grounded: true },
      { key: "retention_stated", text: "FixedAsset Sentinel retains uploaded schedules 90 days, then purges.", grounded: true },
    ],
  },
  T3: {
    body:
      "**Vendor:** FixedAsset Sentinel. **Model:** Claude 3.5-class discrepancy detector. **Hosting:** AWS us-east-1. **Subprocessors:** not yet fully documented — Marcus Reyes has confirmed AWS hosting but the vendor's own subprocessor list (any model-API pass-through provider) hasn't been requested and reviewed yet. **Training posture:** FixedAsset Sentinel's standard terms state client data isn't used for training, but the firm hasn't yet obtained written confirmation specific to this account, which is required before certification. **DPA:** executed and in force.",
    claims: [
      { key: "dpa_in_force", text: "A signed DPA with FixedAsset Sentinel is in force.", grounded: true },
      {
        key: "subprocessors_enumerated",
        text: "The vendor's subprocessor list has not been requested or reviewed yet.",
        grounded: false,
        gapQuestion: "Which downstream subprocessors does FixedAsset Sentinel use for model inference, and has the firm obtained and reviewed the current subprocessor list?",
      },
      { key: "training_posture_cited", text: "Standard vendor terms state no training use, but account-specific written confirmation is still outstanding.", grounded: true },
    ],
  },
  T4: {
    body:
      "**Access list:** Priya Shah and Elaine Cho have FixedAsset Sentinel accounts via SSO. **Secret storage:** the API key is stored in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes. **Rotation cadence:** not yet set — the firm hasn't decided whether this follows the standard quarterly cadence used elsewhere or needs its own schedule, since the vendor relationship is still new.",
    claims: [
      { key: "access_list_documented", text: "Priya Shah and Elaine Cho have FixedAsset Sentinel SSO accounts.", grounded: true },
      { key: "secret_storage_named", text: "API key lives in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes.", grounded: true },
      {
        key: "rotation_cadence_stated",
        text: "No rotation cadence has been set for this vendor's API key yet.",
        grounded: false,
        gapQuestion: "What is the credential rotation cadence for the FixedAsset Sentinel API key — does it follow the firm's standard quarterly cycle or does it need its own schedule?",
      },
    ],
  },
  T5: {
    body:
      "Every comparison run and every flag accept/edit/dismiss action is logged in FixedAsset Sentinel's audit log. **Correlation scheme:** each run carries a request ID formatted `fas-<clientId>-<taxYear>-<unixTimestamp>`, tying a flag back to the specific comparison run that produced it. **Review owner:** Elaine Cho will review the log as part of quality review once the tool is certified.",
    claims: [
      { key: "logging_scope_documented", text: "Every comparison run and flag action is logged in FixedAsset Sentinel's audit log.", grounded: true },
      { key: "correlation_scheme_stated", text: "Request IDs are formatted `fas-<clientId>-<taxYear>-<unixTimestamp>`.", grounded: true },
      { key: "review_owner_named", text: "Elaine Cho will review the log as part of quality review once certified.", grounded: true },
    ],
  },
  T6: {
    body:
      "Controls mapped so far: SSO-restricted access (T4), a signed DPA (T3), and per-run audit logging with a correlation scheme (T5). Credential rotation cadence and vendor subprocessor confirmation remain open — see the gap list on this version. Certification is blocked until those close.",
    claims: [{ key: "controls_mapped", text: "Access control, DPA, and audit logging are mapped; credential rotation cadence and subprocessor confirmation remain open gaps blocking certification.", grounded: true }],
  },
  T7: {
    body:
      "No formal pre-deployment test has been run yet. Priya Shah has spot-checked the tool against a handful of client files informally, but there is no documented sample size, pass/fail rate, or written test record — that write-up is required before this version can certify.",
    claims: [
      {
        key: "pretest_documented",
        text: "No formal pre-deployment test record exists yet — only informal spot-checks.",
        grounded: false,
        gapQuestion: "What pre-deployment test set (sample size, method vs. basis vs. convention mismatch counts, pass/fail results) will be used to validate FixedAsset Sentinel's flags before go-live, and who will document it?",
      },
      { key: "retest_cadence_stated", text: "Proposed re-test cadence is quarterly, aligned to the 180-day review cycle; to be finalized alongside the initial pretest.", grounded: true },
    ],
  },
  T8: {
    body:
      "**Detection:** a preparer notices a wrong or missing flag, or a pattern across multiple clients. **Containment:** Marcus Reyes disables the FixedAsset Sentinel API integration, which stops new comparisons without affecting anything already reviewed. **Notification:** any misflag that reached a filed return is reported to Priya Shah within 4 hours per S6; this section carries the same clock as staff-facing S6 by design.",
    claims: [
      { key: "killswitch_runbook_stepwise", text: "Kill switch: Marcus disables the FixedAsset Sentinel API integration, effective immediately for new comparisons.", grounded: true },
      { key: "notification_clocks_stated", text: "Filed-return misflags are notified within 4 hours, matching the S6 staff-facing clock.", grounded: true },
    ],
  },
  T9: {
    body:
      "On contract termination, FixedAsset Sentinel purges uploaded schedules per its 90-day retention window or sooner on written request. Credentials are revoked as the first offboarding step. The firm's own workpapers retain the underlying fixed-asset documentation independent of this tool.",
    claims: [
      { key: "deletion_procedure_documented", text: "FixedAsset Sentinel purges data at the close of its 90-day window or sooner on written request.", grounded: true },
      { key: "retention_after_decom_stated", text: "The firm's own workpapers retain the underlying fixed-asset documentation independent of this tool.", grounded: true },
    ],
  },
};
