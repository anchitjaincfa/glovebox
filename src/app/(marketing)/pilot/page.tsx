import type { Metadata } from "next";
import { PageHero } from "@/components/marketing/page-hero";
import { PilotForm } from "@/components/marketing/pilot-form";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Apply for the pilot",
  description:
    "Five pilot slots, $2,500, founder-delivered. Five, because one person delivers them.",
};

export default function PilotPage() {
  return (
    <>
      <PageHero
        eyebrow="Pilot — $2,500 — 5 slots"
        title="Five slots. Because one person delivers them."
        description="The pilot is not a discounted subscription. It is your first agents' manuals generated, reviewed, and certified with you, in real time, by a founder — not handed off to onboarding."
      />

      <section className="mx-auto max-w-3xl px-4 pb-10 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="px-4 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">What you bring</p>
              <p className="mt-2">Your agent list, or a rough one. We work from what you have.</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="px-4 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">What we do together</p>
              <p className="mt-2">
                Intake, risk tiering, draft generation, gap closing, evidence binding, and
                certification &mdash; the full spine, once, with you.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="px-4 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">What you leave with</p>
              <p className="mt-2">
                Certified manuals, a verification bundle per agent, and an account sized to your
                actual fleet going forward.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="border-t border-border bg-muted/30">
        <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
          <PilotForm />
        </div>
      </section>
    </>
  );
}
