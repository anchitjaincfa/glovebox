import { notFound } from "next/navigation";
import { format } from "date-fns";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { listReviewAssignments, listAssignableMembers } from "@/lib/review";
import { VersionSubNav } from "../_components/VersionSubNav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AssignReviewerForm } from "./_components/AssignReviewerForm";
import { ReviewDecisionForm } from "./_components/ReviewDecisionForm";

export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "outline",
  approved: "default",
  changes_requested: "destructive",
};

export default async function ReviewPage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { version, agent } = vctx;
  const tier = agent.riskTier as 1 | 2 | 3;

  const [assignments, members, canAssign, canDecideRole] = await Promise.all([
    listReviewAssignments(ctx.org.id, versionId),
    listAssignableMembers(ctx.org.id),
    authorize(ctx, "review.assign", { id: versionId }).then((r) => r.decision === "allow"),
    authorize(ctx, "review.decide", { id: versionId }).then((r) => r.decision === "allow"),
  ]);

  const otherMembers = members.filter((m) => m.id !== ctx.user.id || ctx.role === "owner" || ctx.role === "admin");
  const pendingCount = assignments.filter((a) => a.status === "pending").length;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-16">
      <VersionSubNav orgSlug={orgSlug} versionId={versionId} active="review" agentName={agent.name} versionNo={version.versionNo} tier={tier} status={version.status} />

      <div className="rounded-md border bg-muted/30 p-3 text-sm text-muted-foreground">
        {tier === 3
          ? "Tier 3 review is advisory — it does not block certification."
          : `Tier ${tier} review is blocking — every assignment must be approved before this version can be certified.`}{" "}
        {pendingCount} pending.
      </div>

      {canAssign ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Assign a reviewer</CardTitle>
            <CardDescription>Scope to one audience, or the whole manual.</CardDescription>
          </CardHeader>
          <CardContent>
            <AssignReviewerForm orgSlug={orgSlug} versionId={versionId} members={otherMembers} />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Assignments</CardTitle>
          <CardDescription>{assignments.length} on this version.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col divide-y">
          {assignments.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No reviewers assigned yet.</p>
          ) : (
            assignments.map((a) => (
              <div key={a.id} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-medium">{a.reviewerName ?? a.reviewerEmail}</span>{" "}
                    <span className="text-muted-foreground">— scope: {a.audienceScope}</span>
                  </div>
                  <Badge variant={STATUS_VARIANT[a.status] ?? "outline"}>{a.status.replace(/_/g, " ")}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Assigned {format(a.assignedAt, "MMM d, yyyy")}
                  {a.decidedAt ? ` · decided ${format(a.decidedAt, "MMM d, yyyy")}` : ""}
                </p>
                {a.comment ? <p className="rounded-md border bg-muted/40 p-2 text-sm italic">&ldquo;{a.comment}&rdquo;</p> : null}
                {a.status === "pending" && canDecideRole && (a.reviewerUserId === ctx.user.id || ctx.role === "owner" || ctx.role === "admin") ? (
                  <ReviewDecisionForm orgSlug={orgSlug} versionId={versionId} assignmentId={a.id} />
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
