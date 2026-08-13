/**
 * Daily cron (M10): notifies each firm's owners/admins about manual
 * versions whose review is due within the next 14 days or already overdue.
 * Wired into vercel.json's `crons` at 09:00 UTC.
 *
 * Auth: Bearer CRON_SECRET. If CRON_SECRET is unset (local/dev), the
 * request is allowed through with a loud console warning rather than
 * rejected — never crash local dev over a missing secret.
 */
import { NextResponse, type NextRequest } from "next/server";
import { and, eq, inArray, isNotNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { agents, manualVersions, manuals, memberships, orgs, users } from "@/db/schema";
import { hasSentToday, sendEmail } from "@/lib/email";

export const runtime = "nodejs";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
const HORIZON_DAYS = 14;

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.warn("[cron:review-due] CRON_SECRET is not set — allowing request without auth in this environment.");
    return true;
  }
  return req.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const horizon = new Date(now.getTime() + HORIZON_DAYS * 24 * 60 * 60 * 1000);

  const dueVersions = await db
    .select({
      versionId: manualVersions.id,
      orgId: manualVersions.orgId,
      reviewDueAt: manualVersions.reviewDueAt,
      agentId: agents.id,
      agentName: agents.name,
      orgSlug: orgs.slug,
      orgName: orgs.name,
    })
    .from(manualVersions)
    .innerJoin(manuals, eq(manuals.id, manualVersions.manualId))
    .innerJoin(agents, eq(agents.id, manuals.agentId))
    .innerJoin(orgs, eq(orgs.id, manualVersions.orgId))
    .where(
      and(
        eq(manualVersions.status, "certified"),
        isNotNull(manualVersions.reviewDueAt),
        lte(manualVersions.reviewDueAt, horizon)
      )
    );

  let recipientCount = 0;
  let sent = 0;
  let queued = 0;
  let skippedDuplicate = 0;

  for (const v of dueVersions) {
    if (!v.reviewDueAt) continue;

    const recipients = await db
      .select({ email: users.email })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(
        and(eq(memberships.orgId, v.orgId), eq(memberships.status, "active"), inArray(memberships.role, ["owner", "admin"]))
      );

    const isOverdue = v.reviewDueAt.getTime() < now.getTime();
    const daysUntilDue = Math.ceil((v.reviewDueAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
    const manualUrl = `${APP_URL}/app/${v.orgSlug}/agents/${v.agentId}`;

    for (const r of recipients) {
      if (!r.email) continue;
      recipientCount++;

      if (await hasSentToday("review-due", v.orgId, r.email)) {
        skippedDuplicate++;
        continue;
      }

      const result = await sendEmail({
        to: r.email,
        template: "review-due",
        orgId: v.orgId,
        subject: isOverdue ? `Review overdue: ${v.agentName}` : `Review due soon: ${v.agentName}`,
        payload: {
          orgName: v.orgName,
          agentName: v.agentName,
          manualUrl,
          reviewDueAt: v.reviewDueAt.toISOString(),
          isOverdue,
          daysUntilDue,
        },
      });

      if (result.status === "sent") sent++;
      else queued++;
    }
  }

  return NextResponse.json({
    ok: true,
    versionsChecked: dueVersions.length,
    recipientCount,
    sent,
    queued,
    skippedDuplicate,
  });
}
