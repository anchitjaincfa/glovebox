/**
 * Programmatic read of the audit trail — the JSON/CSV twin of
 * /app/[org]/audit. Org-scoped via a required `?org=<slug>` query param
 * (this route lives outside the /app/[org]/... UI tree). Same authz as the
 * page: authorize(ctx, "audit.read") — viewer role is denied by policy.ts.
 */
import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { auditEvents, users } from "@/db/schema";
import { authorize } from "@/lib/policy";
import { resolveApiOrgContext } from "./_lib";

export const runtime = "nodejs";

const DEFAULT_LIMIT = 150;
const MAX_LIMIT = 500;

function csvEscape(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const CSV_COLUMNS = [
  "createdAt",
  "requestId",
  "actorName",
  "actorEmail",
  "actorRole",
  "action",
  "resourceType",
  "resourceId",
  "decision",
  "denyReason",
  "policyRule",
  "route",
  "method",
  "statusCode",
  "snapshotSeq",
] as const;

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const ctx = await resolveApiOrgContext(sp.get("org"));
  if (!ctx) {
    return NextResponse.json({ error: "Not signed in, org not found, or not an active member of this organization." }, { status: 401 });
  }

  const authResult = await authorize(ctx, "audit.read");
  if (authResult.decision === "deny") {
    return NextResponse.json({ error: "Not authorized.", rule: authResult.rule }, { status: 403 });
  }

  const conditions: SQL[] = [eq(auditEvents.orgId, ctx.org.id)];

  const decision = sp.get("decision");
  if (decision === "allow" || decision === "deny") conditions.push(eq(auditEvents.decision, decision));

  const action = sp.get("action");
  if (action?.trim()) conditions.push(ilike(auditEvents.action, `%${action.trim()}%`));

  const actor = sp.get("actor");
  if (actor?.trim()) {
    const needle = `%${actor.trim()}%`;
    const actorMatch = or(ilike(users.name, needle), ilike(users.email, needle), ilike(auditEvents.actorRole, needle));
    if (actorMatch) conditions.push(actorMatch);
  }

  const from = sp.get("from");
  if (from) {
    const d = new Date(`${from}T00:00:00.000Z`);
    if (!Number.isNaN(d.getTime())) conditions.push(gte(auditEvents.createdAt, d));
  }

  const to = sp.get("to");
  if (to) {
    const d = new Date(`${to}T23:59:59.999Z`);
    if (!Number.isNaN(d.getTime())) conditions.push(lte(auditEvents.createdAt, d));
  }

  const limit = Math.min(MAX_LIMIT, Math.max(1, Number(sp.get("limit")) || DEFAULT_LIMIT));

  let rows: {
    id: string;
    requestId: string;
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
    snapshotSeq: number | null;
    createdAt: Date;
  }[] = [];

  try {
    rows = await db
      .select({
        id: auditEvents.id,
        requestId: auditEvents.requestId,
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
        snapshotSeq: auditEvents.snapshotSeq,
        createdAt: auditEvents.createdAt,
      })
      .from(auditEvents)
      .leftJoin(users, eq(users.id, auditEvents.actorUserId))
      .where(and(...conditions))
      .orderBy(desc(auditEvents.createdAt), desc(auditEvents.id))
      .limit(limit);
  } catch (err) {
    console.error("[api/audit] query failed", err);
    return NextResponse.json({ error: "Failed to query audit events." }, { status: 500 });
  }

  const serialized = rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));

  if (sp.get("format") === "csv") {
    const lines = [CSV_COLUMNS.join(",")];
    for (const r of serialized) {
      lines.push(CSV_COLUMNS.map((c) => csvEscape((r as Record<string, unknown>)[c])).join(","));
    }
    return new NextResponse(lines.join("\n"), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="audit-${ctx.org.slug}.csv"`,
      },
    });
  }

  return NextResponse.json({ org: ctx.org.slug, count: serialized.length, events: serialized });
}
