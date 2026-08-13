/**
 * Daily cron (M10): notifies each firm's owners/admins about exceptions
 * (open or approved) expiring within the next 14 days, or already expired.
 * Wired into vercel.json's `crons` at 09:05 UTC (staggered after
 * review-due).
 *
 * Auth: Bearer CRON_SECRET, same contract as the other cron routes — see
 * review-due/route.ts for the rationale.
 */
import { NextResponse, type NextRequest } from "next/server";
import { and, eq, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { agents, exceptions, memberships, orgs, users } from "@/db/schema";
import { hasSentToday, sendEmail } from "@/lib/email";

export const runtime = "nodejs";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
const HORIZON_DAYS = 14;

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.warn("[cron:exception-expiry] CRON_SECRET is not set — allowing request without auth in this environment.");
    return true;
  }
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

function toUtcMidnight(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00Z`);
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const horizonStr = new Date(now.getTime() + HORIZON_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const dueExceptions = await db
    .select({
      exceptionId: exceptions.id,
      orgId: exceptions.orgId,
      title: exceptions.title,
      controlRef: exceptions.controlRef,
      expiresAt: exceptions.expiresAt,
      agentId: agents.id,
      agentName: agents.name,
      orgSlug: orgs.slug,
      orgName: orgs.name,
    })
    .from(exceptions)
    .innerJoin(agents, eq(agents.id, exceptions.agentId))
    .innerJoin(orgs, eq(orgs.id, exceptions.orgId))
    .where(and(inArray(exceptions.status, ["open", "approved"]), lte(exceptions.expiresAt, horizonStr)));

  let recipientCount = 0;
  let sent = 0;
  let queued = 0;
  let skippedDuplicate = 0;

  for (const ex of dueExceptions) {
    const recipients = await db
      .select({ email: users.email })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(
        and(eq(memberships.orgId, ex.orgId), eq(memberships.status, "active"), inArray(memberships.role, ["owner", "admin"]))
      );

    const expiresAtDate = toUtcMidnight(ex.expiresAt);
    const isExpired = expiresAtDate.getTime() < now.getTime();
    const daysUntilExpiry = Math.ceil((expiresAtDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
    const exceptionUrl = `${APP_URL}/app/${ex.orgSlug}/agents/${ex.agentId}`;

    for (const r of recipients) {
      if (!r.email) continue;
      recipientCount++;

      if (await hasSentToday("exception-expiring", ex.orgId, r.email)) {
        skippedDuplicate++;
        continue;
      }

      const result = await sendEmail({
        to: r.email,
        template: "exception-expiring",
        orgId: ex.orgId,
        subject: isExpired ? `Exception expired: ${ex.title}` : `Exception expiring soon: ${ex.title}`,
        payload: {
          orgName: ex.orgName,
          agentName: ex.agentName,
          exceptionTitle: ex.title,
          controlRef: ex.controlRef,
          exceptionUrl,
          expiresAt: ex.expiresAt,
          isExpired,
          daysUntilExpiry,
        },
      });

      if (result.status === "sent") sent++;
      else queued++;
    }
  }

  return NextResponse.json({
    ok: true,
    exceptionsChecked: dueExceptions.length,
    recipientCount,
    sent,
    queued,
    skippedDuplicate,
  });
}
