import Link from "next/link";
import { addDays, format } from "date-fns";
import { resolveOrgContext, listAgents, reviewCadenceDaysForTier } from "@/lib/agents";
import { OrgNotFoundOrUnauthorized } from "./_components/AccessMessage";
import { RiskTierBadge, AgentStatusBadge } from "./_components/badges";
import { ClickableRow } from "./_components/ClickableRow";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function AgentsRegisterPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: orgSlug } = await params;
  const ctx = await resolveOrgContext(orgSlug);
  if (!ctx) return <OrgNotFoundOrUnauthorized />;

  const rows = await listAgents(ctx.orgId);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Agent register</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every AI agent {ctx.orgName} runs — its risk tier, who owns it, and how far its manual has gotten.
          </p>
        </div>
        <Button asChild>
          <Link href={`/app/${orgSlug}/agents/new`}>Add agent</Link>
        </Button>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">No agents yet. Start from a template — it takes about a minute.</p>
          <Button asChild className="mt-4">
            <Link href={`/app/${orgSlug}/agents/new`}>Add your first agent</Link>
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl ring-1 ring-foreground/10">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent</TableHead>
                <TableHead>Risk tier</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Next review</TableHead>
                <TableHead>Acknowledged</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const nextReview = r.goLiveOn ? addDays(new Date(r.goLiveOn), reviewCadenceDaysForTier(r.riskTier)) : null;
                return (
                  <ClickableRow key={r.id} href={`/app/${orgSlug}/agents/${r.id}`}>
                    <TableCell className="font-medium text-foreground">{r.name}</TableCell>
                    <TableCell>
                      <RiskTierBadge tier={r.riskTier} />
                    </TableCell>
                    <TableCell>
                      <AgentStatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{r.owner?.name ?? r.owner?.email ?? "Unassigned"}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {nextReview ? (
                        <span title={r.hasManual ? undefined : "Estimated from go-live date — no certified version yet"}>
                          {format(nextReview, "MMM d, yyyy")}
                          {!r.hasManual && <span className="ml-1 text-xs">(est.)</span>}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {r.ackCoverage.acknowledged}/{r.ackCoverage.total}
                    </TableCell>
                  </ClickableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
