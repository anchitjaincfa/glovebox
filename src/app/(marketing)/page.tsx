import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, FileCheck2, GitBranch, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AudienceCards } from "@/components/marketing/audience-cards";
import { SpineSteps } from "@/components/marketing/spine-steps";
import { DenialCase } from "@/components/marketing/denial-case";

export const metadata: Metadata = {
  title: "Owner's manuals for AI agents",
  description:
    "Glovebox turns every AI agent your accounting firm runs into a certified, evidence-bound operating manual — for the partner, for staff, for IT.",
};

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-5xl px-4 py-16 text-center sm:px-6 sm:py-24">
          <Badge variant="outline" className="mx-auto">
            Built for CPA, CAS &amp; bookkeeping firms, 10&ndash;200 staff
          </Badge>
          <h1 className="mx-auto mt-5 max-w-3xl text-balance font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
            Every agent gets a manual.
            <br className="hidden sm:block" /> Every manual gets a signature.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-pretty text-muted-foreground sm:text-lg">
            Glovebox turns every AI agent your firm runs into a certified, evidence-bound operating
            manual — written for the partner who is accountable, the staff who use it, and the IT
            provider who has to answer for it. The product is not the generated text. It is the
            verifiable accountability chain around it.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/pilot">
                Apply for the pilot <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/demo">See the live demo</Link>
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            No account needed to explore the demo. Five pilot slots — founder-delivered.
          </p>
        </div>
      </section>

      {/* The problem */}
      <section className="border-b border-border bg-muted/30">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">
            A 34-person firm has six agents in production, documented nowhere.
          </h2>
          <p className="mt-4 text-pretty text-muted-foreground">
            Deployed by whoever needed them. The managing partner is personally accountable but
            cannot say which agents touch client TINs, which may send anything to a client, who
            reviews their output, or what happens when one is wrong. Staff use them by folklore. IT
            learns an agent exists when it breaks. When a client asks &ldquo;do you use AI on our
            data, and how is it governed?&rdquo;, the answer is assembled from memory and is
            unverifiable by anyone.
          </p>
          <p className="mt-4 font-medium text-foreground">
            The gap is not policy. It is a per-agent operating record a human can follow and a third
            party can verify.
          </p>
        </div>
      </section>

      {/* Three audiences */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              One intake. Three manuals. Twenty-four sections.
            </h2>
            <p className="mt-3 text-pretty text-muted-foreground">
              The same agent, written three different ways for the three people who each need
              something different from it. Deterministic facts &mdash; names, dates, tier, systems,
              vendors, owners &mdash; are injected by code after generation and are never
              model-authored.
            </p>
          </div>
          <div className="mt-10">
            <AudienceCards />
          </div>
        </div>
      </section>

      {/* The spine */}
      <section className="border-b border-border bg-muted/30">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              generate &rarr; gap &rarr; bind &rarr; certify &rarr; verify &rarr; deny-and-explain
            </h2>
            <p className="mt-3 text-pretty text-muted-foreground">
              That six-step spine is the product. Every claim that matters is bound to evidence by
              hash. A named human certifies with step-up authentication. Everything consequential is
              appended to a hash-chained ledger. Any third party can verify the result offline, with
              no account.
            </p>
          </div>
          <div className="mt-10 overflow-x-auto pb-2">
            <SpineSteps />
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <FileCheck2 className="size-4" />
              Claims bound to evidence by SHA-256
            </div>
            <div className="flex items-center gap-2">
              <GitBranch className="size-4" />
              Hash-chained ledger, append-only
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4" />
              Offline verification, no account
            </div>
          </div>
        </div>
      </section>

      {/* Denial case */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <DenialCase />
        </div>
      </section>

      {/* Social proof — illustrative */}
      <section className="border-b border-border bg-muted/30">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <p className="text-center text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Illustrative &mdash; the pilot cohort is in progress, not a customer roster
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[
              {
                quote:
                  "“We knew we had agents nobody had written down. This is what that write-up should have looked like from day one.”",
                role: "Illustrative example of a target buyer &mdash; managing partner, 40-person CAS firm",
              },
              {
                quote:
                  "“Our peer reviewer asked how we govern AI use. Right now the honest answer is memory. That is the gap this closes.”",
                role: "Illustrative example of a target buyer &mdash; quality-control partner, tax practice",
              },
              {
                quote:
                  "“I service twelve near-identical firms. A manual I can hand every one of them, with evidence, is worth the call.”",
                role: "Illustrative example of a target buyer &mdash; outsourced IT / vCIO provider",
              },
            ].map((t, i) => (
              <div key={i} className="rounded-xl border border-dashed border-border bg-card p-5">
                <p className="text-sm text-foreground italic">{t.quote}</p>
                <p className="mt-3 text-xs text-muted-foreground">{t.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section>
        <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6 sm:py-20">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">
            Five pilot slots. Founder-delivered.
          </h2>
          <p className="mt-3 text-pretty text-muted-foreground">
            Five, because one person delivers them. $2,500, hands-on: your first manuals generated,
            reviewed, and certified with you.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/pilot">
                Apply for the pilot <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/how-it-works">See how it works</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
