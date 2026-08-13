import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { agents } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { listExceptions } from "@/lib/trust/exceptions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ExceptionStatusBadge, RiskRatingBadge, ExpiryLabel } from "./_components/badges";
import { ExceptionActions } from "./_components/ExceptionActions";
import { FileExceptionForm } from "./_components/FileExceptionForm";

export const dynamic = "force-dynamic";

export default async function ExceptionsRegisterPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: orgSlug } = await params;
  const ctx = await getSessionAndOrg(orgSlug);
  const authz = await authorize(ctx, "exception.list");

  if (authz.decision === "deny") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Your role (<span className="font-medium text-foreground">{ctx.role}</span>) cannot view the exceptions register.
      </div>
    );
  }

  const [items, canFile, canApprove, canClose] = await Promise.all([
    listExceptions(ctx.org.id),
    authorize(ctx, "exception.file").then((r) => r.decision === "allow"),
    authorize(ctx, "exception.approve").then((r) => r.decision === "allow"),
    authorize(ctx, "exception.close").then((r) => r.decision === "allow"),
  ]);

  const agentIds = Array.from(new Set(items.map((e) => e.agentId)));
  const agentRows = agentIds.length ? await db.select({ id: agents.id, name: agents.name }).from(agents).where(inArray(agents.id, agentIds)) : [];
  const agentById = new Map(agentRows.map((a) => [a.id, a.name]));

  const allAgents = await db.select({ id: agents.id, name: agents.name }).from(agents).where(eq(agents.orgId, ctx.org.id)).orderBy(agents.name);

  const sorted = [...items].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Exceptions register</h1>
        <p className="text-sm text-muted-foreground">
          Time-boxed waivers against a missing evidence binding or an open gap. An approved, unexpired exception is
          the only thing that can stand in for either at certification.
        </p>
      </div>

      {canFile ? <FileExceptionForm orgSlug={orgSlug} agents={allAgents} /> : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{sorted.length} exception{sorted.length === 1 ? "" : "s"}</CardTitle>
          <CardDescription>Firm-wide, across every agent.</CardDescription>
        </CardHeader>
        <CardContent>
          {sorted.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No exceptions on record.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Agent</TableHead>
                  <TableHead>Control ref</TableHead>
                  <TableHead>Risk</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((ex) => (
                  <TableRow key={ex.id}>
                    <TableCell>
                      <div className="font-medium">{ex.title}</div>
                      {ex.compensatingControl ? (
                        <div className="text-xs text-muted-foreground">Compensating: {ex.compensatingControl}</div>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm">{agentById.get(ex.agentId) ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{ex.controlRef}</TableCell>
                    <TableCell>
                      <RiskRatingBadge rating={ex.riskRating} />
                    </TableCell>
                    <TableCell>
                      <ExceptionStatusBadge status={ex.status} />
                    </TableCell>
                    <TableCell>
                      <ExpiryLabel expiresAt={ex.expiresAt} status={ex.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <ExceptionActions
                        orgSlug={orgSlug}
                        exceptionId={ex.id}
                        status={ex.status}
                        canApprove={canApprove}
                        canClose={canClose}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
