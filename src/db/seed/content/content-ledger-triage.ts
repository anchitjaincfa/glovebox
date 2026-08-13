import type { ManualContent } from "./types";

export const LEDGER_TRIAGE_CONTENT: ManualContent = {
  O1: {
    body:
      "Ledger Triage Bot reads incoming bank-feed and card-feed transactions across client QuickBooks Online files and proposes a GL account and class for each line. It is built by Cadence Ledger AI, Inc. on a GPT-4o-class transaction classifier (Cadence Categorize v4) and has been in production since " +
      "the firm's go-live date recorded below. It exists to cut the hours a bookkeeper spends on first-pass categorization on high-volume feed files, not to replace the bookkeeper's judgment.",
    claims: [
      { key: "vendor_named", text: "Vendor is Cadence Ledger AI, Inc.; model is Cadence Categorize v4, a GPT-4o-class transaction classifier.", grounded: true },
      { key: "golive_dated", text: "Go-live date is recorded from the intake and rendered on this section automatically.", grounded: true },
    ],
  },
  O2: {
    body:
      "**May do:** suggest a GL account, class, and location tag for feed transactions under $2,500 with a confidence score of 90% or higher, and queue everything else — low-confidence lines, transactions over $2,500, and anything touching a restricted account — for manual review.\n\n" +
      "**Must never do:** post a transaction itself. It writes suggestions to a QuickBooks Online \"for review\" queue only; nothing is booked until a bookkeeper accepts it. It must never touch payroll clearing accounts, fixed-asset accounts, or related-party/intercompany accounts, and it must never override a bookkeeper's prior manual reclassification of the same vendor.\n\n" +
      "**Autonomy level:** acts with approval — every suggestion requires a human accept, edit, or reject before it becomes a posted entry.\n\n" +
      "**Human-in-the-loop points:** the daily categorization queue review (every assigned bookkeeper, each morning) is the sole point at which suggestions become postings.",
    claims: [
      { key: "approved_actions_listed", text: "Approved actions: suggest GL account/class/location on feed lines under $2,500 at ≥90% confidence; queue everything else for review.", grounded: true },
      { key: "red_lines_listed", text: "Red lines: never auto-posts, never touches payroll/fixed-asset/related-party accounts, never overrides a bookkeeper's prior manual reclass.", grounded: true },
      { key: "hitl_points_named", text: "The daily categorization queue review by the assigned bookkeeper is the human-in-the-loop point before any posting.", grounded: true },
    ],
  },
  O3: {
    body:
      "Ledger Triage Bot scores **Tier 2** with a total of 9 points: data sensitivity — business financial data, no SSNs/TINs (2) — plus autonomy — acts with approval, not autonomously (3) — plus reversibility — a miscategorized line takes a reclass entry to fix, effortful but not irreversible (2) — plus external exposure — output stays inside the firm's books, nothing leaves internally (0) — plus financial impact — affects internal client books, nothing filed or remitted (2). Tier 2 obligates a 180-day review cadence and evidence-bound claims on data flow, DPA, subprocessors, training posture, secret storage, logging scope, and pre-deployment testing.",
    claims: [
      { key: "tier_justified", text: "Score 9 (business data 2 + acts-with-approval 3 + effortful reversibility 2 + internal exposure 0 + internal financial impact 2) = Tier 2, 180-day review cadence.", grounded: true },
    ],
  },
  O4: {
    body:
      "**Owner:** Priya Shah, Tax Senior — day-to-day accountability for categorization quality and the review queue.\n\n**Backup owner:** Tom Okafor, Staff Accountant — covers the queue and vendor relationship when Priya is unavailable.\n\n**Escalation chain:** bookkeeper flags a pattern to Priya within 24 hours; Priya escalates platform issues to Marcus Reyes (IT Director/vCIO) same day; anything with client-facing impact goes to Dana Vance (Managing Partner) same day.\n\n**Vendor contact:** Cadence Ledger AI support desk, contract account manager on file with Marcus.\n\n**Review cadence:** every 180 days, next review tracked automatically from the certification date.",
    claims: [
      { key: "owner_named", text: "Owner: Priya Shah (Tax Senior). Backup: Tom Okafor (Staff Accountant).", grounded: true },
      { key: "escalation_chain_named", text: "Escalation runs bookkeeper → Priya Shah → Marcus Reyes (platform) or Dana Vance (client-facing impact).", grounded: true },
    ],
  },
  O5: {
    body:
      "Because suggested categorizations never leave the firm's books and are never shown to clients directly, disclosure is folded into the firm's standard AI-use notice rather than called out per-client. The bookkeeping engagement letter template carries an addendum paragraph naming AI-assisted transaction categorization as one of the tools the firm uses, reviewed and accepted by every human before anything posts. No client has a contractual right to individually opt their file out of the categorization queue, but three clients have requested it informally and those files are flagged to route straight to manual categorization — see S2.",
    claims: [
      { key: "disclosure_language_exists", text: "Engagement-letter addendum discloses AI-assisted transaction categorization to every bookkeeping client.", grounded: true },
      { key: "consent_position_stated", text: "No per-client opt-in is required for an internal, human-reviewed categorization aid; informal client opt-outs are honored via a manual-queue flag.", grounded: true },
    ],
  },
  O6: {
    body:
      "Ledger Triage Bot is named as an in-scope information system in the firm's Written Information Security Plan (WISP) under IRS Pub 4557, section \"Third-Party Service Providers — Bookkeeping Tools.\" It is covered by the same GLBA Safeguards obligations as every other system touching client financial data, and its use is consistent with the AICPA's due-care standard: a human reviews and approves every suggestion before it becomes part of a client's books. Client financial data processed by the tool is treated as confidential under the firm's standard engagement terms regardless of which tool touches it.",
    claims: [
      { key: "wisp_linked", text: "Named in the firm WISP under Third-Party Service Providers — Bookkeeping Tools.", grounded: true },
      { key: "confidentiality_position_stated", text: "Client data processed by the tool remains confidential under the firm's standard engagement terms; no exception is made for AI-assisted steps.", grounded: true },
    ],
  },
  O7: {
    body:
      "**Most likely failure modes:** (1) categorization drift after a client restructures their chart of accounts and the model keeps suggesting the old mapping; (2) repeated misses on a vendor whose name format varies feed-to-feed; (3) a Plaid bank-feed outage that leaves the queue stale for a day. None of these post anything incorrect on their own — they degrade suggestion quality, which the human-in-the-loop review catches.\n\n**Kill-switch owner:** Marcus Reyes holds the switch — disabling the Cadence webhook in the QuickBooks Online app settings immediately stops new suggestions and reverts the workflow to fully manual categorization.\n\n**Manual fallback:** every bookkeeper already knows manual categorization; disabling the integration changes nothing about how a transaction gets booked, only who proposes the first guess.",
    claims: [
      { key: "failure_modes_listed", text: "Chart-of-accounts drift, vendor-name-format misses, and Plaid feed outages are the named failure modes.", grounded: true },
      { key: "kill_switch_owner_named", text: "Marcus Reyes holds the kill switch (disable the Cadence webhook in QBO app settings).", grounded: true },
      { key: "manual_fallback_documented", text: "Fallback is fully manual categorization by the bookkeeper, unchanged workflow, no evidence requirement at Tier 2.", grounded: true },
    ],
  },
  S1: {
    body:
      "Use Ledger Triage Bot every business morning to work the categorization queue in the QuickBooks Online add-in for any client file on the AI-categorization list (ask Priya if you're not sure a file is on it). It is approved for bank-feed and card-feed transaction lines only — routine categorization work, not journal entries, not reclasses, not month-end adjustments.",
    claims: [{ key: "approved_tasks_listed", text: "Approved task: work the daily bank/card-feed categorization queue for AI-categorization-list clients.", grounded: true }],
  },
  S2: {
    body:
      "**Never use it for:** payroll transactions, fixed-asset purchases or disposals, intercompany or related-party transfers, or any journal entry — the queue only ever shows bank/card-feed lines, but if you ever see something that looks like one of these in the queue, stop and flag it to Priya instead of accepting it.\n\n**Opted-out clients:** three client files are flagged \"manual categorization only\" in QuickBooks (client notes tab). Check the flag before working any unfamiliar file — those transactions must be categorized by hand, full stop.",
    claims: [
      { key: "prohibited_inputs_listed", text: "Prohibited inputs: payroll, fixed-asset, and related-party/intercompany transactions.", grounded: true },
      { key: "optout_handling_stated", text: "Opted-out client files are flagged in the QuickBooks client notes tab and must be categorized manually.", grounded: true },
    ],
  },
  S3: {
    body:
      "1. Open the categorization queue in the QuickBooks Online add-in each morning.\n2. For each suggested line, check the confidence score shown next to it.\n3. Accept suggestions at 90% confidence or higher after a quick sanity check against the vendor name.\n4. Manually categorize anything below 90% — do not accept a low-confidence suggestion just to clear the queue.\n5. If you notice the same vendor getting miscategorized more than twice in a week, flag the pattern to Priya rather than just fixing it each time.",
    claims: [{ key: "procedure_stepwise", text: "Five-step daily queue procedure: open queue, check confidence, accept ≥90%, manually handle <90%, flag repeat misses.", grounded: true }],
  },
  S4: {
    body:
      "Before accepting any suggestion, check: (1) the vendor name matches the actual payee, not a similarly-named vendor; (2) the GL code is still current — charts of accounts change; (3) the class/location tag is correct for multi-entity clients; (4) it isn't a duplicate of a transaction already booked this period. Initial the batch in the QuickBooks audit log once you've worked through the queue for the day — that initialing is your sign-off and it's what the firm points to if a categorization is ever questioned.",
    claims: [
      { key: "checklist_itemized", text: "Four-item pre-accept checklist: vendor match, current GL code, correct class/location, no duplicate.", grounded: true },
      { key: "signoff_requirement_stated", text: "Daily batch sign-off is the bookkeeper's initials in the QuickBooks audit log.", grounded: true },
    ],
  },
  S5: {
    body:
      "Stop and escalate immediately — do not accept or reject, just stop — if a suggestion touches an account flagged \"restricted\" in the chart of accounts (payroll clearing, fixed assets, related-party), or if the same vendor drops below 60% confidence three or more times in a row. Both are signs something changed that the model hasn't caught up with yet.",
    claims: [{ key: "stop_conditions_listed", text: "Stop conditions: a suggestion touches a restricted account, or a vendor repeatedly scores under 60% confidence.", grounded: true }],
  },
  S6: {
    body:
      "Report a miscategorization you catch after month-end close to Priya Shah within 24 hours of finding it. Report a systemic pattern — five or more affected lines — to Marcus Reyes the same day you find it, since that usually means something changed on the vendor or feed side that needs a fix upstream, not just a cleanup entry.",
    claims: [{ key: "escalation_timeframe_stated", text: "Post-close miscategorizations: report to Priya within 24 hours. Systemic patterns (5+ lines): report to Marcus same day.", grounded: true }],
  },
  T1: {
    body:
      "Plaid feeds transactions into QuickBooks Online's bank feed. Cadence Ledger AI reads new feed lines via the QuickBooks Online API on a **read-only** OAuth scope, scores each line, and returns a suggested GL code, class, and confidence via webhook. The webhook writes the suggestion into QuickBooks Online's native \"for review\" queue — Cadence never has write access to post a transaction; QuickBooks itself only moves a line from \"for review\" to \"posted\" on explicit user action. No data is stored outside QuickBooks and Cadence's own processing logs (retention in T2).",
    claims: [{ key: "dataflow_documented", text: "Plaid → QuickBooks bank feed → Cadence (read-only API) → suggestion via webhook → QuickBooks \"for review\" queue; Cadence has no posting/write access.", grounded: true }],
  },
  T2: {
    body:
      "**Data classes seen:** bank and card transaction lines, vendor/payee names, GL account codes, transaction memos. No SSNs, TINs, or payroll data pass through this integration.\n\n**Residency:** Cadence hosts processing in AWS us-east-1; no offshore processing occurs under the current DPA.\n\n**Retention:** Cadence retains transaction data for 13 months to support suggestion-quality improvement, with the firm's training-data opt-out honored (T3). QuickBooks itself retains full transaction history per the client's own file, independent of this integration.",
    claims: [
      { key: "data_classes_enumerated", text: "Data classes: bank/card transaction lines, vendor/payee names, GL codes, transaction memos.", grounded: true },
      { key: "residency_stated", text: "Processing is hosted in AWS us-east-1; no offshore processing under the current DPA.", grounded: true },
      { key: "retention_stated", text: "Cadence retains transaction data 13 months; not evidence-required at Tier 2.", grounded: true },
    ],
  },
  T3: {
    body:
      "**Vendor:** Cadence Ledger AI, Inc. **Model:** Cadence Categorize v4 (GPT-4o-class). **Hosting:** AWS us-east-1. **Subprocessors:** Amazon Web Services (hosting) and OpenAI (underlying model API, pass-through inference only — no fine-tuning on firm data). **Training posture:** Cadence's data processing addendum states client transaction data is excluded from foundation-model training; the firm's opt-out was confirmed in writing at contract signing. **DPA:** executed and in force; renews annually.",
    claims: [
      { key: "dpa_in_force", text: "A signed DPA with Cadence Ledger AI, Inc. is in force and renews annually.", grounded: true },
      { key: "subprocessors_enumerated", text: "Subprocessors: Amazon Web Services (hosting) and OpenAI (model API, pass-through only).", grounded: true },
      { key: "training_posture_cited", text: "Cadence's DPA excludes client data from foundation-model training; opt-out confirmed in writing.", grounded: true },
    ],
  },
  T4: {
    body:
      "**Access list:** five people can view the categorization queue and Cadence admin console — Priya Shah, Tom Okafor, and three other bookkeepers assigned to AI-categorization-list clients — all via the firm's SSO. No client-side or vendor-side individual accounts exist. **Secret storage:** the Cadence API key is stored in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes; it is never placed in a config file or code. **Rotation cadence:** the API key rotates quarterly, tracked on the vendor-integration rotation calendar.",
    claims: [
      { key: "access_list_documented", text: "Five SSO-authenticated staff (Priya, Tom, three bookkeepers) can access the queue and admin console.", grounded: true },
      { key: "secret_storage_named", text: "API key lives in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes.", grounded: true },
      { key: "rotation_cadence_stated", text: "The Cadence API key rotates quarterly.", grounded: true },
    ],
  },
  T5: {
    body:
      "Every suggestion event and every accept/edit/reject action is logged in both Cadence's own audit log and QuickBooks Online's native audit trail, retained 13 months by Cadence and per QuickBooks' standard retention thereafter. **Correlation scheme:** each event carries a request ID formatted `clt-<transactionId>-<unixTimestamp>`, letting a single suggestion be traced from Cadence's log through the QuickBooks audit trail to the bookkeeper who accepted or rejected it. **Review owner:** Marcus Reyes reviews the Cadence audit log weekly for anomalous acceptance-rate drops.",
    claims: [
      { key: "logging_scope_documented", text: "Every suggestion and every accept/edit/reject action is logged in Cadence's audit log and QuickBooks' native audit trail.", grounded: true },
      { key: "correlation_scheme_stated", text: "Request IDs are formatted `clt-<transactionId>-<unixTimestamp>` and correlate Cadence and QuickBooks logs.", grounded: true },
      { key: "review_owner_named", text: "Marcus Reyes reviews the audit log weekly.", grounded: true },
    ],
  },
  T6: {
    body:
      "Controls mapped to this agent at Tier 2: least-privilege SSO access (T4), a signed DPA and confirmed training-data opt-out (T3), quarterly credential rotation (T4), WISP linkage (O6), mandatory human review before posting (O2), and weekly log review (T5). Each is evidenced independently in the Evidence tab and re-verified at every 180-day review.",
    claims: [{ key: "controls_mapped", text: "Six controls mapped: least-privilege access, DPA/training opt-out, credential rotation, WISP linkage, human-in-the-loop posting, weekly log review.", grounded: true }],
  },
  T7: {
    body:
      "Before go-live, Ledger Triage Bot was run against a 90-day historical sample of 4,812 transaction lines across twelve pilot client files. Suggested categorizations matched the bookkeeper's actual (already-posted) categorization in 94.2% of lines; the remaining 5.8% were reviewed by hand to confirm the confidence-score threshold correctly routed them to manual review rather than mis-suggesting. **Re-test cadence:** quarterly, using the prior quarter's actual postings as the comparison set.",
    claims: [
      { key: "pretest_documented", text: "Pre-deployment test: 4,812-line historical sample across 12 pilot files, 94.2% suggestion-match rate.", grounded: true },
      { key: "retest_cadence_stated", text: "Re-tested quarterly against the prior quarter's actual postings.", grounded: true },
    ],
  },
  T8: {
    body:
      "**Detection:** an unusual drop in acceptance rate, a client complaint about a miscategorized line, or a Cadence platform status alert triggers an incident review. **Containment:** Marcus Reyes disables the Cadence webhook in the QuickBooks Online app settings — this takes effect within 15 minutes and immediately stops new suggestions without affecting anything already posted. Affected transactions already in the \"for review\" queue are reverted to manual categorization. **Notification:** Priya Shah and Dana Vance are notified within one hour of any incident with client-facing impact (i.e., a categorization error that reached a client-visible report).",
    claims: [
      { key: "killswitch_runbook_stepwise", text: "Kill switch: disable the Cadence webhook in QBO app settings (Marcus Reyes), effective within 15 minutes; not evidence-required at Tier 2.", grounded: true },
      { key: "notification_clocks_stated", text: "Client-facing incidents are notified to Priya Shah and Dana Vance within one hour of detection.", grounded: true },
    ],
  },
  T9: {
    body:
      "On contract termination, Cadence purges all client transaction data within 30 days per DPA §7, with a deletion certificate issued to the firm. Before termination, the firm exports 12 months of suggestion history — accepted, edited, and rejected — to an encrypted internal archive for audit continuity. Credentials are revoked (1Password vault entry disabled, API key rotated out) as the first step of any offboarding, not the last.",
    claims: [
      { key: "deletion_procedure_documented", text: "Cadence purges client data within 30 days of termination per DPA §7, with a deletion certificate issued.", grounded: true },
      { key: "retention_after_decom_stated", text: "12 months of suggestion history is exported to encrypted internal archive before termination completes.", grounded: true },
    ],
  },
};
