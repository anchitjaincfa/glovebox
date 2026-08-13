import { format } from "date-fns";
import { and, desc, eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { auditEvents, users } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { AccessDenied } from "./_components/AccessDenied";
import { AuditFilters } from "./_components/AuditFilters";
import { ClickableRow } from "./_components/ClickableRow";
import { DecisionBadge } from "./_components/DecisionBadge";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 150;

interface AuditSearchParams {
  decision?: string;
  action?: string;
  actor?: string;
  from?: string;
  to?: string;
}

export default async function AuditListPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<AuditSearchParams>;
}) {
  const { org: orgSlug } = await params;
  const sp = await searchParams;
  const ctx = await getSessionAndOrg(orgSlug);

  const auth = await authorize(ctx, "audit.read");
  if (auth.decision === "deny") {
    return <AccessDenied action="view the audit trail" rule={auth.rule} />;
  }

  const conditions: SQL[] = [eq(auditEvents.orgId, ctx.org.id)];

  if (sp.decision === "allow" || sp.decision === "deny") {
    conditions.push(eq(auditEvents.decision, sp.decision));
  }
  if (sp.action?.trim()) {
    conditions.push(ilike(auditEvents.action, `%${sp.action.trim()}%`));
  }
  if (sp.actor?.trim()) {
    const needle = `%${sp.actor.trim()}%`;
    const actorMatch = or(ilike(users.name, needle), ilike(users.email, needle), ilike(auditEvents.actorRole, needle));
    if (actorMatch) conditions.push(actorMatch);
  }
  if (sp.from) {
    const d = new Date(`${sp.from}T00:00:00.000Z`);
    if (!Number.isNaN(d.getTime())) conditions.push(gte(auditEvents.createdAt, d));
  }
  if (sp.to) {
    const d = new Date(`${sp.to}T23:59:59.999Z`);
    if (!Number.isNaN(d.getTime())) conditions.push(lte(auditEvents.createdAt, d));
  }

  let rows: {
    id: string;
    requestId: string;
    action: string;
    resourceType: string | null;
    resourceId: string | null;
    decision: "allow" | "deny";
    policyRule: string | null;
    actorRole: string | null;
    actorName: string | null;
    actorEmail: string | null;
    createdAt: Date;
  }[] = [];
  let queryFailed = false;

  try {
    rows = await db
      .select({
        id: auditEvents.id,
        requestId: auditEvents.requestId,
        action: auditEvents.action,
        resourceType: auditEvents.resourceType,
        resourceId: auditEvents.resourceId,
        decision: auditEvents.decision,
        policyRule: auditEvents.policyRule,
        actorRole: auditEvents.actorRole,
        actorName: users.name,
        actorEmail: users.email,
        createdAt: auditEvents.createdAt,
      })
      .from(auditEvents)
      .leftJoin(users, eq(users.id, auditEvents.actorUserId))
      .where(and(...conditions))
      .orderBy(desc(auditEvents.createdAt), desc(auditEvents.id))
      .limit(PAGE_SIZE);
  } catch (err) {
    console.error("[audit] failed to list audit_events", err);
    queryFailed = true;
    rows = [];
  }

  const filtersActive = Boolean(sp.decision || sp.action || sp.actor || sp.from || sp.to);

  const exportParams = new URLSearchParams({ org: orgSlug, format: "csv" });
  if (sp.decision) exportParams.set("decision", sp.decision);
  if (sp.action) exportParams.set("action", sp.action);
  if (sp.actor) exportParams.set("actor", sp.actor);
  if (sp.from) exportParams.set("from", sp.from);
  if (sp.to) exportParams.set("to", sp.to);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Audit trail</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every authorization decision Glovebox made for {ctx.org.name} — allow and deny alike. Click a row to
            see the full request it belongs to, including whether it produced a ledger entry.
          </p>
        </div>
        <a
          href={`/api/audit?${exportParams.toString()}`}
          className="shrink-0 text-xs text-muted-foreground hover:text-foreground hover:underline"
        >
          Export CSV
        </a>
      </div>

      <AuditFilters orgSlug={orgSlug} values={sp} />

      {queryFailed ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">
            Couldn&apos;t load the audit trail right now. This can happen if the database hasn&apos;t finished
            migrating yet — try again shortly.
          </p>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">
            {filtersActive ? "No audit events match these filters." : "No audit events recorded for this organization yet."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>Decision</TableHead>
                <TableHead>Policy rule</TableHead>
                <TableHead>Request</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <ClickableRow key={r.id} href={`/app/${orgSlug}/audit/request/${r.requestId}`}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {format(r.createdAt, "MMM d, HH:mm:ss")}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-foreground">{r.actorName ?? r.actorEmail ?? "System"}</span>
                      {r.actorRole ? <span className="text-xs text-muted-foreground capitalize">{r.actorRole}</span> : null}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{r.action}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {r.resourceType ? (
                      <span>
                        {r.resourceType}
                        {r.resourceId ? <span className="text-xs">:{r.resourceId.slice(0, 8)}</span> : null}
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <DecisionBadge decision={r.decision} />
                  </TableCell>
                  <TableCell className="max-w-[240px] truncate font-mono text-xs text-muted-foreground" title={r.policyRule ?? undefined}>
                    {r.policyRule ?? "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{r.requestId.slice(0, 8)}</TableCell>
                </ClickableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {rows.length === PAGE_SIZE ? (
        <p className="text-xs text-muted-foreground">
          Showing the most recent {PAGE_SIZE} events matching these filters. Narrow the date range to see older ones.
        </p>
      ) : null}
    </div>
  );
}
