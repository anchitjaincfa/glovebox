import { formatDistanceToNow } from "date-fns";
import { desc, eq, gt, and } from "drizzle-orm";
import { ShieldCheck, KeyRound, Lock } from "lucide-react";
import { db } from "@/db";
import { sessions, stepUpChallenges } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { signOutAllSessionsAction } from "./actions";

export default async function SecuritySettingsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: orgSlug } = await params;
  const ctx = await getSessionAndOrg(orgSlug);
  await authorize(ctx, "security.read", {});

  const activeSessions = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.userId, ctx.user.id), gt(sessions.expires, new Date())));

  const canSeeStepUpHistory = ctx.role === "owner" || ctx.role === "admin";
  const stepUpHistory = canSeeStepUpHistory
    ? await db
        .select()
        .from(stepUpChallenges)
        .where(and(eq(stepUpChallenges.userId, ctx.user.id), eq(stepUpChallenges.orgId, ctx.org.id)))
        .orderBy(desc(stepUpChallenges.createdAt))
        .limit(5)
    : [];

  const signOutAllAction = signOutAllSessionsAction.bind(null, orgSlug);
  const now = new Date();

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Security</h1>
        <p className="text-sm text-muted-foreground">Your account&apos;s sessions and this firm&apos;s certification policy.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="size-4" /> Sessions
          </CardTitle>
          <CardDescription>
            {activeSessions.length} active session{activeSessions.length === 1 ? "" : "s"} for {ctx.user.email}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="flex flex-col gap-2 text-sm">
            {activeSessions.map((s) => (
              <li key={s.sessionToken} className="flex items-center justify-between rounded-md border px-3 py-2">
                <span className="text-muted-foreground">Signed-in session</span>
                <span className="text-xs text-muted-foreground">
                  expires {formatDistanceToNow(s.expires, { addSuffix: true })}
                </span>
              </li>
            ))}
          </ul>
          <form action={signOutAllAction}>
            <Button type="submit" variant="outline" size="sm">
              Sign out everywhere
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="size-4" /> Certification policy
          </CardTitle>
          <CardDescription>How Glovebox verifies the person signing a manual.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p className="text-muted-foreground">
            Only the <span className="font-medium text-foreground">Owner</span> and{" "}
            <span className="font-medium text-foreground">Admin</span> roles can certify a manual or approve an
            exception. Both require step-up re-authentication: a fresh 6-digit code, emailed at the moment of
            certification, valid for 10 minutes, plus a typed full-name attestation.
          </p>
          {canSeeStepUpHistory && stepUpHistory.length > 0 ? (
            <>
              <Separator />
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Recent step-up challenges</span>
                {stepUpHistory.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs">
                    <span className="capitalize">{c.purpose}</span>
                    <Badge variant={c.consumedAt ? "secondary" : "outline"}>
                      {c.consumedAt ? "verified" : c.expiresAt.getTime() < now.getTime() ? "expired" : "pending"}
                    </Badge>
                    <span className="text-muted-foreground">{formatDistanceToNow(c.createdAt, { addSuffix: true })}</span>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="size-4" /> Ledger signing
          </CardTitle>
          <CardDescription>Every certification, attestation, and acknowledgement is chained and signed.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
          <div className="flex items-center justify-between">
            <span>Signing key</span>
            <Badge variant="outline" className="font-mono">
              {ctx.org.signingKeyId}
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span>Sandbox / read-only</span>
            <Badge variant={ctx.org.isReadOnly ? "secondary" : "outline"}>{ctx.org.isReadOnly ? "Yes" : "No"}</Badge>
          </div>
          <p className="pt-1 text-xs">
            This makes the ledger tamper-evident under Glovebox&apos;s own key custody — not third-party notarization.
            See the audit trail under <span className="font-medium text-foreground">Audit</span> for the full,
            hash-chained history.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
