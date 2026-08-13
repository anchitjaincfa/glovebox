import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { memberships, orgs } from "@/db/schema";
import { newId } from "@/lib/ids";
import { getClientIp, getRequestId, getUserAgent, writeAudit } from "@/lib/audit";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
  return base || "firm";
}

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/app/onboarding");
  }

  async function createOrgAction(formData: FormData) {
    "use server";
    const session = await auth();
    if (!session?.user?.id) {
      redirect("/login?callbackUrl=/app/onboarding");
    }
    const userId = session.user.id;

    const name = String(formData.get("name") || "").trim();
    if (!name) {
      redirect("/app/onboarding?error=missing_name");
    }

    const base = slugify(name);
    let slug = base;
    let suffix = 1;
    while (await db.query.orgs.findFirst({ where: eq(orgs.slug, slug) })) {
      suffix += 1;
      slug = `${base}-${suffix}`;
    }

    const orgId = newId();
    const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);

    await db.insert(orgs).values({
      id: orgId,
      name,
      slug,
      kind: "firm",
      plan: "trial",
      trialEndsAt,
      createdBy: userId,
    });

    await db.insert(memberships).values({
      id: newId(),
      orgId,
      userId,
      role: "owner",
      status: "active",
      acceptedAt: new Date(),
    });

    const [requestId, ip, userAgent] = await Promise.all([getRequestId(), getClientIp(), getUserAgent()]);
    await writeAudit({
      orgId,
      requestId,
      actorUserId: userId,
      actorRole: "owner",
      action: "org.create",
      resourceType: "org",
      resourceId: orgId,
      decision: "allow",
      policyRule: "onboarding.first_org",
      ip,
      userAgent,
    });

    redirect(`/app/${slug}/agents`);
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <span className="text-lg font-semibold tracking-tight">Glovebox</span>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Set up your firm</CardTitle>
          <CardDescription>
            One firm, one workspace. You&apos;ll be the Owner — the only role that can certify a manual.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={createOrgAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">Firm name</Label>
              <Input id="name" name="name" placeholder="Harbor & Vance CPAs" required autoFocus />
            </div>
            <Button type="submit" className="w-full">
              Create firm
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
