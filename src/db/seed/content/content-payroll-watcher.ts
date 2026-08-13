import type { ManualContent } from "./types";

/** Tier 1, certified v2 — fully bound, but its 90-day review is overdue (see agents.ts). */
export const PAYROLL_WATCHER_CONTENT: ManualContent = {
  O1: {
    body:
      "Payroll Anomaly Watcher watches each client's payroll run before submission for anomalies — sudden pay-rate changes, duplicate direct-deposit accounts, terminated employees still on the run, missed garnishments. It is built by PayGuard Analytics on a gradient-boosted anomaly model with GPT-4o-mini narrative summaries, live since the go-live date recorded below. It blocks nothing itself; it flags a run for a human hold before it is remitted.",
    claims: [
      { key: "vendor_named", text: "Vendor is PayGuard Analytics; a gradient-boosted anomaly model with GPT-4o-mini narrative summaries.", grounded: true },
      { key: "golive_dated", text: "Go-live date is recorded from intake and rendered automatically.", grounded: true },
    ],
  },
  O2: {
    body:
      "**May do:** score every payroll run before submission for anomalies — pay-rate jumps outside a set threshold, duplicate direct-deposit account numbers across employees, terminated employees still appearing on the run, and garnishment amounts that don't match the court order on file — and produce a plain-English summary of what it flagged and why.\n\n**Must never do:** submit, approve, or hold a payroll run itself. It has no write access to Gusto or ADP — it reads the run, scores it, and reports.\n\n**Autonomy level:** acts with approval — every flagged run requires a human hold decision before it's released for submission.\n\n**Human-in-the-loop points:** the payroll specialist reviews every flagged run before release; Marcus Reyes reviews any run flagged high-severity before it's released regardless of the specialist's initial call.",
    claims: [
      { key: "approved_actions_listed", text: "Approved actions: score every run for anomalies (pay-rate jumps, duplicate direct-deposit accounts, terminated employees on the run, garnishment mismatches) and produce a plain-English summary.", grounded: true },
      { key: "red_lines_listed", text: "Red lines: never submits, approves, or holds a run itself; no write access to Gusto or ADP.", grounded: true },
      { key: "hitl_points_named", text: "Payroll specialist reviews every flagged run; Marcus Reyes reviews any high-severity flag before release.", grounded: true },
    ],
  },
  O3: {
    body:
      "Payroll Anomaly Watcher scores **Tier 1** with a total of 20 points: data sensitivity — SSNs and payroll data (6) — plus autonomy — acts with approval, not autonomously (3) — plus reversibility — a bad payroll run once remitted is hard to reverse without an amended filing or a clawback (5) — plus external exposure — analysis stays internal to the firm's review process (0) — plus financial impact — feeds directly into filed/remitted payroll tax obligations (6). Tier 1 obligates a 90-day review cadence.",
    claims: [
      { key: "tier_justified", text: "Score 20 (SSN/payroll 6 + acts-with-approval 3 + irreversible 5 + internal exposure 0 + filed/remitted impact 6) = Tier 1, 90-day review cadence.", grounded: true },
    ],
  },
  O4: {
    body:
      "**Owner:** Marcus Reyes, IT Director/vCIO — payroll-system integration risk sits with IT given the direct system access involved. **Backup owner:** Dana Vance, Managing Partner. **Escalation chain:** the payroll specialist escalates any flagged run to Marcus for high-severity review; anything with client financial impact escalates to Dana same day. **Vendor contact:** PayGuard Analytics support desk. **Review cadence:** every 90 days — this version's review is currently overdue; see O8.",
    claims: [
      { key: "owner_named", text: "Owner: Marcus Reyes (IT Director/vCIO). Backup: Dana Vance (Managing Partner).", grounded: true },
      { key: "escalation_chain_named", text: "Escalation: payroll specialist → Marcus Reyes (high-severity) → Dana Vance (client financial impact).", grounded: true },
    ],
  },
  O5: {
    body:
      "The firm's payroll engagement letter carries a paragraph disclosing automated anomaly screening on every payroll run before submission, presented as a standard control the firm applies rather than an elective service — clients don't see individual flags, only the outcome of the review (a normal submission, or a hold with an explanation if something was caught). No per-client opt-out is offered since this is a filing-accuracy safeguard, not a client-facing feature.",
    claims: [
      { key: "disclosure_language_exists", text: "Payroll engagement letter discloses automated anomaly screening on every payroll run before submission.", grounded: true },
      { key: "consent_position_stated", text: "No client opt-out; automated anomaly screening is a standard filing-accuracy control on every payroll run.", grounded: true },
    ],
  },
  O6: {
    body:
      "Payroll Anomaly Watcher is named in the firm's WISP under \"Third-Party Service Providers — Payroll Processing Support,\" at the same high-scrutiny tier as 1099 Reconciler given its access to SSNs and direct-deposit data. It is subject to the full GLBA Safeguards program and its every flag is reviewed by a human before any payroll action is taken, consistent with AICPA due-care standards. Employee SSN and direct-deposit data it touches carries the firm's highest confidentiality classification.",
    claims: [
      { key: "wisp_linked", text: "Named in the firm WISP under Third-Party Service Providers — Payroll Processing Support (high-scrutiny tier).", grounded: true },
      { key: "confidentiality_position_stated", text: "Employee SSN/direct-deposit data carries the firm's highest confidentiality classification.", grounded: true },
    ],
  },
  O7: {
    body:
      "**Failure modes:** a legitimate large one-time bonus run mis-scored as an anomalous pay-rate jump; a client's own internal payroll system change (new employee ID scheme) briefly causing false duplicate-account flags; and a PayGuard platform outage on a payroll processing day, the highest-blast-radius scenario given remittance deadlines.\n\n**Kill-switch owner:** Marcus Reyes — disabling the PayGuard read connection to Gusto/ADP stops new scoring without touching anything already reviewed and released.\n\n**Manual fallback:** the payroll specialist's existing pre-PayGuard manual spot-check procedure (verify pay-rate changes against approved change forms, verify direct-deposit accounts against the employee master) remains documented and is re-verified alongside every 90-day review specifically so it's ready if PayGuard is unavailable.",
    claims: [
      { key: "failure_modes_listed", text: "Bonus-run mis-scoring, client-side ID-scheme changes causing false duplicate flags, and PayGuard outages on processing day are the named failure modes.", grounded: true },
      { key: "kill_switch_owner_named", text: "Marcus Reyes holds the kill switch (disable the PayGuard read connection to Gusto/ADP).", grounded: true },
      { key: "manual_fallback_documented", text: "Fallback is the payroll specialist's documented manual spot-check procedure, re-verified alongside every 90-day review.", grounded: true },
    ],
  },
  S1: {
    body:
      "Use Payroll Anomaly Watcher's output every time you process a client payroll run in Gusto or ADP — the flag summary appears before you submit, not after.",
    claims: [{ key: "approved_tasks_listed", text: "Approved task: review the PayGuard flag summary before submitting any client payroll run.", grounded: true }],
  },
  S2: {
    body:
      "**Never use it for:** anything outside payroll-run review — it isn't scoped to touch tax filings, bonus approvals, or HR decisions, only to flag a run for your review. **Opt-out handling:** there is no client opt-out; the screening runs on every payroll client's every run as a standard control.",
    claims: [
      { key: "prohibited_inputs_listed", text: "Prohibited: anything outside payroll-run review — no tax filings, bonus approvals, or HR decisions.", grounded: true },
      { key: "optout_handling_stated", text: "No client opt-out; screening applies to every payroll client's every run.", grounded: true },
    ],
  },
  S3: {
    body:
      "1. Process the payroll run in Gusto or ADP as usual.\n2. Before clicking submit, open the PayGuard flag summary for that run.\n3. If clean, submit as normal.\n4. If flagged, read the plain-English summary and check each flag against the underlying documentation (approved change form, employee master, garnishment order).\n5. Clear each flag with a one-line note, or place the run on hold and escalate per S6.",
    claims: [{ key: "procedure_stepwise", text: "Five-step procedure: process run, open flag summary, submit if clean, verify flags against documentation, clear or hold with escalation.", grounded: true }],
  },
  S4: {
    body:
      "Before clearing any flag, check: a pay-rate change flag against a signed approved-change form; a duplicate direct-deposit flag against the current employee master to confirm it isn't a shared household account already on file; a terminated-employee flag against the actual termination date in Gusto/ADP; and a garnishment flag against the court order amount. Your clearance note in PayGuard is the sign-off — it's timestamped and tied to your user account.",
    claims: [
      { key: "checklist_itemized", text: "Four-item checklist: verify pay-rate change against approved form, duplicate account against employee master, termination flag against actual date, garnishment against court order.", grounded: true },
      { key: "signoff_requirement_stated", text: "A timestamped clearance note in PayGuard, tied to the reviewer's account, is the sign-off.", grounded: true },
    ],
  },
  S5: {
    body:
      "Stop and place the run on hold — do not submit — if a flag involves a pay-rate change you can't verify against an approved form, any duplicate direct-deposit account you can't explain, or any flag PayGuard marks high-severity. High-severity flags require Marcus Reyes' review before release, no exceptions.",
    claims: [{ key: "stop_conditions_listed", text: "Stop conditions: unverifiable pay-rate changes, unexplained duplicate direct-deposit accounts, or any high-severity flag.", grounded: true }],
  },
  S6: {
    body:
      "Escalate any held run to Marcus Reyes within 2 hours — payroll has a hard remittance deadline and a held run needs a same-day resolution. If a bad run was already submitted before being caught, escalate to Dana Vance within 1 hour given the direct financial and compliance exposure.",
    claims: [{ key: "escalation_timeframe_stated", text: "Held runs escalate to Marcus within 2 hours; already-submitted bad runs escalate to Dana within 1 hour.", grounded: true }],
  },
  T1: {
    body:
      "PayGuard connects to Gusto (all clients) and ADP (subset of clients) via read-only API scopes. Before a run is submitted, PayGuard pulls the pending run, scores it against its anomaly model, and returns a flag summary via API to a dashboard the payroll specialist sees inside their normal Gusto/ADP workflow. PayGuard has no write access to either system at any point — it cannot submit, hold, or modify a run.",
    claims: [{ key: "dataflow_documented", text: "Gusto/ADP (read-only) → PayGuard scoring → flag summary returned to dashboard inside the specialist's normal workflow; no write access anywhere.", grounded: true }],
  },
  T2: {
    body:
      "**Data classes seen:** payroll run data, employee SSNs, direct-deposit account numbers, pay-rate history. **Residency:** PayGuard hosts in AWS us-east-1 under SOC 2 Type II controls. **Retention:** PayGuard retains scored run data for 7 years, matching the firm's payroll recordkeeping obligation.",
    claims: [
      { key: "data_classes_enumerated", text: "Data classes: payroll run data, employee SSNs, direct-deposit account numbers, pay-rate history.", grounded: true },
      { key: "residency_stated", text: "Hosted in AWS us-east-1 under SOC 2 Type II controls.", grounded: true },
      { key: "retention_stated", text: "PayGuard retains scored run data 7 years, matching the firm's payroll recordkeeping obligation.", grounded: true },
    ],
  },
  T3: {
    body:
      "**Vendor:** PayGuard Analytics. **Model:** gradient-boosted anomaly model with a GPT-4o-mini pass for narrative summaries only. **Hosting:** AWS us-east-1. **Subprocessors:** Amazon Web Services (hosting) and OpenAI (narrative-summary API calls, pass-through only — the anomaly model itself is proprietary and does not call an external model API). **Training posture:** PayGuard's DPA excludes client payroll data from training any model, including the narrative-summary pass. **DPA:** executed and in force, renews annually.",
    claims: [
      { key: "dpa_in_force", text: "A signed DPA with PayGuard Analytics is in force and renews annually.", grounded: true },
      { key: "subprocessors_enumerated", text: "Subprocessors: Amazon Web Services (hosting) and OpenAI (narrative-summary API, pass-through only).", grounded: true },
      { key: "training_posture_cited", text: "PayGuard's DPA excludes client payroll data from training any model, including the narrative-summary pass.", grounded: true },
    ],
  },
  T4: {
    body:
      "**Access list:** Marcus Reyes and the two payroll specialists hold PayGuard accounts via SSO; no one else at the firm has access, reflecting SSN/direct-deposit sensitivity. **Secret storage:** the Gusto and ADP read-only API tokens used by PayGuard are stored in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes. **Rotation cadence:** rotates every 90 days, aligned to the review cadence.",
    claims: [
      { key: "access_list_documented", text: "Marcus Reyes and the two payroll specialists hold PayGuard SSO accounts; no one else has access.", grounded: true },
      { key: "secret_storage_named", text: "Gusto/ADP read-only API tokens live in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes.", grounded: true },
      { key: "rotation_cadence_stated", text: "API tokens rotate every 90 days, aligned to the review cadence.", grounded: true },
    ],
  },
  T5: {
    body:
      "Every scoring run and every flag clear/hold action is logged in PayGuard's audit log, retained for the full 7-year window. **Correlation scheme:** each event carries a request ID formatted `pg-<clientId>-<payPeriodId>-<unixTimestamp>`, letting any flag be traced from the scoring run through the specialist's clearance note. **Review owner:** Marcus Reyes reviews the audit log monthly, with particular attention to cleared high-severity flags.",
    claims: [
      { key: "logging_scope_documented", text: "Every scoring run and clear/hold action is logged in PayGuard's audit log for the full 7-year window.", grounded: true },
      { key: "correlation_scheme_stated", text: "Request IDs are formatted `pg-<clientId>-<payPeriodId>-<unixTimestamp>`.", grounded: true },
      { key: "review_owner_named", text: "Marcus Reyes reviews the audit log monthly, with particular attention to cleared high-severity flags.", grounded: true },
    ],
  },
  T6: {
    body:
      "Controls mapped to this agent at Tier 1: restricted access to three named staff (T4), a signed DPA with a confirmed no-training posture (T3), 90-day credential rotation (T4), WISP linkage at the high-scrutiny tier (O6), mandatory specialist review with Marcus Reyes review of all high-severity flags (S4, O2), full 7-year audit logging (T5), and a documented, re-verified manual fallback (O7).",
    claims: [{ key: "controls_mapped", text: "Seven controls mapped: restricted access, DPA/no-training, credential rotation, WISP linkage, dual-review of high-severity flags, full audit logging, verified manual fallback.", grounded: true }],
  },
  T7: {
    body:
      "Before go-live, PayGuard was tested against 18 months of the firm's historical payroll runs across all payroll clients — 1,046 runs total, including 7 runs with a known, documented anomaly (5 pay-rate errors, 2 duplicate-account issues from a prior incident). PayGuard correctly flagged all 7 (100% recall on the labeled set) with a false-positive rate of 3.4% on the remaining clean runs. **Re-test cadence:** quarterly, aligned to the 90-day review, using the prior quarter's runs as the comparison set.",
    claims: [
      { key: "pretest_documented", text: "Pre-deployment test: 1,046 historical runs including 7 known anomalies, 100% recall, 3.4% false-positive rate.", grounded: true },
      { key: "retest_cadence_stated", text: "Re-tested quarterly, aligned to the 90-day review, against the prior quarter's runs.", grounded: true },
    ],
  },
  T8: {
    body:
      "**Detection:** a specialist notices a bad flag call, a client reports a payroll discrepancy, or PayGuard reports a platform incident. **Containment:** Marcus Reyes disables the PayGuard read connection to Gusto/ADP, which stops new scoring without affecting anything already reviewed or released; if a bad run was already submitted, Dana Vance and the client's payroll contact are looped in immediately to assess correction options (off-cycle correction run, amended filing). **Notification:** for any incident involving an already-submitted bad run, the client is notified within 4 hours, and any required tax-authority correction is filed within the applicable agency's stated correction window.",
    claims: [
      { key: "killswitch_runbook_stepwise", text: "Kill switch: Marcus disables the PayGuard read connection to Gusto/ADP; Dana and the client's payroll contact assess correction options for any already-submitted bad run.", grounded: true },
      { key: "notification_clocks_stated", text: "Client notified within 4 hours of a confirmed submitted-run incident; agency correction filed within the applicable correction window.", grounded: true },
    ],
  },
  T9: {
    body:
      "On contract termination, PayGuard purges payroll data at the close of the firm's 7-year retention window, or immediately on written request, with a deletion certificate issued either way. Credentials (Gusto/ADP read-only tokens) are revoked as the first offboarding step. The firm retains its own payroll records in Gusto/ADP independent of PayGuard's own retention.",
    claims: [
      { key: "deletion_procedure_documented", text: "PayGuard purges data at the close of the 7-year window or on written request, with a deletion certificate issued.", grounded: true },
      { key: "retention_after_decom_stated", text: "The firm retains its own payroll records in Gusto/ADP independent of PayGuard's retention.", grounded: true },
    ],
  },
};
