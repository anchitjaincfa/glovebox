import { notFound } from "next/navigation";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { listExceptions } from "@/lib/trust/exceptions";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ExceptionStatusBadge, RiskRatingBadge, ExpiryLabel } from "../../../exceptions/_components/badges";
import { ExceptionActions } from "../../../exceptions/_components/ExceptionActions";
import { FileExceptionForm } from "../../../exceptions/_components/FileExceptionForm";

export const dynamic = "force-dynamic";

export default async function VersionExceptionsPage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);
  const authz = await authorize(ctx, "exception.list", { id: versionId });

  if (authz.decision === "deny") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Your role (<span className="font-medium text-foreground">{ctx.role}</span>) cannot view exceptions.
      </div>
    );
  }

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { agent } = vctx;

  const [items, canFile, canApprove, canClose] = await Promise.all([
    listExceptions(ctx.org.id, { agentId: agent.id }),
    authorize(ctx, "exception.file", { id: versionId }).then((r) => r.decision === "allow"),
    authorize(ctx, "exception.approve", { id: versionId }).then((r) => r.decision === "allow"),
    authorize(ctx, "exception.close", { id: versionId }).then((r) => r.decision === "allow"),
  ]);

  const sorted = [...items].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Exceptions — {agent.name}</h1>
        <p className="text-sm text-muted-foreground">
          Waivers scoped to this agent. Approved, unexpired exceptions here can stand in for a missing evidence
          binding or an open gap at certification.
        </p>
      </div>

      {canFile ? <FileExceptionForm orgSlug={orgSlug} agents={[{ id: agent.id, name: agent.name }]} /> : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{sorted.length} exception{sorted.length === 1 ? "" : "s"}</CardTitle>
          <CardDescription>Scoped to {agent.name}.</CardDescription>
        </CardHeader>
        <CardContent>
          {sorted.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No exceptions filed for this agent.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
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
                      <ExceptionActions orgSlug={orgSlug} exceptionId={ex.id} status={ex.status} canApprove={canApprove} canClose={canClose} />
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
