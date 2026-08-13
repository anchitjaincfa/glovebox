/**
 * Step-up re-authentication endpoint used by the certification flow (M5)
 * and any future attestation flow. Two actions, both POST:
 *
 *   { action: "issue",  orgSlug, purpose: "certify" | "attest" }
 *   { action: "verify", orgSlug, purpose: "certify" | "attest", code }
 *
 * Only owner/admin members can issue or verify a step-up challenge — those
 * are the only roles the policy engine lets certify or approve anything.
 * Every call writes an audit_events row via writeAudit, independent of
 * policy.authorize() (this route runs before an OrgContext exists, so it
 * writes audit rows directly with the same shape authorize() would).
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { memberships, orgs } from "@/db/schema";
import { consumeStepUp, issueStepUp } from "@/lib/step-up";
import { getClientIp, getRequestId, getUserAgent, writeAudit } from "@/lib/audit";

export const runtime = "nodejs";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("issue"), orgSlug: z.string().min(1), purpose: z.enum(["certify", "attest"]) }),
  z.object({
    action: z.literal("verify"),
    orgSlug: z.string().min(1),
    purpose: z.enum(["certify", "attest"]),
    code: z.string().min(4).max(8),
  }),
]);

export async function POST(req: Request) {
  const requestId = await getRequestId();
  const responseHeaders = { "x-glovebox-request-id": requestId };

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: responseHeaders });
  }
  const userId = session.user.id;

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: responseHeaders });
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400, headers: responseHeaders });
  }
  const body = parsed.data;

  const org = await db.query.orgs.findFirst({ where: eq(orgs.slug, body.orgSlug) });
  if (!org) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers: responseHeaders });
  }

  const membership = await db.query.memberships.findFirst({
    where: and(eq(memberships.orgId, org.id), eq(memberships.userId, userId)),
  });

  const [ip, userAgent] = await Promise.all([getClientIp(), getUserAgent()]);

  const denyAndAudit = async (action: string, rule: string) => {
    await writeAudit({
      orgId: org.id,
      requestId,
      actorUserId: userId,
      actorRole: membership?.role ?? null,
      action,
      resourceType: "step_up",
      decision: "deny",
      denyReason: rule,
      policyRule: rule,
      ip,
      userAgent,
    });
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: responseHeaders });
  };

  const action = `step_up.${body.action}`;

  if (!membership || membership.status !== "active") {
    return denyAndAudit(action, "role.step_up.not_a_member");
  }
  if (membership.role !== "owner" && membership.role !== "admin") {
    return denyAndAudit(action, "role.step_up.owner_admin_only");
  }

  if (body.action === "issue") {
    const { expiresAt } = await issueStepUp(userId, org.id, body.purpose, {
      email: session.user.email,
      ip,
    });
    await writeAudit({
      orgId: org.id,
      requestId,
      actorUserId: userId,
      actorRole: membership.role,
      action,
      resourceType: "step_up",
      decision: "allow",
      policyRule: "role.step_up.owner_admin",
      ip,
      userAgent,
    });
    return NextResponse.json({ ok: true, expiresAt }, { headers: responseHeaders });
  }

  const result = await consumeStepUp(userId, org.id, body.purpose, body.code);
  await writeAudit({
    orgId: org.id,
    requestId,
    actorUserId: userId,
    actorRole: membership.role,
    action,
    resourceType: "step_up",
    decision: result.ok ? "allow" : "deny",
    denyReason: result.ok ? null : result.reason,
    policyRule: result.ok ? "role.step_up.verified" : "step_up.invalid_or_expired",
    ip,
    userAgent,
  });

  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.reason }, { status: 400, headers: responseHeaders });
  }
  return NextResponse.json({ ok: true }, { headers: responseHeaders });
}
