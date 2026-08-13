import Link from "next/link";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/marketing/page-hero";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "The ten-step path from template to certified, verifiable manual — intake, risk tier, draft, gap review, human editing, evidence binding, review, certification, distribution, and the verification bundle.",
};

const ARCHETYPES = [
  "Bank-feed categorizer",
  "1099/1098 reconciler",
  "Client email drafter",
  "Engagement-letter assembler",
  "Depreciation schedule checker",
  "Payroll anomaly watcher",
  "Document classifier / OCR router",
  "Meeting-notes summarizer",
  "Tax-research assistant",
  "Workpaper reviewer",
];

type Step = {
  n: string;
  title: string;
  body: React.ReactNode;
};

const STEPS: Step[] = [
  {
    n: "0",
    title: "Start from a template",
    body: (
      <>
        <p>
          Ten seeded archetypes cover the agents accounting firms actually run, so intake starts
          from a shape that already fits instead of a blank page.
        </p>
        <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 text-sm text-muted-foreground sm:grid-cols-2">
          {ARCHETYPES.map((a) => (
            <li key={a} className="flex gap-2">
              <span className="text-foreground/40">&middot;</span>
              {a}
            </li>
          ))}
        </ul>
      </>
    ),
  },
  {
    n: "1",
    title: "Intake",
    body: (
      <p>
        Six steps, roughly 24 questions, autosaved and resumable: identity and purpose &middot;
        data and systems &middot; authority and autonomy &middot; people &middot; vendor and
        contracts &middot; controls and evidence on hand. A code-only pre-send scan for SSNs,
        EIN/TINs, bank account and routing numbers, and card numbers blocks submission if a literal
        sensitive value was typed, naming the field &mdash; before anything reaches a model.
      </p>
    ),
  },
  {
    n: "2",
    title: "Risk tier — computed, never guessed",
    body: (
      <p>
        Five factors &mdash; data sensitivity, autonomy, reversibility, external exposure, and
        financial impact &mdash; are scored in code, not by the model, into Tier 1, 2, or 3. The
        tier sets the review cadence (90 / 180 / 365 days) and exactly which claims require bound
        evidence before certification.
      </p>
    ),
  },
  {
    n: "3",
    title: "Draft generation",
    body: (
      <p>
        One streamed model call drafts all three manuals against the fixed 24-section spec. The
        rule enforced by schema: any statement the intake does not support must be emitted as a
        claim with <code className="rounded bg-muted px-1 py-0.5">grounded: false</code> and a
        specific, answerable gap question &mdash; never as plausible prose. After generation, code
        overwrites every deterministic field and renders the certification and acknowledgement
        sections outright; the model never authors those.
      </p>
    ),
  },
  {
    n: "4",
    title: "Gap review",
    body: (
      <p>
        Every ungrounded claim is listed by audience with two honest actions: answer it, or file an
        exception. Nothing is quietly smoothed over into confident-sounding prose.
      </p>
    ),
  },
  {
    n: "5",
    title: "Human editing",
    body: (
      <p>
        Per-section markdown editing with anchored comments. Any section a person changes carries an
        &ldquo;edited by a human&rdquo; marker that survives into the record.
      </p>
    ),
  },
  {
    n: "6",
    title: "Evidence binding",
    body: (
      <p>
        Files get a SHA-256 at upload, and that hash is recorded again at bind time against the
        specific version, section, and claim it supports. The evidence tab is not a folder of
        attachments &mdash; it is a set of hashes, each one tied to the exact sentence it proves.
      </p>
    ),
  },
  {
    n: "7",
    title: "Review",
    body: (
      <p>
        Reviewers are assigned per audience scope. Review is blocking at Tier 1 and Tier 2, advisory
        at Tier 3 &mdash; the review seat is metered, the review itself is not gated by plan.
      </p>
    ),
  },
  {
    n: "8",
    title: "Certification",
    body: (
      <p>
        Owner or Admin only. A server-side precondition checklist, then step-up re-authentication (a
        fresh six-digit code emailed with a ten-minute window), a typed full name matched against
        the certifying user&rsquo;s profile, and an explicit signed statement. All of it lands in
        one transaction: content hash frozen, attestation written, a chained snapshot appended,
        review dates set, the current version pointer moved, and an audit row written. A version
        cannot become certified while any evidence-requiring claim is unbound or any required
        section is still a gap, unless an approved, unexpired exception covers it &mdash; and
        certified versions are immutable from that point on.
      </p>
    ),
  },
  {
    n: "9",
    title: "Distribution",
    body: (
      <p>
        Acknowledgement requests go out by email. Each acknowledgement is signed over its exact
        payload and appended to the ledger &mdash; a record of who read and accepted which version,
        not just that an email was sent.
      </p>
    ),
  },
  {
    n: "10",
    title: "Verification bundle",
    body: (
      <>
        <p>A single zip anyone can check without an account, a login, or network access:</p>
        <pre className="mt-3 overflow-x-auto rounded-lg border border-border bg-muted/50 p-3 font-mono text-xs text-muted-foreground">
{`bundle.zip
├── manifest.json
├── manual-owner.pdf / manual-staff.pdf / manual-it.pdf
├── manual.json            # canonical
├── evidence/<sha256>-<filename>
├── chain.json
├── verify.md
└── verify.mjs             # zero deps, no network, prints a pass/fail table`}
        </pre>
      </>
    ),
  },
];

export default function HowItWorksPage() {
  return (
    <>
      <PageHero
        eyebrow="How it works"
        title="From a template to a signature a stranger can check."
        description="Ten steps, none of them skippable, one continuous record. Editing after certification does not overwrite history — it forks a new draft, and the diff engine decides, per audience, whether re-acknowledgement is required."
      />

      <section className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
        <ol className="flex flex-col">
          {STEPS.map((s, i) => (
            <li key={s.n} className="relative flex gap-5 pb-10 last:pb-0">
              {i < STEPS.length - 1 && (
                <span className="absolute top-9 left-[15px] h-[calc(100%-2rem)] w-px bg-border" aria-hidden />
              )}
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-card font-mono text-sm font-medium">
                {s.n}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <h2 className="font-heading text-lg font-semibold tracking-tight">{s.title}</h2>
                <div className="mt-2 text-sm text-pretty text-muted-foreground [&_p]:leading-relaxed">
                  {s.body}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-border bg-muted/30">
        <div className="mx-auto max-w-3xl px-4 py-14 text-center sm:px-6">
          <Badge variant="outline">Re-certification</Badge>
          <h2 className="mt-3 font-heading text-xl font-semibold tracking-tight">
            Editing forks a draft. It never rewrites history.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-pretty text-muted-foreground">
            The diff engine computes, per audience, whether a change is material. Certifying the fork
            supersedes the prior version and re-requests acknowledgement only from the audiences the
            change actually affects.
          </p>
          <div className="mt-6">
            <Button asChild>
              <Link href="/demo">See a certified version in the demo</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
