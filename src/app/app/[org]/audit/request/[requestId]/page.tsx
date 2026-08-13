import Link from "next/link";
import { format } from "date-fns";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { auditEvents, snapshots, users } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { AccessDenied } from "../../_components/AccessDenied";
import { DecisionBadge } from "../../_components/DecisionBadge";

export const dynamic = "force-dynamic";

interface AuditEventRow {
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
}

function Fact({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</span>
      <span className={mono ? "font-mono text-sm break-all" : "text-sm text-foreground"}>{value}</span>
    </div>
  );
}

export default async function AuditRequestDetailPage({
  params,
}: {
  params: Promise<{ org: string; requestId: string }>;
}) {
  const { org: orgSlug, requestId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  // Fetch first, authorize second: this specific query is already safely
  // org-scoped (a guessed request id from another tenant can't resolve), and
  // we need to know WHO the request's actor was before we can apply the
  // "a viewer may see their own denial" carve-out below. Nothing here is
  // rendered until authorize() clears it.
  let events: AuditEventRow[] = [];
  let queryFailed = false;
  try {
    events = (await db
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
      // requestId is the correlation key; scope to this org (or the rare
      // pre-org event) so a guessed id from another tenant never resolves.
      .where(and(eq(auditEvents.requestId, requestId), or(eq(auditEvents.orgId, ctx.org.id), isNull(auditEvents.orgId))))
      .orderBy(asc(auditEvents.createdAt), asc(auditEvents.id))) as AuditEventRow[];
  } catch (err) {
    console.error("[audit] failed to load request detail", err);
    queryFailed = true;
  }

  // A request is "the current user's own" only if every event on it was
  // performed by them — a request that also touched another actor's action
  // doesn't qualify for the self-view carve-out.
  const soleActorId = events.length > 0 && events.every((e) => e.actorUserId === events[0].actorUserId) ? events[0].actorUserId : null;

  const auth = await authorize(ctx, "audit.read", { id: requestId, ownerUserId: soleActorId });
  if (auth.decision === "deny") {
    return <AccessDenied action="view the audit trail" rule={auth.rule} />;
  }

  let snapshotBySeq = new Map<number, typeof snapshots.$inferSelect>();
  const seqs = Array.from(new Set(events.map((e) => e.snapshotSeq).filter((s): s is number => s != null)));
  if (seqs.length > 0) {
    try {
      const snapRows = await db
        .select()
        .from(snapshots)
        .where(and(eq(snapshots.orgId, ctx.org.id), inArray(snapshots.seq, seqs)));
      snapshotBySeq = new Map(snapRows.map((s) => [s.seq, s]));
    } catch (err) {
      console.error("[audit] failed to resolve ledger snapshots for request", err);
    }
  }

  const overallDenied = events.some((e) => e.decision === "deny");

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8">
      <div>
        <div className="flex items-center justify-between gap-3">
          <Link href={`/app/${orgSlug}/audit`} className="text-xs text-muted-foreground hover:text-foreground hover:underline">
            ← Audit trail
          </Link>
          {events.length > 0 ? (
            <a
              href={`/api/audit/request/${requestId}?org=${orgSlug}`}
              className="text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              Download raw JSON
            </a>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold text-foreground">Request detail</h1>
          {events.length > 0 ? (
            <Badge variant={overallDenied ? "destructive" : "default"}>
              {overallDenied ? "Contains a denial" : "All decisions allowed"}
            </Badge>
          ) : null}
        </div>
        <p className="mt-1 font-mono text-xs break-all text-muted-foreground">request id: {requestId}</p>
      </div>

      {queryFailed ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">
            Couldn&apos;t load this request&apos;s audit events right now — try again shortly.
          </p>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No audit events found for this request id in {ctx.org.name}. It may belong to another organization, or
            the id may be mistyped.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {events.length} authorization {events.length === 1 ? "decision" : "decisions"} were made while handling
            this request, in order.
          </p>
          {events.map((e, i) => {
            const snapshot = e.snapshotSeq != null ? snapshotBySeq.get(e.snapshotSeq) : undefined;
            return (
              <Card key={e.id}>
                <CardHeader className="flex flex-row items-center justify-between gap-3 border-b pb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-medium text-muted-foreground">
                      {i + 1}
                    </span>
                    <span className="font-mono text-sm font-medium text-foreground">{e.action}</span>
                  </div>
                  <DecisionBadge decision={e.decision} className="text-sm" />
                </CardHeader>
                <CardContent className="flex flex-col gap-4 pt-4">
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                    <Fact
                      label="Actor"
                      value={
                        <span className="flex items-center gap-1.5">
                          {e.actorName ?? e.actorEmail ?? "System / unauthenticated"}
                          {e.actorRole ? (
                            <Badge variant="outline" className="capitalize">
                              {e.actorRole}
                            </Badge>
                          ) : null}
                        </span>
                      }
                    />
                    <Fact
                      label="Resource"
                      value={
                        e.resourceType
                          ? `${e.resourceType}${e.resourceId ? ` · ${e.resourceId}` : ""}`
                          : "—"
                      }
                      mono={Boolean(e.resourceType)}
                    />
                    <Fact label="Timestamp" value={format(e.createdAt, "MMM d, yyyy 'at' HH:mm:ss.SSS")} />
                    <Fact label="Route" value={e.route ?? "—"} mono />
                    <Fact label="Method" value={e.method ?? "—"} mono />
                    <Fact
                      label="Status code"
                      value={e.statusCode ?? "—"}
                      mono
                    />
                  </div>

                  <div>
                    <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      Policy rule
                    </span>
                    <div className="mt-1 w-fit rounded-md bg-muted px-2.5 py-1.5 font-mono text-sm break-all text-foreground">
                      {e.policyRule ?? "no rule recorded"}
                    </div>
                    {e.decision === "deny" && e.denyReason ? (
                      <p className="mt-1 text-xs text-muted-foreground">Deny reason: {e.denyReason}</p>
                    ) : null}
                  </div>

                  <Separator />

                  {e.decision === "deny" ? (
                    <div className="rounded-lg border border-dashed border-destructive/40 bg-destructive/5 px-3 py-2.5 text-sm">
                      <span className="font-medium text-destructive">No ledger entry was written.</span>{" "}
                      <span className="text-muted-foreground">
                        Denied actions never reach the hash-chained ledger — nothing was appended to{" "}
                        <code className="font-mono text-xs">snapshots</code> as a result of this decision.
                      </span>
                    </div>
                  ) : e.snapshotSeq != null ? (
                    snapshot ? (
                      <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2.5 text-sm">
                        <span className="font-medium text-foreground">
                          Ledger entry written — seq #{snapshot.seq}
                        </span>
                        <div className="mt-1.5 grid gap-1 font-mono text-xs text-muted-foreground">
                          <div>event: {snapshot.eventType}</div>
                          <div className="break-all">chain hash: {snapshot.chainHash}</div>
                          <div className="break-all">signature: {snapshot.signature.slice(0, 32)}…</div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground">
                        This event references ledger snapshot #{e.snapshotSeq}, but it could not be found in this
                        organization&apos;s chain.
                      </div>
                    )
                  ) : (
                    <div className="rounded-lg border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground">
                      No ledger snapshot is associated with this event.
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
