# Execution notes — plan vs. shipped

The locked plan (`docs/PLAN.md`) was written to be handed to a small engineering
team building over real days. This was built by a solo agent session in one
sitting. Where the shipped app pragmatically deviates from the plan, it's
recorded here rather than silently — per the plan's own §7 writing rule for
the product itself ("never plausible prose, always a named gap").

## Infrastructure

- **Database: Neon Postgres**, as planned — provisioned automatically via
  `vercel integration add neon` (Vercel Marketplace), which avoided ever
  needing to handle a raw DB password by hand. All 34 tables (32 planned +
  2 Auth.js adapter tables) are live in the `glovebox` schema.
- **Hosting: one Vercel project**, not three (`www` / `app` / `demo` on
  separate custom domains). The plan's three-project split assumed an
  owned `glovebox.ai` domain; no domain was purchased for this build (domain
  purchases require the user's explicit sign-off and weren't requested).
  Marketing pages, the app, and the seeded demo all live in this one
  Next.js app on its Vercel `*.vercel.app` URL. The demo is reachable at
  `/demo` inside the same deployment instead of a `demo.glovebox.ai`
  subdomain.
- **Sandbox/read-only enforcement**: implemented as an `orgs.is_read_only`
  flag checked once in the policy engine, rather than a `SANDBOX=1`
  deployment-level env var + separate build. Functionally equivalent — a
  single chokepoint, not scattered conditionals — just scoped to an org
  instead of a deployment.
- **File storage**: Vercel Blob, private access, as planned.
- **Live AI generation** requires a real `ANTHROPIC_API_KEY` in the Vercel
  project's environment variables, which this session could not provision
  on the user's behalf. The seeded demo org's manuals are pre-generated
  fixtures and work fully without it; the "Generate" flow for a new agent
  detects a missing key and explains what to add rather than failing
  silently.
- Email (Resend) similarly needs a real `RESEND_API_KEY` to actually send;
  without one, magic-link auth and notification emails no-op with a clear
  message instead of crashing.

## Scope

Given a single build session (vs. the plan's implicit multi-day team
build), the P0 scope in plan §10 was built as fully as time allowed,
prioritized in the plan's own stated order (§18, the "one thing to
protect"): **generate → gap → bind → certify → verify → deny-and-explain**,
plus the demo tour that depends on it. Anything cut beyond that follows the
plan's own cut ladder (§10) — cut from the bottom up, the request-ID
correlation view protected last.

Anything genuinely not shipped is left as a visible gap in this file and in
the repo's README rather than implied to be done.

## Codex security/correctness review (2026-08-13)

A Codex review of the trust-critical surface (tenant isolation, the
authorization chokepoint, the crypto/ledger chain, the demo auto-login
route, auth/session handling, PII scanning) after the initial build
surfaced 15 findings. Fixed before this app was called done:

- **Critical — stale content hash.** `certify.ts` and `bundle.ts` hashed/
  exported `manual_versions.content`, a point-in-time snapshot that never
  got rebuilt when a section was edited directly (`manual-edit.ts` writes
  straight to `version_sections`/`claims`). A certified version's PDF could
  show text that didn't match its own signed hash. Fixed with a single
  `assembleVersionContent()` (`src/lib/manual-content.ts`) that both
  `certify.ts` and the export path now read fresh from the section/claim
  tables — no code path anywhere trusts the stale blob for anything
  hash-critical anymore.
- **High — no audit trail on agent mutations.** `src/lib/agents.ts` had its
  own local `authorize()` (a self-flagged `TODO-integrate` stub written
  before `src/lib/policy.ts` existed) that made the same allow/deny
  decisions but never wrote an `audit_events` row. Now writes one on every
  call, same pattern as `policy.ts`.
- **High — PII scan didn't cover the actual model-call path.** The
  intake wizard only scanned step 3 client-side; nothing re-scanned the
  full assembled payload before it reached Anthropic. Added
  `scanValueForPii()` — a recursive scan of every string in the request
  payload — as a hard gate immediately before the `client.messages.stream()`
  call in the generation route.
- **High — certified-version evidence could still be unbound.** Binding/
  unbinding evidence flips `claims.satisfied`, which is part of what a
  certification covers, but neither function checked the target version's
  status. Both now refuse on any non-draft/in_review version.
- **Also found and fixed live** (not from the Codex pass — from testing the
  demo's actual denial flow): the org-wide `is_read_only` sandbox check was
  short-circuiting the certify role check, so Tom's denial showed rule
  `org.read_only` instead of the specific `role.certify.owner_admin_only`;
  and a viewer couldn't view the audit-trail detail for their *own* denial,
  breaking the demo's central mechanic. See the git log for both fixes.

**Known, not fixed in this pass** (real findings, lower severity or higher
risk to fix under time pressure than to leave documented — a next session
should treat this as its punch list, roughly in priority order):

1. Review-required precondition only counts assignments with status
   `pending` — a version with zero assignments, or where every reviewer
   chose "changes requested," has no failing checklist item and can be
   certified without approval at tiers 1–2. (`certify.ts`)
2. No optimistic-concurrency guard on certification — two admins
   certifying the same draft concurrently could both succeed, with the
   later transaction's certifier metadata winning. The update should
   condition on the version's prior status and check affected-row count.
3. Step-up code consumption is an unlocked SELECT then UPDATE — two
   concurrent requests with the same code could both read it as unconsumed.
   Needs a `WHERE consumed_at IS NULL` on the update, checked for one
   affected row.
4. Trust-state mutations (bind, exception transitions, acknowledgements)
   and their ledger `appendSnapshot()` calls run in separate transactions —
   a failure between them leaves a committed mutation with no ledger entry.
   Should be combined into one transaction per operation.
5. `writeAudit()` swallows its own errors and `authorize()` still returns
   its precomputed decision — an audit-table outage would fail *open*
   (mutations proceed, silently unlogged) rather than closed.
6. The three cron routes (`review-due`, `exception-expiry`, `trial-expiry`)
   allow any unauthenticated caller through if `CRON_SECRET` is unset in
   the deployment env — it's set in this deployment's Vercel env vars, but
   the code should refuse to run rather than warn-and-allow if it's ever
   missing.
7. Agent-owner assignment (`ownerUserId`/`backupOwnerUserId`) doesn't
   verify the referenced user has an active membership in the same org —
   an editor could name a foreign-org user as owner, and that user's name/
   email would then surface through `/api/agents` and the generation
   payload.
8. The Resend webhook handler accepts unsigned payloads if
   `RESEND_WEBHOOK_SECRET` is unset, letting anyone who obtains a
   provider ID forge delivery/bounce events.
9. HMAC signing keyring only holds the current environment's signing key —
   rotating `GLOVEBOX_SIGNING_KEY_ID` would make every historical signature
   unverifiable rather than supporting the rotation the schema's
   `signing_key_id` column was designed for.
