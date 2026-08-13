import Link from "next/link";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { invites, memberships, orgs } from "@/db/schema";
import { newId } from "@/lib/ids";
import { sha256Hex } from "@/lib/crypto/hash";
import { getClientIp, getRequestId, getUserAgent, writeAudit } from "@/lib/audit";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  editor: "Editor",
  reviewer: "Reviewer",
  viewer: "Staff (viewer)",
  auditor: "Auditor",
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <Link href="/" className="text-lg font-semibold tracking-tight">
        Glovebox
      </Link>
      <Card className="w-full max-w-sm">{children}</Card>
    </main>
  );
}

export default async function InviteAcceptPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const tokenHash = sha256Hex(token);

  const invite = await db.query.invites.findFirst({ where: eq(invites.tokenHash, tokenHash) });

  if (!invite) {
    return (
      <Shell>
        <CardHeader>
          <CardTitle>Invite not found</CardTitle>
          <CardDescription>This invite link is invalid. Ask whoever invited you to send a new one.</CardDescription>
        </CardHeader>
      </Shell>
    );
  }

  if (invite.acceptedAt) {
    return (
      <Shell>
        <CardHeader>
          <CardTitle>Already accepted</CardTitle>
          <CardDescription>This invite has already been used. Sign in to continue.</CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild className="w-full">
            <Link href="/login">Sign in</Link>
          </Button>
        </CardFooter>
      </Shell>
    );
  }

  const now = new Date();
  if (invite.expiresAt.getTime() < now.getTime()) {
    return (
      <Shell>
        <CardHeader>
          <CardTitle>Invite expired</CardTitle>
          <CardDescription>This invite link has expired. Ask whoever invited you to send a new one.</CardDescription>
        </CardHeader>
      </Shell>
    );
  }

  const org = await db.query.orgs.findFirst({ where: eq(orgs.id, invite.orgId) });
  if (!org) {
    return (
      <Shell>
        <CardHeader>
          <CardTitle>Invite not found</CardTitle>
          <CardDescription>The firm this invite points to no longer exists.</CardDescription>
        </CardHeader>
      </Shell>
    );
  }

  const session = await auth();
  const roleLabel = ROLE_LABEL[invite.role] ?? invite.role;

  if (!session?.user?.id) {
    return (
      <Shell>
        <CardHeader>
          <CardTitle>Join {org.name}</CardTitle>
          <CardDescription>
            You&apos;ve been invited as <Badge variant="secondary">{roleLabel}</Badge>. Sign in with{" "}
            <span className="font-medium text-foreground">{invite.email}</span> to accept.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild className="w-full">
            <Link href={`/login?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`}>Sign in to accept</Link>
          </Button>
        </CardFooter>
      </Shell>
    );
  }

  const signedInEmail = (session.user.email ?? "").toLowerCase();
  const invitedEmail = invite.email.toLowerCase();

  if (signedInEmail !== invitedEmail) {
    return (
      <Shell>
        <CardHeader>
          <CardTitle>Wrong account</CardTitle>
          <CardDescription>
            This invite was sent to <span className="font-medium text-foreground">{invite.email}</span>, but
            you&apos;re signed in as {session.user.email}. Sign out and sign back in with the invited address to
            accept.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild variant="outline" className="w-full">
            <Link href={`/login?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`}>Switch account</Link>
          </Button>
        </CardFooter>
      </Shell>
    );
  }

  async function acceptInviteAction() {
    "use server";
    const session = await auth();
    if (!session?.user?.id) {
      redirect(`/login?callbackUrl=${encodeURIComponent(`/invite/${token}`)}`);
    }
    const userId = session.user.id;

    const fresh = await db.query.invites.findFirst({ where: eq(invites.tokenHash, tokenHash) });
    if (!fresh || fresh.acceptedAt || fresh.expiresAt.getTime() < Date.now()) {
      redirect(`/invite/${token}`);
    }
    if ((session.user.email ?? "").toLowerCase() !== fresh.email.toLowerCase()) {
      redirect(`/invite/${token}`);
    }

    const targetOrg = await db.query.orgs.findFirst({ where: eq(orgs.id, fresh.orgId) });
    if (!targetOrg) {
      redirect(`/invite/${token}`);
    }

    const existing = await db.query.memberships.findFirst({
      where: and(eq(memberships.orgId, fresh.orgId), eq(memberships.userId, userId)),
    });

    if (existing) {
      await db
        .update(memberships)
        .set({ role: fresh.role, status: "active", acceptedAt: new Date() })
        .where(eq(memberships.id, existing.id));
    } else {
      await db.insert(memberships).values({
        id: newId(),
        orgId: fresh.orgId,
        userId,
        role: fresh.role,
        status: "active",
        invitedBy: fresh.createdBy,
        acceptedAt: new Date(),
      });
    }

    await db.update(invites).set({ acceptedAt: new Date() }).where(eq(invites.id, fresh.id));

    const [requestId, ip, userAgent] = await Promise.all([getRequestId(), getClientIp(), getUserAgent()]);
    await writeAudit({
      orgId: fresh.orgId,
      requestId,
      actorUserId: userId,
      actorRole: fresh.role,
      action: "member.invite_accept",
      resourceType: "invite",
      resourceId: fresh.id,
      decision: "allow",
      policyRule: "invite.accepted",
      ip,
      userAgent,
    });

    redirect(`/app/${targetOrg.slug}/agents`);
  }

  return (
    <Shell>
      <CardHeader>
        <CardTitle>Join {org.name}</CardTitle>
        <CardDescription>
          You&apos;ve been invited as <Badge variant="secondary">{roleLabel}</Badge>. Accept to get access.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={acceptInviteAction}>
          <Button type="submit" className="w-full">
            Accept invite
          </Button>
        </form>
      </CardContent>
    </Shell>
  );
}
