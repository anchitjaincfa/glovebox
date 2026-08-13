import Link from "next/link";
import { format, differenceInCalendarDays, parseISO } from "date-fns";
import { and, eq, inArray, isNotNull, lt } from "drizzle-orm";
import { db } from "@/db";
import { agents, manuals, manualVersions, exceptions, claims, memberships, acknowledgements } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AccessDenied } from "../../audit/_components/AccessDenied";
import { TierCoverageChart, StatusBreakdownChart, type TierCoverageDatum, type StatusDatum } from "./_components/charts";

export const dynamic = "force-dynamic";

const TIERS = [1, 2, 3] as const;
const EXPIRING_WINDOW_DAYS = 14;

function StatTile({
  label,
  value,
  hint,
  tone = "neutral",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: "neutral" | "warn";
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className={`text-2xl ${tone === "warn" ? "text-destructive" : ""}`}>{value}</CardTitle>
      </CardHeader>
      {hint ? (
        <CardContent>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </CardContent>
      ) : null}
    </Card>
  );
}

export default async function ReadinessDashboardPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: orgSlug } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const auth = await authorize(ctx, "readiness.read");
  if (auth.decision === "deny") {
    return <AccessDenied action="view the readiness dashboard" rule={auth.rule} />;
  }

  const orgId = ctx.org.id;
  const now = new Date();

  // ---- agents by tier + status (drives coverage chart + uncertified count) ----
  let agentRows: { id: string; riskTier: number; status: string }[] = [];
  try {
    agentRows = await db.select({ id: agents.id, riskTier: agents.riskTier, status: agents.status }).from(agents).where(eq(agents.orgId, orgId));
  } catch (err) {
    console.error("[readiness] failed to load agents", err);
  }

  const activeAgents = agentRows.filter((a) => a.status !== "retired");
  const certifiedCount = activeAgents.filter((a) => a.status === "certified").length;
  const uncertifiedCount = activeAgents.length - certifiedCount;

  const tierCoverage: TierCoverageDatum[] = TIERS.map((tier) => {
    const inTier = activeAgents.filter((a) => a.riskTier === tier);
    const certified = inTier.filter((a) => a.status === "certified").length;
    return { tier: `Tier ${tier}`, certified, remaining: inTier.length - certified };
  });

  const statusCounts = { draft: 0, certified: 0, suspended: 0, retired: 0 } as Record<string, number>;
  for (const a of agentRows) statusCounts[a.status] = (statusCounts[a.status] ?? 0) + 1;
  const statusData: StatusDatum[] = [
    { status: "Certified", count: statusCounts.certified, color: "var(--color-foreground)" },
    { status: "Draft", count: statusCounts.draft, color: "var(--color-chart-2)" },
    { status: "Suspended", count: statusCounts.suspended, color: "var(--color-destructive)" },
    { status: "Retired", count: statusCounts.retired, color: "var(--color-chart-1)" },
  ];

  // ---- overdue reviews: certified current versions whose reviewDueAt has passed ----
  const overdueReviews: { agentId: string; agentName: string; reviewDueAt: Date | null; versionNo: number }[] = [];
  try {
    const manualRows = await db
      .select({ agentId: manuals.agentId, currentVersionId: manuals.currentVersionId })
      .from(manuals)
      .where(eq(manuals.orgId, orgId));
    const versionIds = manualRows.map((m) => m.currentVersionId).filter((v): v is string => !!v);
    if (versionIds.length > 0) {
      const versionRows = await db
        .select({ id: manualVersions.id, reviewDueAt: manualVersions.reviewDueAt, versionNo: manualVersions.versionNo, status: manualVersions.status })
        .from(manualVersions)
        .where(and(eq(manualVersions.orgId, orgId), inArray(manualVersions.id, versionIds), eq(manualVersions.status, "certified"), isNotNull(manualVersions.reviewDueAt), lt(manualVersions.reviewDueAt, now)));
      const versionById = new Map(versionRows.map((v) => [v.id, v]));
      const nameRows = await db.select({ id: agents.id, name: agents.name }).from(agents).where(eq(agents.orgId, orgId));
      const nameById = new Map(nameRows.map((a) => [a.id, a.name]));
      for (const m of manualRows) {
        if (!m.currentVersionId) continue;
        const v = versionById.get(m.currentVersionId);
        if (!v) continue;
        overdueReviews.push({
          agentId: m.agentId,
          agentName: nameById.get(m.agentId) ?? "Unnamed agent",
          reviewDueAt: v.reviewDueAt,
          versionNo: v.versionNo,
        });
      }
    }
  } catch (err) {
    console.error("[readiness] failed to compute overdue reviews", err);
  }
  overdueReviews.sort((a, b) => (a.reviewDueAt && b.reviewDueAt ? a.reviewDueAt.getTime() - b.reviewDueAt.getTime() : 0));

  // ---- exceptions expiring within the window ----
  let expiringExceptions: { id: string; title: string; controlRef: string; expiresAt: string; daysLeft: number }[] = [];
  try {
    const approved = await db
      .select({ id: exceptions.id, title: exceptions.title, controlRef: exceptions.controlRef, expiresAt: exceptions.expiresAt })
      .from(exceptions)
      .where(and(eq(exceptions.orgId, orgId), eq(exceptions.status, "approved")));
    expiringExceptions = approved
      .map((e) => ({ ...e, daysLeft: differenceInCalendarDays(parseISO(e.expiresAt), now) }))
      .filter((e) => e.daysLeft <= EXPIRING_WINDOW_DAYS)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  } catch (err) {
    console.error("[readiness] failed to compute expiring exceptions", err);
  }

  // ---- unacknowledged staff, summed across every certified agent's current version ----
  let unacknowledgedStaff = 0;
  try {
    const staffCountRows = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.orgId, orgId), eq(memberships.role, "viewer"), eq(memberships.status, "active")));
    const staffCount = staffCountRows.length;

    if (staffCount > 0) {
      const manualRows = await db
        .select({ currentVersionId: manuals.currentVersionId })
        .from(manuals)
        .where(eq(manuals.orgId, orgId));
      const certifiedVersionIds: string[] = [];
      for (const m of manualRows) {
        if (!m.currentVersionId) continue;
        certifiedVersionIds.push(m.currentVersionId);
      }
      if (certifiedVersionIds.length > 0) {
        const versionRows = await db
          .select({ id: manualVersions.id, status: manualVersions.status })
          .from(manualVersions)
          .where(and(eq(manualVersions.orgId, orgId), inArray(manualVersions.id, certifiedVersionIds), eq(manualVersions.status, "certified")));
        const certifiedIds = versionRows.map((v) => v.id);
        if (certifiedIds.length > 0) {
          const ackRows = await db
            .select({ versionId: acknowledgements.versionId, userId: acknowledgements.userId })
            .from(acknowledgements)
            .where(and(inArray(acknowledgements.versionId, certifiedIds), eq(acknowledgements.audience, "staff")));
          const ackCountByVersion = new Map<string, Set<string>>();
          for (const r of ackRows) {
            const set = ackCountByVersion.get(r.versionId) ?? new Set<string>();
            set.add(r.userId);
            ackCountByVersion.set(r.versionId, set);
          }
          for (const id of certifiedIds) {
            const acked = ackCountByVersion.get(id)?.size ?? 0;
            unacknowledgedStaff += Math.max(0, staffCount - acked);
          }
        }
      }
    }
  } catch (err) {
    console.error("[readiness] failed to compute unacknowledged staff coverage", err);
  }

  // ---- unbound required claims, org-wide ----
  let unboundRequiredClaims = 0;
  try {
    const rows = await db
      .select({ id: claims.id })
      .from(claims)
      .where(and(eq(claims.orgId, orgId), eq(claims.requiresEvidence, true), eq(claims.satisfied, false)));
    unboundRequiredClaims = rows.length;
  } catch (err) {
    console.error("[readiness] failed to compute unbound required claims", err);
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Readiness dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {ctx.org.name}&apos;s AI fleet at a glance — what&apos;s certified, what&apos;s about to lapse, and what
          still needs evidence.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Certified agents" value={`${certifiedCount}/${activeAgents.length}`} hint="of active agents" />
        <StatTile label="Uncertified agents" value={uncertifiedCount} tone={uncertifiedCount > 0 ? "warn" : "neutral"} />
        <StatTile
          label="Overdue reviews"
          value={overdueReviews.length}
          tone={overdueReviews.length > 0 ? "warn" : "neutral"}
          hint="review date has passed"
        />
        <StatTile
          label="Expiring exceptions"
          value={expiringExceptions.length}
          tone={expiringExceptions.length > 0 ? "warn" : "neutral"}
          hint={`within ${EXPIRING_WINDOW_DAYS} days`}
        />
        <StatTile
          label="Unacknowledged staff"
          value={unacknowledgedStaff}
          tone={unacknowledgedStaff > 0 ? "warn" : "neutral"}
          hint="staff × certified manual"
        />
        <StatTile
          label="Unbound required claims"
          value={unboundRequiredClaims}
          tone={unboundRequiredClaims > 0 ? "warn" : "neutral"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Coverage by risk tier</CardTitle>
            <CardDescription>Certified vs. not-yet-certified agents, per tier.</CardDescription>
          </CardHeader>
          <CardContent>
            <TierCoverageChart data={tierCoverage} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Fleet status</CardTitle>
            <CardDescription>Every agent in {ctx.org.name}, by lifecycle status.</CardDescription>
          </CardHeader>
          <CardContent>
            <StatusBreakdownChart data={statusData} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Overdue reviews</CardTitle>
            <CardDescription>Certified manuals whose review date has passed.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {overdueReviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing overdue.</p>
            ) : (
              overdueReviews.slice(0, 8).map((r) => (
                <Link
                  key={r.agentId}
                  href={`/app/${orgSlug}/agents/${r.agentId}`}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm hover:bg-muted/40"
                >
                  <span className="font-medium text-foreground">{r.agentName}</span>
                  <Badge variant="destructive">{r.reviewDueAt ? `due ${format(r.reviewDueAt, "MMM d, yyyy")}` : "overdue"}</Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Expiring exceptions</CardTitle>
            <CardDescription>Approved exceptions expiring within {EXPIRING_WINDOW_DAYS} days.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {expiringExceptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing expiring soon.</p>
            ) : (
              expiringExceptions.slice(0, 8).map((e) => (
                <div key={e.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                  <div className="flex flex-col">
                    <span className="font-medium text-foreground">{e.title}</span>
                    <span className="font-mono text-xs text-muted-foreground">{e.controlRef}</span>
                  </div>
                  <Badge variant={e.daysLeft < 0 ? "destructive" : "outline"}>
                    {e.daysLeft < 0 ? `${Math.abs(e.daysLeft)}d overdue` : `${e.daysLeft}d left`}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
