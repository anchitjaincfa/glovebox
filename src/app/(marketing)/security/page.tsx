import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, KeyRound, Layers, ShieldAlert, FileText, Users } from "lucide-react";
import { PageHero } from "@/components/marketing/page-hero";
import { TrustCenterNav } from "@/components/marketing/trust-center-nav";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { trustCenterLinks } from "@/components/marketing/nav-links";

export const metadata: Metadata = {
  title: "Trust center",
  description:
    "How Glovebox is built, who touches your data, what happens during an incident, and an honest statement of what the hash chain does and does not guarantee.",
};

const DOC_CARDS = [
  {
    href: "/trust/architecture",
    icon: Layers,
    title: "Architecture & chain of custody",
    desc: "How canonicalization, hashing, and signing actually work — and the honest limit of what they prove.",
  },
  {
    href: "/trust/dpa",
    icon: FileText,
    title: "DPA summary",
    desc: "Roles, data categories, and the terms that govern us processing your firm's data.",
  },
  {
    href: "/trust/subprocessors",
    icon: Users,
    title: "Subprocessors",
    desc: "The four vendors in the chain, named plainly, with what each one sees.",
  },
  {
    href: "/trust/incident-response",
    icon: ShieldAlert,
    title: "Incident response",
    desc: "Detection, containment, and notification — our procedure, stated in advance.",
  },
  {
    href: "/trust/security-questionnaire",
    icon: KeyRound,
    title: "Security questionnaire",
    desc: "The questions a firm's IT provider actually asks, answered in writing, ahead of time.",
  },
];

export default function SecurityPage() {
  return (
    <>
      <PageHero
        eyebrow="Trust center"
        title="What we can prove, and what we're asking you to trust."
        description="Glovebox exists to replace memory with evidence. The same standard applies to us — every claim below is either something you can verify yourself, or is labeled as a policy we commit to rather than a fact you can check."
      />

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
          <div className="hidden lg:block">
            <div className="sticky top-20">
              <TrustCenterNav />
            </div>
          </div>

          <div className="flex flex-col gap-10">
            <div className="grid gap-4 sm:grid-cols-2">
              {DOC_CARDS.map((d) => (
                <Link key={d.href} href={d.href} className="group">
                  <Card className="h-full transition-colors group-hover:ring-foreground/25">
                    <CardHeader>
                      <d.icon className="size-4 text-muted-foreground" />
                      <CardTitle className="mt-1 flex items-center justify-between gap-2 text-base">
                        {d.title}
                        <ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                      </CardTitle>
                      <CardDescription>{d.desc}</CardDescription>
                    </CardHeader>
                  </Card>
                </Link>
              ))}
            </div>

            <div className="rounded-xl border border-border bg-card p-6">
              <h2 className="font-heading text-lg font-semibold tracking-tight">
                The short version
              </h2>
              <ul className="mt-4 flex flex-col gap-3 text-sm text-muted-foreground">
                <li>
                  <span className="font-medium text-foreground">Least data by default.</span> Intake
                  is scanned for literal SSNs, EIN/TINs, bank account and routing numbers, and card
                  numbers before submission, and blocked with the field named if found. You are not
                  expected to hand us raw client data to document how an agent uses it.
                </li>
                <li>
                  <span className="font-medium text-foreground">Named subprocessors, not a black box.</span>{" "}
                  Anthropic, Neon, Vercel, and Resend — every one of them, stated plainly on the{" "}
                  <Link href="/trust/subprocessors" className="underline underline-offset-2 hover:text-foreground">
                    subprocessors page
                  </Link>
                  .
                </li>
                <li>
                  <span className="font-medium text-foreground">Tamper-evident, honestly scoped.</span> The
                  hash chain is tamper-evident under Glovebox&rsquo;s own signing-key custody — it is
                  not anchored to a public, third-party transparency log today. We say that on the{" "}
                  <Link href="/trust/architecture" className="underline underline-offset-2 hover:text-foreground">
                    architecture page
                  </Link>{" "}
                  rather than implying otherwise.
                </li>
                <li>
                  <span className="font-medium text-foreground">Certification requires step-up authentication.</span>{" "}
                  Only Owner and Admin roles can certify, and only after a fresh, time-limited,
                  emailed one-time code and a typed, matched full name.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-muted/30 lg:hidden">
        <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Trust center pages
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {trustCenterLinks.slice(1).map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-full border border-border px-3 py-1 text-sm text-foreground hover:bg-muted"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
