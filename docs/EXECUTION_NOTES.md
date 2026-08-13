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
