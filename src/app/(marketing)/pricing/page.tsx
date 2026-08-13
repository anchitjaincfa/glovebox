import Link from "next/link";
import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { PageHero } from "@/components/marketing/page-hero";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Sandbox, Trial, Pilot, Starter, and Growth plans for Glovebox. Trust primitives are never metered — only scale is.",
};

type Tier = {
  key: string;
  name: string;
  price: string;
  cadence?: string;
  tagline: string;
  cta: { label: string; href: string; variant?: "default" | "outline" };
  recommended?: boolean;
  comingLater?: boolean;
  features: string[];
  note?: string;
};

const TIERS: Tier[] = [
  {
    key: "sandbox",
    name: "Sandbox",
    price: "$0",
    tagline: "The live demo. Seeded, read-only, no account.",
    cta: { label: "Open the demo", href: "/demo", variant: "outline" },
    features: [
      "Full seeded org — Harbor & Vance CPAs",
      "Six agents in every real state",
      "Every trust primitive fully visible",
      "The denial-and-explain flow, live",
      "Read-only — nothing you do here persists",
    ],
  },
  {
    key: "trial",
    name: "Trial",
    price: "Free",
    cadence: "14 days",
    tagline: "Your own org, human-provisioned — not self-serve.",
    cta: { label: "Talk to us about a trial", href: "/pilot", variant: "outline" },
    features: [
      "A real org, set up by us, not a signup form",
      "Bring your own agents and evidence",
      "Full generate → certify → verify flow",
      "Converts to Starter or Growth, or expires cleanly",
    ],
  },
  {
    key: "pilot",
    name: "Pilot",
    price: "$2,500",
    cadence: "one-time",
    tagline: "Five slots. Founder-delivered.",
    cta: { label: "Apply for the pilot", href: "/pilot" },
    features: [
      "Your first agents' manuals generated with you",
      "Gaps closed and evidence bound together",
      "Certified by your named partner, in the room",
      "A verification bundle you can hand a client or reviewer",
    ],
    note: "Five, because one person delivers them.",
  },
  {
    key: "starter",
    name: "Starter",
    price: "$149",
    cadence: "/mo",
    tagline: "For a firm getting its first agents documented.",
    cta: { label: "Apply for the pilot", href: "/pilot", variant: "outline" },
    features: [
      "Full generation, gap review, evidence binding",
      "Certification with step-up re-auth",
      "Verification bundles, unlimited",
      "Staff acknowledgements, unlimited viewer seats",
    ],
  },
  {
    key: "growth",
    name: "Growth",
    price: "$399",
    cadence: "/mo",
    tagline: "For a firm running its full active agent fleet.",
    cta: { label: "Apply for the pilot", href: "/pilot" },
    recommended: true,
    features: [
      "Everything in Starter",
      "Sized for the 3–12 agents most firms in this range run",
      "More reviewer seats",
      "Priority on new archetype templates",
    ],
  },
  {
    key: "pro",
    name: "Pro",
    price: "$899",
    cadence: "/mo",
    tagline: "Coming later — not actively sold.",
    cta: { label: "Coming later", href: "/pricing", variant: "outline" },
    comingLater: true,
    features: [
      "Everything in Growth",
      "SSO",
      "SIEM export",
      "Shadow-agent discovery",
      "Automated evidence ingestion",
      "Support SLA",
    ],
  },
];

function TierCard({ tier }: { tier: Tier }) {
  return (
    <Card className={tier.recommended ? "ring-2 ring-foreground/60" : undefined}>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">{tier.name}</CardTitle>
          {tier.recommended && <Badge>Recommended</Badge>}
          {tier.comingLater && <Badge variant="outline">Coming later</Badge>}
        </div>
        <div className="mt-1 flex items-baseline gap-1">
          <span className="font-heading text-2xl font-semibold">{tier.price}</span>
          {tier.cadence && <span className="text-sm text-muted-foreground">{tier.cadence}</span>}
        </div>
        <CardDescription>{tier.tagline}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 px-4">
        <ul className="flex flex-col gap-2">
          {tier.features.map((f) => (
            <li key={f} className="flex gap-2 text-sm text-muted-foreground">
              <Check className="mt-0.5 size-3.5 shrink-0 text-foreground" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
        {tier.note && <p className="mt-3 text-xs font-medium text-foreground">{tier.note}</p>}
      </CardContent>
      <CardFooter className="px-4 pb-4">
        {tier.comingLater ? (
          <Button variant="outline" className="w-full" disabled>
            {tier.cta.label}
          </Button>
        ) : (
          <Button asChild variant={tier.cta.variant ?? "default"} className="w-full">
            <Link href={tier.cta.href}>{tier.cta.label}</Link>
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}

export default function PricingPage() {
  return (
    <>
      <PageHero
        eyebrow="Pricing"
        title="Five plans, one rule: trust is never metered."
        description="Sandbox to Growth cover how firms actually adopt this — try it free, get provisioned by hand, do the pilot with us, then subscribe at the size that fits your agent count."
      />

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TIERS.map((t) => (
            <TierCard key={t.key} tier={t} />
          ))}
        </div>
      </section>

      <section className="border-t border-border bg-muted/30">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          <h2 className="font-heading text-xl font-semibold tracking-tight">How metering actually works</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div className="flex gap-3">
              <Minus className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="font-medium text-foreground">Trust primitives are never metered</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Generation, gap review, evidence binding, certification, the ledger, and
                  verification bundles are not priced levers. You do not pay more to certify
                  correctly or export what you already have.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <Minus className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="font-medium text-foreground">Only scale is metered</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Plans differ by the number of agents under management and reviewer seats —
                  Reviewer is the one seat-metered role. Owner, Admin, Editor, Viewer, and external
                  Auditor grants are not metered.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <Minus className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="font-medium text-foreground">No cliffs on history</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Every certified version, snapshot, and audit event you have ever produced stays
                  fully readable and exportable, no matter which plan you are on now.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <Minus className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="font-medium text-foreground">Downgrade never destroys data</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Plan limits gate creation of the next record only. Nothing anywhere filters,
                  truncates, or hides existing rows because your plan changed.
                </p>
              </div>
            </div>
          </div>
          <p className="mt-8 text-sm text-muted-foreground">
            Pro is listed for transparency about direction, not because it is for sale yet. It
            depends on SSO, SIEM export, shadow-agent discovery, automated evidence ingestion, and a
            support SLA — none of which exist yet. We would rather say that plainly than sell it
            early.
          </p>
        </div>
      </section>
    </>
  );
}
