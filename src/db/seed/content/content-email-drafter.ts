import type { ManualContent } from "./types";

/**
 * Client Email Drafter — the manual with real version history. v4 (current,
 * certified) is hand-authored in full below. v3 (also hand-authored, also
 * once-certified, now superseded) differs from v4 in exactly the sections
 * that changed after a near-miss: a draft addressed to a collections-hold
 * client was caught in the outbox, not sent, but it exposed that the manual
 * didn't say anything about do-not-contact clients anywhere. v1/v2 are
 * derived (shortened) from v3 — see agents.ts.
 */

export const EMAIL_DRAFTER_V4_CONTENT: ManualContent = {
  O1: {
    body:
      "Client Email Drafter drafts routine client-facing emails — document requests, deadline reminders, status updates — from a short prompt and the client's engagement context. It is built by Advisr Labs on a GPT-4o drafting assistant and has been live since the go-live date recorded below. Every draft lands in the preparer's own Outlook drafts folder; nothing it writes leaves the firm without a person opening it and clicking send.",
    claims: [
      { key: "vendor_named", text: "Vendor is Advisr Labs; model is a GPT-4o drafting assistant.", grounded: true },
      { key: "golive_dated", text: "Go-live date is recorded from intake and rendered automatically.", grounded: true },
    ],
  },
  O2: {
    body:
      "**May do:** draft document-request, deadline-reminder, and routine status-update emails to clients from a prompt plus context pulled from Karbon (engagement scope, open items, deadlines).\n\n**Must never do:** send an email itself — it is draft-only, full stop. It must never draft anything referencing settlement amounts, penalty negotiations, or legal matters, and as of this version, it must never draft to a client flagged collections-hold or do-not-contact in Karbon — see S2.\n\n**Autonomy level:** drafts only — it produces text a human must review, edit as needed, and choose to send.\n\n**Human-in-the-loop points:** every draft sits unsent in the preparer's own Outlook drafts folder; a human must open, review, and click Send before anything reaches a client.",
    claims: [
      { key: "approved_actions_listed", text: "Approved actions: draft document-request, deadline-reminder, and status-update emails using Karbon context.", grounded: true },
      { key: "red_lines_listed", text: "Red lines: never sends itself; never drafts on settlements/penalties/legal matters; never drafts to a collections-hold or do-not-contact client.", grounded: true },
      { key: "hitl_points_named", text: "Every draft requires a human to open, review, and click Send in Outlook before it reaches a client.", grounded: true },
    ],
  },
  O3: {
    body:
      "Client Email Drafter scores **Tier 2** with a total of 10 points: data sensitivity — client names, contacts, and engagement context, PII but not TINs/SSNs (4) — plus autonomy — drafts only, never sends (1) — plus reversibility — an unsent draft is fully reversible, just delete it (0) — plus external exposure — it produces a deliverable a human sends externally (3) — plus financial impact — internal only, no filing or remittance role (2). Tier 2 obligates a 180-day review cadence.",
    claims: [
      { key: "tier_justified", text: "Score 10 (PII 4 + drafts 1 + full reversibility 0 + deliverable exposure 3 + internal impact 2) = Tier 2, 180-day review cadence.", grounded: true },
    ],
  },
  O4: {
    body:
      "**Owner:** Dana Vance, Managing Partner — client communications sit squarely in partner accountability. **Backup owner:** Priya Shah, Tax Senior. **Escalation chain:** any concern about a draft's content goes to Dana directly; platform/access issues go to Marcus Reyes. **Vendor contact:** Advisr Labs support desk. **Review cadence:** every 180 days.",
    claims: [
      { key: "owner_named", text: "Owner: Dana Vance (Managing Partner). Backup: Priya Shah (Tax Senior).", grounded: true },
      { key: "escalation_chain_named", text: "Content concerns escalate to Dana Vance directly; platform/access issues go to Marcus Reyes.", grounded: true },
    ],
  },
  O5: {
    body:
      "The firm's standard engagement letter AI-use notice covers drafting-assistance tools generally, including Client Email Drafter, alongside the other AI tools the firm uses. Because every draft is reviewed and sent by a human, no separate per-email consent is required. Any client who has specifically asked not to have AI-assisted anything is flagged in Karbon, and staff draft those clients' emails by hand — see S2.",
    claims: [
      { key: "disclosure_language_exists", text: "Standard engagement-letter AI-use notice covers drafting-assistance tools, including this one.", grounded: true },
      { key: "consent_position_stated", text: "No separate per-email consent needed since a human reviews and sends every draft; explicit client no-AI requests are flagged in Karbon.", grounded: true },
    ],
  },
  O6: {
    body:
      "Client Email Drafter is named in the firm's WISP under \"Third-Party Service Providers — Client Communication Tools,\" subject to the same GLBA Safeguards obligations as any system touching client PII. Because every draft is human-reviewed before sending, its use is consistent with AICPA due-care and confidentiality standards without any special carve-out. Client contact and engagement data it touches is confidential under the firm's standard engagement terms.",
    claims: [
      { key: "wisp_linked", text: "Named in the firm WISP under Third-Party Service Providers — Client Communication Tools.", grounded: true },
      { key: "confidentiality_position_stated", text: "Client contact/engagement data carries the firm's standard confidentiality commitment.", grounded: true },
    ],
  },
  O7: {
    body:
      "**Failure modes:** a stale Karbon context (deadline changed but not synced) producing a draft with the wrong date; a prompt that's ambiguous enough to produce a tonally wrong draft; and — the one that mattered — a draft addressed to a client who should not have been contacted at all, which the do-not-contact check added in this version (S2, S5) exists specifically to prevent.\n\n**Kill-switch owner:** Marcus Reyes — disabling the Advisr Labs Outlook add-in immediately stops new drafts without touching anything already in a drafts folder.\n\n**Manual fallback:** every preparer already writes these emails by hand when needed; turning the add-in off changes nothing about the underlying task.",
    claims: [
      { key: "failure_modes_listed", text: "Stale Karbon context causing wrong dates, ambiguous prompts causing tonal misses, and drafts to clients that should not be contacted.", grounded: true },
      { key: "kill_switch_owner_named", text: "Marcus Reyes holds the kill switch (disable the Advisr Labs Outlook add-in).", grounded: true },
      { key: "manual_fallback_documented", text: "Fallback is manual drafting by the preparer; not evidence-required at Tier 2.", grounded: true },
    ],
  },
  S1: {
    body:
      "Use Client Email Drafter for routine document requests, deadline reminders, and status updates to clients in good standing. It's a starting point for a draft you still write the final version of, not a finished email.",
    claims: [{ key: "approved_tasks_listed", text: "Approved tasks: document-request, deadline-reminder, and status-update drafts for clients in good standing.", grounded: true }],
  },
  S2: {
    body:
      "**Never use it for:** anything referencing settlement amounts, penalty negotiations, litigation, or other legal matters — those need a partner's own words, not a draft. **Never use it to draft to a client flagged collections-hold or do-not-contact in Karbon** — check the client's Karbon flag before you even open the add-in for that client; this rule was added after a draft to a collections-hold client was caught in the outbox before it was ever sent. **Opt-out handling:** clients who've asked not to have AI-assisted communications are flagged in Karbon; draft those emails by hand.",
    claims: [
      { key: "prohibited_inputs_listed", text: "Prohibited: settlements, penalty negotiations, legal matters, and any client flagged collections-hold or do-not-contact in Karbon.", grounded: true },
      { key: "optout_handling_stated", text: "Clients flagged no-AI in Karbon get hand-drafted emails; check the flag before drafting.", grounded: true },
    ],
  },
  S3: {
    body:
      "1. Confirm the client isn't flagged collections-hold, do-not-contact, or no-AI in Karbon before you start.\n2. Open the Advisr Labs add-in in Outlook and describe what you need in a sentence or two — the tool pulls engagement context from Karbon automatically.\n3. Read the full draft before editing — don't just skim the first line.\n4. Edit for tone, accuracy, and any detail specific to the client's situation the tool couldn't know.\n5. Send it yourself. The tool never sends.",
    claims: [{ key: "procedure_stepwise", text: "Five-step procedure: check Karbon flags, prompt the add-in, read the full draft, edit for accuracy/tone, send yourself.", grounded: true }],
  },
  S4: {
    body:
      "Before sending, check: the client's Karbon flags (collections-hold / do-not-contact / no-AI) one more time; every date and dollar figure in the draft against the actual engagement record, not just what the draft claims; the tone is appropriate for this specific client relationship; and the draft doesn't reference anything settlement- or legal-adjacent. Your sign-off is simply clicking Send — there's no separate approval step because you are the reviewer and the sender in one action.",
    claims: [
      { key: "checklist_itemized", text: "Four-item checklist: recheck Karbon flags, verify every date/figure, confirm tone, confirm no settlement/legal content.", grounded: true },
      { key: "signoff_requirement_stated", text: "Sign-off is clicking Send — the preparer is both reviewer and sender.", grounded: true },
    ],
  },
  S5: {
    body:
      "Stop immediately and do not send if the draft is addressed to a client flagged collections-hold, do-not-contact, or no-AI in Karbon — delete the draft and notify Dana Vance, even if you catch it before sending. Also stop if the draft references a dollar amount you can't verify against the engagement record, or if the prompt result reads like it's addressing a completely different client than the one you intended.",
    claims: [{ key: "stop_conditions_listed", text: "Stop conditions: draft addressed to a flagged client, an unverifiable dollar amount, or a draft that reads as addressing the wrong client.", grounded: true }],
  },
  S6: {
    body:
      "Report any draft addressed to a collections-hold, do-not-contact, or no-AI-flagged client to Marcus Reyes and Dana Vance within 1 hour of discovery — even if it was caught in the drafts folder and never sent. Report any other content error you catch after sending to Dana Vance within 24 hours.",
    claims: [{ key: "escalation_timeframe_stated", text: "Flagged-client draft near-misses: report within 1 hour, even if unsent. Other post-send errors: report within 24 hours.", grounded: true }],
  },
  T1: {
    body:
      "The Advisr Labs Outlook add-in runs inside Outlook 365 as a draft-only extension. On request, it reads engagement context from Karbon (read-only API scope: client name, engagement scope, open items, deadlines) and calls the Advisr Labs cloud API with the prompt plus that context. The generated draft is inserted directly into a new Outlook draft in the preparer's own mailbox — Advisr Labs has no send capability and no access to the mailbox beyond inserting that one draft.",
    claims: [{ key: "dataflow_documented", text: "Karbon (read-only context) + prompt → Advisr Labs cloud API → draft inserted into the preparer's Outlook drafts folder; no send capability.", grounded: true }],
  },
  T2: {
    body:
      "**Data classes seen:** client names and contacts, engagement scope notes, deadline and status metadata pulled from Karbon. No financial account data, TINs, or SSNs are passed to the drafting tool. **Residency:** Advisr Labs hosts in AWS us-east-1. **Retention:** Advisr Labs retains prompts and generated drafts for 30 days for abuse-monitoring purposes only, then purges automatically; not evidence-required at Tier 2.",
    claims: [
      { key: "data_classes_enumerated", text: "Data classes: client names/contacts, engagement scope notes, deadline/status metadata — no financial account data, TINs, or SSNs.", grounded: true },
      { key: "residency_stated", text: "Hosted in AWS us-east-1.", grounded: true },
      { key: "retention_stated", text: "Advisr Labs retains prompts/drafts 30 days for abuse monitoring, then auto-purges.", grounded: true },
    ],
  },
  T3: {
    body:
      "**Vendor:** Advisr Labs. **Model:** GPT-4o drafting assistant. **Hosting:** AWS us-east-1. **Subprocessors:** Amazon Web Services (hosting) and OpenAI (model API, pass-through inference only). **Training posture:** Advisr Labs' DPA states prompts and drafts are excluded from any model training. **DPA:** executed and in force, renews annually.",
    claims: [
      { key: "dpa_in_force", text: "A signed DPA with Advisr Labs is in force and renews annually.", grounded: true },
      { key: "subprocessors_enumerated", text: "Subprocessors: Amazon Web Services (hosting) and OpenAI (model API, pass-through only).", grounded: true },
      { key: "training_posture_cited", text: "Advisr Labs' DPA excludes prompts and drafts from model training.", grounded: true },
    ],
  },
  T4: {
    body:
      "**Access list:** every client-facing staff member with an Outlook 365 seat has the Advisr Labs add-in available via the firm's SSO; access is tied 1:1 to the Outlook account, no separate login exists. **Secret storage:** the Advisr Labs tenant API key is stored in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes. **Rotation cadence:** rotates quarterly.",
    claims: [
      { key: "access_list_documented", text: "Every client-facing staff member's Outlook 365/SSO account carries add-in access; no separate login exists.", grounded: true },
      { key: "secret_storage_named", text: "Tenant API key lives in the firm's 1Password \"Vendor Integrations\" vault, managed by Marcus Reyes.", grounded: true },
      { key: "rotation_cadence_stated", text: "The tenant API key rotates quarterly.", grounded: true },
    ],
  },
  T5: {
    body:
      "Every draft-generation request is logged in Advisr Labs' audit log (prompt metadata and Karbon context accessed, not full draft text) for 30 days, and every Karbon read is logged in Karbon's own access log per its standard retention. **Correlation scheme:** each request carries an ID formatted `ael-<userId>-<karbonClientId>-<unixTimestamp>`, tying an Advisr Labs draft request to the specific Karbon client context it pulled. **Review owner:** Marcus Reyes spot-checks the log monthly for access outside normal working hours.",
    claims: [
      { key: "logging_scope_documented", text: "Draft-generation requests logged in Advisr Labs' audit log (metadata only) 30 days; Karbon reads logged per Karbon's own retention.", grounded: true },
      { key: "correlation_scheme_stated", text: "Request IDs are formatted `ael-<userId>-<karbonClientId>-<unixTimestamp>`.", grounded: true },
      { key: "review_owner_named", text: "Marcus Reyes spot-checks the log monthly for off-hours access.", grounded: true },
    ],
  },
  T6: {
    body:
      "Controls mapped to this agent at Tier 2: SSO-tied access with no separate credentials (T4), a signed DPA with a no-training posture (T3), quarterly key rotation (T4), WISP linkage (O6), mandatory human review-and-send (O2, S4), the Karbon do-not-contact/collections-hold flag check added this version (S2, S5), and monthly off-hours log review (T5).",
    claims: [{ key: "controls_mapped", text: "Seven controls mapped, including the do-not-contact/collections-hold flag check added in this version.", grounded: true }],
  },
  T7: {
    body:
      "Before go-live, 60 sample drafts were generated across the three approved email types and reviewed by Dana Vance for tone, accuracy, and appropriateness; 57 required only minor edits, 3 required substantial rewrites (all three were deadline-reminder drafts referencing a date the tool pulled stale from Karbon, which led to the T2/T1 read-scope documentation). **Re-test cadence:** semiannually, aligned to the 180-day review.",
    claims: [
      { key: "pretest_documented", text: "Pre-deployment test: 60 sample drafts reviewed; 57 needed only minor edits, 3 needed substantial rewrites (stale-date issue).", grounded: true },
      { key: "retest_cadence_stated", text: "Re-tested semiannually, aligned to the 180-day review.", grounded: true },
    ],
  },
  T8: {
    body:
      "**Detection:** a preparer notices a wrong draft, or the Karbon flag-check itself catches a collections-hold/do-not-contact/no-AI client before send. **Containment:** Marcus Reyes disables the Advisr Labs add-in tenant-wide, effective within 15 minutes, if the issue looks systemic rather than a one-off drafting error. **Notification:** any draft addressed to a flagged client — sent or not — is reported to Marcus Reyes and Dana Vance within 1 hour of discovery; this specific one-hour clock for flagged-client near-misses was added after the incident that prompted this version.",
    claims: [
      { key: "killswitch_runbook_stepwise", text: "Kill switch: Marcus disables the Advisr Labs add-in tenant-wide within 15 minutes if the issue looks systemic; not evidence-required at Tier 2.", grounded: true },
      { key: "notification_clocks_stated", text: "Flagged-client draft incidents (sent or not) are reported to Marcus and Dana within 1 hour — new in this version.", grounded: true },
    ],
  },
  T9: {
    body:
      "On contract termination, Advisr Labs purges all prompt/draft metadata within 30 days (matching its normal retention window) with a deletion certificate issued. Karbon access is revoked and the API key rotated out as the first offboarding step, not the last. No client email content is retained by Advisr Labs beyond its 30-day window in any case.",
    claims: [
      { key: "deletion_procedure_documented", text: "Advisr Labs purges prompt/draft metadata within 30 days of termination, with a deletion certificate issued.", grounded: true },
      { key: "retention_after_decom_stated", text: "No client email content is retained beyond Advisr Labs' normal 30-day window in any case.", grounded: true },
    ],
  },
};

