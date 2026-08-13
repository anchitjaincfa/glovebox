/**
 * Daily cron (M10): notifies each trial org's owners/admins as
 * `trialEndsAt` approaches within 14 days, or has already passed. Wired
 * into vercel.json's `crons` at 09:10 UTC (staggered after the other two).
 *
 * Auth: Bearer CRON_SECRET, same contract as the other cron routes — see
 * review-due/route.ts for the rationale.
 */
import { NextResponse, type NextRequest } from "next/server";
import { and, eq, inArray, isNotNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { memberships, orgs, users } from "@/db/schema";
import { hasSentToday, sendEmail } from "@/lib/email";

export const runtime = "nodejs";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
const HORIZON_DAYS = 14;

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.warn("[cron:trial-expiry] CRON_SECRET is not set — allowing request without auth in this environment.");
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

  const expiringOrgs = await db
    .select({ id: orgs.id, slug: orgs.slug, name: orgs.name, trialEndsAt: orgs.trialEndsAt })
    .from(orgs)
    .where(and(eq(orgs.plan, "trial"), isNotNull(orgs.trialEndsAt), lte(orgs.trialEndsAt, horizon)));

  let recipientCount = 0;
  let sent = 0;
  let queued = 0;
  let skippedDuplicate = 0;

  for (const org of expiringOrgs) {
    if (!org.trialEndsAt) continue;

    const recipients = await db
      .select({ email: users.email })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(
        and(eq(memberships.orgId, org.id), eq(memberships.status, "active"), inArray(memberships.role, ["owner", "admin"]))
      );

    const isExpired = org.trialEndsAt.getTime() < now.getTime();
    const daysUntilExpiry = Math.ceil((org.trialEndsAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
    const upgradeUrl = `${APP_URL}/app/${org.slug}/settings`;

    for (const r of recipients) {
      if (!r.email) continue;
      recipientCount++;

      if (await hasSentToday("trial-expiring", org.id, r.email)) {
        skippedDuplicate++;
        continue;
      }

      const result = await sendEmail({
        to: r.email,
        template: "trial-expiring",
        orgId: org.id,
        subject: isExpired ? `Your Glovebox trial has ended — ${org.name}` : `Your Glovebox trial is ending soon — ${org.name}`,
        payload: {
          orgName: org.name,
          trialEndsAt: org.trialEndsAt.toISOString(),
          isExpired,
          daysUntilExpiry,
          upgradeUrl,
        },
      });

      if (result.status === "sent") sent++;
      else queued++;
    }
  }

  return NextResponse.json({
    ok: true,
    orgsChecked: expiringOrgs.length,
    recipientCount,
    sent,
    queued,
    skippedDuplicate,
  });
}
