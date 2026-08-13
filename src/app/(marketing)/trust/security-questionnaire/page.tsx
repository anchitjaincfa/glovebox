import Link from "next/link";
import type { Metadata } from "next";
import { TrustDocShell } from "@/components/marketing/trust-doc-shell";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";

export const metadata: Metadata = {
  title: "Security questionnaire",
  description:
    "Pre-answered questions a firm's IT provider typically asks before approving a new vendor — encryption, access control, subprocessors, incident response, and what we honestly don't have yet.",
};

const QA: { q: string; a: React.ReactNode }[] = [
  {
    q: "Do you train your models on our data?",
    a: (
      <p>
        No. Draft generation runs through Anthropic&rsquo;s API, and data submitted through that API
        is not used to train Anthropic&rsquo;s models by default. We do not separately fine-tune or
        train any model on customer data.
      </p>
    ),
  },
  {
    q: "Where is our data hosted?",
    a: (
      <p>
        Application data lives in Neon Postgres; the application and file storage run on Vercel.
        Both are US-hosted for this deployment. See the{" "}
        <Link href="/trust/dpa">DPA summary</Link> for detail.
      </p>
    ),
  },
  {
    q: "How is data encrypted?",
    a: (
      <p>
        In transit via TLS. At rest, in our managed Postgres provider and in private object storage,
        neither of which is publicly reachable. Evidence file reads are served via short-lived,
        signed URLs rather than public links.
      </p>
    ),
  },
  {
    q: "Do you have a DPA?",
    a: (
      <p>
        Yes — see the <Link href="/trust/dpa">summary</Link>, and ask us for the full agreement
        before a Trial, Pilot, or paid engagement begins.
      </p>
    ),
  },
  {
    q: "Who are your subprocessors?",
    a: (
      <p>
        Four, named plainly: Anthropic, Neon, Vercel, Resend. See the{" "}
        <Link href="/trust/subprocessors">full list</Link> with what each one sees.
      </p>
    ),
  },
  {
    q: "How is access controlled?",
    a: (
      <p>
        Role-based, per organization: Owner, Admin, Editor, Reviewer, Viewer, and a time-limited
        external Auditor grant. Only Owner and Admin can certify a manual or approve an exception,
        and certification additionally requires step-up re-authentication — a fresh, emailed,
        time-limited one-time code and a typed, matched full name — regardless of the acting
        user&rsquo;s normal session.
      </p>
    ),
  },
  {
    q: "Do you support SSO?",
    a: (
      <p>
        Not yet. Authentication today is email magic-link with app-layer role checks. SSO is on the{" "}
        <Link href="/pricing">Pro roadmap</Link>, listed there as a dependency we don&rsquo;t have
        yet rather than something we&rsquo;re quietly working around.
      </p>
    ),
  },
  {
    q: "How does audit logging work?",
    a: (
      <p>
        Every consequential action — certification, evidence binding, exception approval,
        acknowledgement, denied requests — is written to an append-only audit log with a request ID,
        the acting identity, and (for certifications and other ledger events) a cryptographic chain
        binding it to everything before it. See{" "}
        <Link href="/trust/architecture">architecture &amp; chain of custody</Link>.
      </p>
    ),
  },
  {
    q: "What is your incident response process?",
    a: (
      <p>
        Documented in advance, not written after the fact — see{" "}
        <Link href="/trust/incident-response">incident response</Link>, including our notification
        target.
      </p>
    ),
  },
  {
    q: "Do you hold SOC 2 or a similar certification?",
    a: (
      <p>
        Not yet. We are an early-stage vendor and do not currently hold a SOC 2 report or an
        equivalent third-party audit. We would rather say that plainly than claim otherwise, and are
        glad to walk your IT team through our actual controls, including the parts of this
        questionnaire, as a substitute during the pilot.
      </p>
    ),
  },
  {
    q: "Can we get data deleted on request?",
    a: (
      <p>
        Yes for account and profile data. Certified manuals, evidence bindings, and the audit ledger
        are retained as an immutable record for the life of the account by design — that
        immutability is the product&rsquo;s core guarantee — but a full verification bundle can be
        exported before account termination and deletion.
      </p>
    ),
  },
  {
    q: "What happens if we downgrade or stop paying?",
    a: (
      <p>
        Nothing is deleted or hidden as a result of a plan change. Plan limits only gate creating the
        next new record; every existing certified version, evidence item, and audit event remains
        fully readable and exportable. See <Link href="/pricing">pricing</Link>.
      </p>
    ),
  },
];

export default function SecurityQuestionnairePage() {
  return (
    <TrustDocShell
      eyebrow="Trust center"
      title="Security questionnaire, pre-answered"
      description="The questions a firm's IT provider or vCIO typically asks before signing off on a new vendor, answered in writing — including where we honestly don't have something yet."
      updated="the current build"
    >
      <Accordion type="single" collapsible className="w-full">
        {QA.map((item, i) => (
          <AccordionItem key={i} value={`item-${i}`}>
            <AccordionTrigger className="text-left font-medium text-foreground">
              {item.q}
            </AccordionTrigger>
            <AccordionContent>{item.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <div>
        <h2>Need it in your own format?</h2>
        <p>
          Happy to fill out your standard vendor questionnaire directly — email{" "}
          <a href="mailto:security@glovebox.ai">security@glovebox.ai</a>.
        </p>
      </div>
    </TrustDocShell>
  );
}
