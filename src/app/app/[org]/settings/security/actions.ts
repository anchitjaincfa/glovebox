"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { getClientIp, getRequestId, getUserAgent, writeAudit } from "@/lib/audit";

/**
 * Revokes every database session for the signed-in user — including the
 * one making this request — and sends them back to /login. Auth.js's
 * database session strategy doesn't expose the current session's token to
 * the session object, so "sign out everywhere" (rather than "sign out of
 * other devices") is the honest, unambiguous action to offer here.
 */
export async function signOutAllSessionsAction(orgSlug: string): Promise<void> {
  const ctx = await getSessionAndOrg(orgSlug);

  await db.delete(sessions).where(eq(sessions.userId, ctx.user.id));

  const [requestId, ip, userAgent] = await Promise.all([getRequestId(), getClientIp(), getUserAgent()]);
  await writeAudit({
    orgId: ctx.org.id,
    requestId,
    actorUserId: ctx.user.id,
    actorRole: ctx.role,
    action: "security.sign_out_all_sessions",
    resourceType: "user",
    resourceId: ctx.user.id,
    decision: "allow",
    policyRule: "self.security",
    ip,
    userAgent,
  });

  redirect("/login");
}
