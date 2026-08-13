/**
 * Programmatic read of one request's full audit timeline, with the ledger
 * fact resolved server-side exactly as the /audit/request/[requestId] page
 * shows it. Powers the "download raw JSON" affordance on that page and any
 * third-party tooling that wants to verify a decision offline.
 */
import { NextResponse, type NextRequest } from "next/server";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { auditEvents, snapshots, users } from "@/db/schema";
import { authorize } from "@/lib/policy";
import { resolveApiOrgContext } from "../../_lib";

export const runtime = "nodejs";

export async function GET(req: NextRequest, { params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  const ctx = await resolveApiOrgContext(req.nextUrl.searchParams.get("org"));
  if (!ctx) {
    return NextResponse.json({ error: "Not signed in, org not found, or not an active member of this organization." }, { status: 401 });
  }

  const authResult = await authorize(ctx, "audit.read", { id: requestId });
  if (authResult.decision === "deny") {
    return NextResponse.json({ error: "Not authorized.", rule: authResult.rule }, { status: 403 });
  }

  let events: {
    id: string;
    requestId: string;
    actorUserId: string | null;
    actorRole: string | null;
    actorName: string | null;
    actorEmail: string | null;
    action: string;
    resourceType: string | null;
    resourceId: string | null;
    decision: "allow" | "deny";
    denyReason: string | null;
    policyRule: string | null;
    route: string | null;
    method: string | null;
    statusCode: number | null;
    latencyMs: number | null;
    ip: string | null;
    userAgent: string | null;
    snapshotSeq: number | null;
    createdAt: Date;
  }[] = [];

  try {
    events = await db
      .select({
        id: auditEvents.id,
        requestId: auditEvents.requestId,
        actorUserId: auditEvents.actorUserId,
        actorRole: auditEvents.actorRole,
        actorName: users.name,
        actorEmail: users.email,
        action: auditEvents.action,
        resourceType: auditEvents.resourceType,
        resourceId: auditEvents.resourceId,
        decision: auditEvents.decision,
        denyReason: auditEvents.denyReason,
        policyRule: auditEvents.policyRule,
        route: auditEvents.route,
        method: auditEvents.method,
        statusCode: auditEvents.statusCode,
        latencyMs: auditEvents.latencyMs,
        ip: auditEvents.ip,
        userAgent: auditEvents.userAgent,
        snapshotSeq: auditEvents.snapshotSeq,
        createdAt: auditEvents.createdAt,
      })
      .from(auditEvents)
      .leftJoin(users, eq(users.id, auditEvents.actorUserId))
      .where(and(eq(auditEvents.requestId, requestId), or(eq(auditEvents.orgId, ctx.org.id), isNull(auditEvents.orgId))))
      .orderBy(asc(auditEvents.createdAt), asc(auditEvents.id));
  } catch (err) {
    console.error("[api/audit/request] query failed", err);
    return NextResponse.json({ error: "Failed to query audit events." }, { status: 500 });
  }

  const seqs = Array.from(new Set(events.map((e) => e.snapshotSeq).filter((s): s is number => s != null)));
  let snapshotsBySeq = new Map<number, typeof snapshots.$inferSelect>();
  if (seqs.length > 0) {
    try {
      const snapRows = await db
        .select()
        .from(snapshots)
        .where(and(eq(snapshots.orgId, ctx.org.id), inArray(snapshots.seq, seqs)));
      snapshotsBySeq = new Map(snapRows.map((s) => [s.seq, s]));
    } catch (err) {
      console.error("[api/audit/request] failed to resolve ledger snapshots", err);
    }
  }

  const out = events.map((e) => {
    const ledger =
      e.decision === "deny"
        ? { written: false as const, reason: "denied actions never reach the ledger" }
        : e.snapshotSeq != null
          ? snapshotsBySeq.has(e.snapshotSeq)
            ? { written: true as const, snapshot: snapshotsBySeq.get(e.snapshotSeq) }
            : { written: false as const, reason: `snapshot #${e.snapshotSeq} referenced but not found in this org's chain` }
          : { written: false as const, reason: "no ledger snapshot is associated with this event" };

    return { ...e, createdAt: e.createdAt.toISOString(), ledger };
  });

  return NextResponse.json({ org: ctx.org.slug, requestId, count: out.length, events: out });
}
