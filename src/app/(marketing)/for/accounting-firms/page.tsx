import Link from "next/link";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/marketing/page-hero";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "For accounting firms",
  description:
    "The written-plan obligation your firm already has, extended to cover AI agents — WISP, GLBA Safeguards, AICPA due-care, and what to hand a client who asks how you govern AI.",
};

export default function ForAccountingFirmsPage() {
  return (
    <>
      <PageHero
        eyebrow="For CPA, CAS & bookkeeping firms"
        title="The manual is not a new obligation. It is a missing chapter of one you already have."
        description="10–200 staff firms that already run 3–12 AI agents and cannot document any of them, sitting on top of a written-plan obligation that already exists."
      />

      <section className="mx-auto max-w-3xl px-4 pb-4 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">IRS Pub 4557 &mdash; WISP</CardTitle>
            </CardHeader>
            <CardContent className="px-4 text-sm text-muted-foreground">
              Every firm handling taxpayer data is expected to maintain a written information
              security plan. An AI agent touching client data is part of that plan, not separate
              from it &mdash; the Owner view links each agent&rsquo;s manual to your WISP directly.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">GLBA Safeguards</CardTitle>
            </CardHeader>
            <CardContent className="px-4 text-sm text-muted-foreground">
              The Safeguards Rule expects named accountability, documented access controls, vendor
              oversight, and an incident response capability. The IT view exists to answer exactly
              that: identity and access, the subprocessor chain, and a per-agent incident runbook.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">AICPA due care &amp; confidentiality</CardTitle>
            </CardHeader>
            <CardContent className="px-4 text-sm text-muted-foreground">
              Due-care and confidentiality obligations do not pause when a task moves from a
              preparer to an agent. The Owner view states the firm&rsquo;s confidentiality position
              and client-disclosure language for every agent, in writing, per engagement.
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h2 className="font-heading text-2xl font-semibold tracking-tight">
          What to send when a client asks how you govern AI
        </h2>
        <p className="mt-4 text-pretty text-muted-foreground">
          It happens in security questionnaires, in engagement-letter negotiations, in peer review.
          The honest answer, today, at most firms, is assembled from memory by whoever gets the
          email. Glovebox gives you something else to send: a verification bundle for the specific
          agent the client is asking about &mdash; the certified manual, the evidence it is bound to,
          the hash chain, and a script that checks all of it offline, with no Glovebox account and no
          network call. The client&rsquo;s IT person does not have to trust your word or ours. They
          can check the hashes themselves.
        </p>
        <p className="mt-4 text-pretty text-muted-foreground">
          That is also why the underlying architecture is stated honestly rather than oversold: the
          chain is tamper-evident under Glovebox&rsquo;s own key custody, not a third-party
          notarization service. We say that plainly on the{" "}
          <Link href="/trust/architecture" className="underline underline-offset-2 hover:text-foreground">
            architecture page
          </Link>{" "}
          rather than implying a stronger guarantee than the system actually provides.
        </p>
      </section>

      <section className="border-t border-border bg-muted/30">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">
            One managing partner, real exposure
          </h2>
          <p className="mt-4 text-pretty text-muted-foreground">
            The buyer is the partner with signature authority, who is personally accountable for
            what the firm&rsquo;s agents do and currently cannot say which ones touch client TINs,
            which may send anything to a client, or who reviews their output. Certification requires
            step-up re-authentication and a typed, signed statement from a named Owner or Admin
            &mdash; because when a regulator, a peer reviewer, or a client asks who is accountable
            for a specific agent, &ldquo;the firm&rdquo; is not an answer. A name is.
          </p>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">
            If you serve firms, not just one
          </h2>
          <p className="mt-4 text-pretty text-muted-foreground">
            Outsourced IT providers and vCIOs typically run 10&ndash;40 near-identical accounting
            firm clients. Every cross-org action a partner operator takes is audited in the
            client&rsquo;s own ledger, under the partner&rsquo;s identity &mdash; the client always
            sees who touched their record, even when it was their IT provider doing it on their
            behalf.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button asChild>
              <Link href="/pilot">Apply for the pilot</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/demo">See the live demo</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
