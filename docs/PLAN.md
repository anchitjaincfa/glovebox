# Glovebox — Locked Build Plan (Final, post-round-4)

**Every agent gets a manual. Every manual gets a signature.**

Repo: `glovebox` · Domains (aspirational — shipped on default Vercel domains for now): `www.glovebox.ai`, `app.glovebox.ai`, `demo.glovebox.ai` · Status: LOCKED.

> This plan came out of an Opus-drafted proposal debated with Codex across 4 rounds (feasibility & scope → product & data model → security, compliance & trust → GTM, demo & polish). It is reproduced here verbatim as the source of truth for the build. Execution notes on where the shipped app pragmatically deviates from this plan are in `docs/EXECUTION_NOTES.md`.

---

## 1. What we are building

Glovebox turns every AI agent an accounting firm runs into a **certified, evidence-bound operating manual written three ways** — for the partner who is accountable, the staff who use it, and the IT provider who has to answer for it.

One intake produces 24 sections across three audiences. Claims that matter are bound to evidence by hash. A named human certifies with step-up authentication. Everything consequential is appended to a hash-chained ledger. Any third party can verify the result offline, with no account.

The product is not the generated text. The generated text is table stakes. The product is **the verifiable accountability chain around it.**

---

## 2. Who it is for

**US accounting firms — CPA, CAS, and bookkeeping practices, 10–200 staff — that already run 3–12 AI agents and cannot document any of them.**

Why this niche:
- The buyer is one managing partner with signature authority and real fear (peer review, client security questionnaires, malpractice exposure).
- There is an existing written-plan obligation to anchor to: IRS Pub 4557 WISP, GLBA Safeguards, AICPA due-care and confidentiality. The manual is not a novel artifact — it is a missing chapter of a document they already maintain.
- The outsourced IT provider / vCIO serving these firms has 10–40 near-identical clients: a single-consultant channel.
- Enterprise AI-governance vendors will not call a 34-person firm.

Adjacent verticals with the same owner/staff/IT trio (law, insurance agencies, dental groups, RIAs) are **parked** until the pilot cohort proves the price.

---

## 3. The problem, stated concretely

A 34-person firm has six agents in production, deployed by whoever needed them, documented nowhere. The managing partner is personally accountable but cannot say which agents touch client TINs, which may send anything to a client, who reviews their output, or what happens when one is wrong. Staff use them by folklore. IT learns an agent exists when it breaks. When a client asks "do you use AI on our data, and how is it governed?", the answer is assembled from memory and is unverifiable by anyone.

The gap is not policy. It is **a per-agent operating record a human can follow and a third party can verify.**

---

## 4. Architecture

| Layer | Choice |
|---|---|
| Frontend | Next.js 16 App Router, React 19 Server Components, TypeScript strict, Tailwind v4, shadcn/ui, lucide-react, Recharts (dashboard only) |
| Backend | Next.js Route Handlers + Server Actions, **Node runtime** (needs `node:crypto`), Zod v4 at every boundary, Drizzle ORM |
| Database | Neon Postgres (`@neondatabase/serverless` / `postgres` via Drizzle), Drizzle migrations, schema `glovebox` |
| Auth | Auth.js v5, Resend magic link, DB sessions, app-layer org RBAC, step-up re-auth for certification |
| Files | Vercel Blob, private, short-lived signed reads |
| Email | Resend |
| Jobs | Vercel Cron |
| Hosting | Vercel |
| PDF | `@react-pdf/renderer` (pure JS, serverless-safe) |
| ZIP | `fflate` (pure JS, no native deps) |
| AI | Anthropic `@anthropic-ai/sdk` |

**Model configuration (locked):**
- Drafting: **`claude-opus-5`** — 1M context. `thinking: {type:"adaptive"}`, `output_config: {effort:"high", format:{type:"json_schema", schema: ManualDraftSchema}}`, `max_tokens: 32000`, streamed via `client.messages.stream()` + `getFinalMessage()`.
- Prompt caching: `cache_control: {type:"ephemeral"}` on the last system block. Stable prefix = section spec + control library + writing rules; volatile intake JSON goes last.
- Refusals: check `stop_reason === "refusal"` **before** reading `content`; server-side `fallbacks: "default"`.
- Secondary passes (diff summarization, KB suggestion): **`claude-haiku-4-5`**.
- PII pre-screen: **deterministic regex in code**, never a model call.
- Every run writes `generation_runs` with input/output/cache token counts and cost in cents, shown live to the user.