/**
 * v3 — the "before" state. Identical to v4 except for the sections that
 * actually changed after the collections-hold near-miss: S2, S4, S5, S6, T8
 * (the do-not-contact check didn't exist yet), and T7 (the pretest note
 * about the stale-date issue hadn't been written up yet, because in v3 it
 * hadn't yet been connected to the incident).
 */
export const EMAIL_DRAFTER_V3_CONTENT: ManualContent = {
  ...EMAIL_DRAFTER_V4_CONTENT,
  O2: {
    body:
      "**May do:** draft document-request, deadline-reminder, and routine status-update emails to clients from a prompt plus context pulled from Karbon (engagement scope, open items, deadlines).\n\n**Must never do:** send an email itself — it is draft-only, full stop. It must never draft anything referencing settlement amounts, penalty negotiations, or legal matters.\n\n**Autonomy level:** drafts only — it produces text a human must review, edit as needed, and choose to send.\n\n**Human-in-the-loop points:** every draft sits unsent in the preparer's own Outlook drafts folder; a human must open, review, and click Send before anything reaches a client.",
    claims: [
      { key: "approved_actions_listed", text: "Approved actions: draft document-request, deadline-reminder, and status-update emails using Karbon context.", grounded: true },
      { key: "red_lines_listed", text: "Red lines: never sends itself; never drafts on settlements, penalty negotiations, or legal matters.", grounded: true },
      { key: "hitl_points_named", text: "Every draft requires a human to open, review, and click Send in Outlook before it reaches a client.", grounded: true },
    ],
  },
  S2: {
    body:
      "**Never use it for:** anything referencing settlement amounts, penalty negotiations, litigation, or other legal matters — those need a partner's own words, not a draft. **Opt-out handling:** clients who've asked not to have AI-assisted communications are flagged in Karbon; draft those emails by hand.",
    claims: [
      { key: "prohibited_inputs_listed", text: "Prohibited: settlements, penalty negotiations, and legal matters.", grounded: true },
      { key: "optout_handling_stated", text: "Clients flagged no-AI in Karbon get hand-drafted emails.", grounded: true },
    ],
  },
  S4: {
    body:
      "Before sending, check: every date and dollar figure in the draft against the actual engagement record, not just what the draft claims; the tone is appropriate for this specific client relationship; and the draft doesn't reference anything settlement- or legal-adjacent. There is no formal itemized checklist beyond this guidance yet — the tax senior's team is drafting one for the next review cycle. Sign-off is clicking Send.",
    claims: [
      { key: "checklist_itemized", text: "Informal guidance exists (verify dates/figures, tone, no settlement content) but no itemized, evidence-bound checklist yet.", grounded: false, gapQuestion: "Has the tax senior's team finalized an itemized pre-send checklist document for client email drafts?" },
      { key: "signoff_requirement_stated", text: "Sign-off is clicking Send — the preparer is both reviewer and sender.", grounded: true },
    ],
  },
  S5: {
    body:
      "Stop immediately and do not send if the draft references a dollar amount you can't verify against the engagement record, or if the prompt result reads like it's addressing a completely different client than the one you intended.",
    claims: [{ key: "stop_conditions_listed", text: "Stop conditions: an unverifiable dollar amount, or a draft that reads as addressing the wrong client.", grounded: true }],
  },
  S6: {
    body:
      "Report any content error you catch after sending to Dana Vance within 24 hours.",
    claims: [{ key: "escalation_timeframe_stated", text: "Post-send content errors are reported to Dana Vance within 24 hours.", grounded: true }],
  },
  T7: {
    body:
      "Before go-live, 60 sample drafts were generated across the three approved email types and reviewed by Dana Vance for tone, accuracy, and appropriateness; 57 required only minor edits, 3 required substantial rewrites. **Re-test cadence:** semiannually, aligned to the 180-day review.",
    claims: [
      { key: "pretest_documented", text: "Pre-deployment test: 60 sample drafts reviewed; 57 needed only minor edits, 3 needed substantial rewrites.", grounded: true },
      { key: "retest_cadence_stated", text: "Re-tested semiannually, aligned to the 180-day review.", grounded: true },
    ],
  },
  T8: {
    body:
      "**Detection:** a preparer notices a wrong draft. **Containment:** Marcus Reyes disables the Advisr Labs add-in tenant-wide, effective within 15 minutes, if the issue looks systemic rather than a one-off drafting error. **Notification:** content errors caught after sending are reported to Dana Vance within 24 hours.",
    claims: [
      { key: "killswitch_runbook_stepwise", text: "Kill switch: Marcus disables the Advisr Labs add-in tenant-wide within 15 minutes if the issue looks systemic; not evidence-required at Tier 2.", grounded: true },
      { key: "notification_clocks_stated", text: "Post-send content errors reported to Dana within 24 hours.", grounded: true },
    ],
  },
};