**No client-side data-fetching library.** Server Components for reads, Server Actions for writes, one SSE endpoint for generation.

---

## 5. Data model

34 tables (32 planned + 2 Auth.js adapter tables). Full DDL: `src/db/schema.ts` / `drizzle/0000_init.sql`.

- **Tenancy & identity** — `orgs`, `users`, `memberships`, `invites`, Auth.js tables (`accounts`, `sessions`, `verification_tokens`), `step_up_challenges`
- **Agents & manuals** — `agents`, `manuals`, `manual_versions`, `version_sections`, `claims`, `intake_responses`, `generation_runs`
- **Trust primitives** — `evidence_items`, `evidence_bindings`, `exceptions`, `acknowledgements`, `attestations`, `org_ledger_heads`, `snapshots`
- **Audit & export** — `audit_events`, `verification_bundles`, `bundle_downloads`
- **Review** — `review_assignments`, `comments`
- **Knowledge base** — `kb_articles`, `kb_links`
- **Partner & ops** — `partner_orgs`, `partner_clients`, `email_log`, `api_keys` (P1), `siem_webhooks` (P1)

### Invariants — enforced in code, covered by tests

1. A version cannot become `certified` while any `requires_evidence` claim is unbound, or any required section is in `gap`, unless an approved unexpired exception matches the control ref.
2. Certification is **one transaction**: version update + attestation insert + snapshot append (under ledger-head row lock) + `manuals.current_version_id` update + audit row.
3. Certified versions are immutable. Editing forks a new draft with `prev_version_id` set.
4. **Plan limits gate creation of the next record only.** No query anywhere filters, truncates, hides or degrades existing rows by plan. Export routes check plan only to apply a trial watermark or refuse in sandbox.
5. Sandbox/read-only orgs are enforced by **one check** (an org's `is_read_only` flag, checked in the policy engine), not scattered conditionals.
6. `snapshots`, `attestations`, `acknowledgements`, `audit_events` have no UPDATE or DELETE code path.

### Cryptography spec (implemented in `src/lib/crypto/`)

```
canonicalize(obj)      // RFC 8785-style: recursive key sort, no whitespace, UTF-8
content_hash           = sha256hex(canonicalize(versionContent))
payload_hash           = sha256hex(canonicalize(eventPayload))
chain_hash             = sha256hex(prev_hash + "|" + seq + "|" + event_type + "|" + payload_hash)
genesis prev_hash      = "0" * 64
binding_hash           = sha256hex(evidence_sha256 + "|" + version_id + "|" + section_key + "|" + claim_key)
signature              = hmac_sha256_hex(GLOVEBOX_SIGNING_KEY[key_id], chain_hash)
```

`lib/crypto/canonical.ts` is written **once** and used identically by the server and by the standalone `verify.mjs`. Same bytes, same hash, both places.

**Honest claim:** the chain is tamper-evident *under Glovebox key custody*, not third-party notarization. Public transparency-log anchoring is P2.

---

## 6. Roles

| Role | Can certify | Can approve exceptions | Can edit | Sees evidence bytes | Sees ledger | Metered |
|---|---|---|---|---|---|---|
| Owner | ✅ (step-up) | ✅ | ✅ | ✅ | ✅ | — |
| Admin | ✅ (step-up) | ✅ | ✅ | ✅ | ✅ | — |
| Editor | ❌ | ❌ (files) | ✅ | ✅ | ✅ | — |
| Reviewer | ❌ | ❌ | ❌ (comments) | ✅ | ✅ | **seat-metered** |
| Viewer (staff) | ❌ | ❌ | ❌ | ❌ | ❌ | unlimited |
| Auditor (external, expiring) | ❌ | ❌ | ❌ | per-item grant | ✅ | — |
| Partner operator (P1, cross-org) | ❌ | ❌ | per client grant, ≤ Admin | per grant | ✅ | — |

Every cross-org partner action is audited **in the client's ledger** with the partner identity.

---

## 7. The manual — exact structure

24 sections, fixed keys, three audiences. Every section carries body, ordinal, `is_required` (by tier), `completeness`, claims, and KB links. **Deterministic facts — names, dates, tier, systems, vendors, owners — are injected by code after generation and are never model-authored.**

### Owner / Partner view — "the accountable record" (8 sections, ~1,400 words, plain English)

| Key | Section | Required claims |
|---|---|---|
| O1 | Agent identity and purpose | `vendor_named`, `golive_dated` |
| O2 | Authority envelope — may do / must never do / autonomy level / human-in-the-loop points | `approved_actions_listed`, `red_lines_listed`, `hitl_points_named` |
| O3 | Risk tier and rationale — the tier, the five scored factors, what it obligates | `tier_justified` |
| O4 | Accountability — owner, backup, escalation chain, vendor contacts, review cadence | `owner_named`, `escalation_chain_named` |
| O5 | Client and third-party disclosure position | `disclosure_language_exists` (evidence, T1–2), `consent_position_stated` |
| O6 | Regulatory and professional standing — WISP linkage, GLBA, AICPA, state board | `wisp_linked` (evidence, all tiers), `confidentiality_position_stated` |
| O7 | Failure modes and continuity | `failure_modes_listed`, `kill_switch_owner_named`, `manual_fallback_documented` (evidence, T1) |
| O8 | Certification and attestation record | *rendered, not generated* |

### Staff / Preparer view — "the operating instructions" (7 sections, ~900 words, imperative, scannable)

| Key | Section | Required claims |
|---|---|---|
| S1 | When to use this agent | `approved_tasks_listed` |
| S2 | When NOT to use it | `prohibited_inputs_listed`, `optout_handling_stated` |
| S3 | How to use it correctly | `procedure_stepwise` |
| S4 | What you must check before accepting output | `checklist_itemized` (evidence, T1–2), `signoff_requirement_stated` |
| S5 | Red lines and stop conditions | `stop_conditions_listed` |
| S6 | Escalation and incident reporting | `escalation_timeframe_stated` |
| S7 | Your acknowledgement | *rendered — this is the signing surface* |

### IT / Security view — "the technical record" (9 sections, ~1,800 words, precise, tabular)

| Key | Section | Required claims |
|---|---|---|
| T1 | Architecture and data flow | `dataflow_documented` (evidence, T1–2) |
| T2 | Data inventory and classification | `data_classes_enumerated`, `residency_stated`, `retention_stated` (evidence, T1) |
| T3 | Model, vendor and subprocessor chain | `dpa_in_force` (evidence, all), `subprocessors_enumerated` (evidence, T1–2), `training_posture_cited` (evidence, all) |
| T4 | Identity, access and secrets | `access_list_documented`, `secret_storage_named` (evidence, T1–2), `rotation_cadence_stated` |
| T5 | Logging, monitoring and retention — including **the request-ID correlation scheme** | `logging_scope_documented` (evidence, all), `correlation_scheme_stated`, `review_owner_named` |
| T6 | Controls in force | *one claim per mapped control* |
| T7 | Testing and validation record | `pretest_documented` (evidence, T1–2), `retest_cadence_stated` |
| T8 | Incident response | `killswitch_runbook_stepwise` (evidence, T1), `notification_clocks_stated` |
| T9 | Decommissioning | `deletion_procedure_documented`, `retention_after_decom_stated` |

**Evidence-required claim counts:** Tier 1 = 12 · Tier 2 = 7 · Tier 3 = 4.

**Cross-cutting tabs** (rendered from data, never generated): Evidence · Exceptions · Acknowledgements · Version history · Diff · Audit · Bundle.

---

## 8. How a manual gets made

### Step 0 — Template
Ten seeded archetypes: bank-feed categorizer · 1099/1098 reconciler · client email drafter · engagement-letter assembler · depreciation schedule checker · payroll anomaly watcher · document classifier/OCR router · meeting-notes summarizer · tax-research assistant · workpaper reviewer.

### Step 1 — Intake (6 steps, ~24 questions, autosaved, resumable)
1. Identity and purpose · 2. Data and systems · 3. Authority and autonomy · 4. People · 5. Vendor and contracts · 6. Controls and evidence on hand.

A **code-only** pre-send scan (SSN, EIN/TIN, bank account/routing, Luhn card) blocks submission if literal sensitive values were typed, naming the field.

### Step 2 — Risk tier (computed in code, never by the model)

```
score = data_sensitivity(none 0 | business 2 | PII 4 | SSN/TIN/payroll 6)
      + autonomy(suggests 0 | drafts 1 | acts-with-approval 3 | autonomous 6)
      + reversibility(full 0 | effortful 2 | irreversible 5)
      + external_exposure(internal 0 | deliverable 3 | external send 5)
      + financial_impact(none 0 | internal 2 | client financials 4 | filed/remitted 6)

Tier 1 if score >= 18 · Tier 2 if 9-17 · Tier 3 if <= 8
Review cadence: T1 = 90 days · T2 = 180 · T3 = 365
```

Implemented exactly in `src/lib/risk-tier.ts`.

### Step 3 — Draft generation (one streamed `claude-opus-5` call)

**THE CENTRAL WRITING RULE**, enforced by schema:

> Any statement the intake does not support must be emitted as a claim with `grounded: false` and a specific, answerable `gap_question` — never as plausible prose.

Post-generation, code overwrites every deterministic field and renders O8 and S7 entirely.

### Step 4 — Gap review
`/gaps` lists every ungrounded claim by audience with two actions: answer it, or file an exception.

### Step 5 — Human editing
Per-section markdown editing, anchored comments, a **"edited by a human" marker**.

### Step 6 — Evidence binding
SHA-256 computed at upload and recorded again at bind time against version + section + claim.

### Step 7 — Review
Reviewers assigned per audience scope. Blocking at tiers 1–2, advisory at tier 3.

### Step 8 — Certification (Owner or Admin only)
Server-side precondition checklist → step-up re-auth (fresh 6-digit emailed code, 10-min TTL) → typed full name matched against profile → explicit signed statement. One transaction: freeze content hash, write attestation, append chained snapshot, set review dates, point `current_version_id`, write audit row.

### Step 9 — Distribution
Acknowledgement requests emailed. Each acknowledgement signed over its payload and appended to the ledger.

### Step 10 — Verification bundle

```
bundle.zip
├── manifest.json
├── manual-owner.pdf / manual-staff.pdf / manual-it.pdf
├── manual.json            # canonical
├── evidence/<sha256>-<filename>
├── chain.json
├── verify.md
└── verify.mjs             # zero deps, no network, prints a pass/fail table
```

### Re-certification
Editing forks a draft. The diff engine computes, per audience, whether a change is material. Certifying supersedes the prior version and re-requests acknowledgement only from flagged audiences.

---

## 9. Demo

A seeded, read-only demo org — **Harbor & Vance CPAs**, a fictional 34-person CAS and tax firm — with people (Dana Vance/Owner, Marcus Reyes/Admin, Priya Shah/Editor, Elaine Cho/Reviewer, **Tom Okafor/Viewer — the visitor's seat**), six agents in every state (certified/good, draft-with-gaps, overdue-review, multi-version), evidence with real computed SHA-256, exceptions, audit events including pre-seeded denials, and 18 KB articles.

The centerpiece of the guided tour: the visitor, signed in as the lowest-privileged staff seat, **tries to certify a manual and is denied** — with a real 403, a real request ID, and a real `/audit/request/[id]` page showing the exact policy rule that produced the denial. That is the moment the product stops being a document generator and becomes a control system.

---

## 10–18.

Scope ladder, pricing, GTM (six hard gates), competitive differentiation, assumptions/risk register, the eleven-module build plan, environment variables, and the definition of done are preserved in full in the workflow journal (`Workflow` run `wf_e85e6eba-5de`) and summarized in the top-level project README. See `docs/EXECUTION_NOTES.md` for what shipped vs. what was pragmatically deferred for this build.

**The one thing to protect**, unchanged from the locked plan:

**generate → gap → bind → certify → verify → deny-and-explain.**

That six-step spine is the product.
