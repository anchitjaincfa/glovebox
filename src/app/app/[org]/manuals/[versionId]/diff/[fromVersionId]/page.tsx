import { notFound } from "next/navigation";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { computeVersionDiff } from "@/lib/manual-diff";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { VersionStatusBadge } from "../../_components/badges";
import { DiffOpsView } from "./_components/DiffOpsView";

export const dynamic = "force-dynamic";

const AUDIENCE_LABEL: Record<string, string> = { owner: "Owner / Partner", staff: "Staff / Preparer", it: "IT / Security" };

export default async function DiffPage({ params }: { params: Promise<{ org: string; versionId: string; fromVersionId: string }> }) {
  const { org: orgSlug, versionId, fromVersionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const authz = await authorize(ctx, "diff.view", { id: versionId });
  if (authz.decision === "deny") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Your role (<span className="font-medium text-foreground">{ctx.role}</span>) cannot view this manual&apos;s diff.
      </div>
    );
  }

  const [toCtx, fromCtx] = await Promise.all([getVersionContext(ctx.org.id, versionId), getVersionContext(ctx.org.id, fromVersionId)]);
  if (!toCtx || !fromCtx) notFound();
  if (toCtx.manual.id !== fromCtx.manual.id) {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        These two versions belong to different manuals and can&apos;t be compared.
      </div>
    );
  }

  const diff = await computeVersionDiff(ctx.org.id, fromVersionId, versionId);
  const changedSections = diff.sections.filter((s) => s.changed);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-16">
      <div>
        <h1 className="text-xl font-semibold">{toCtx.agent.name} — diff</h1>
        <p className="text-sm text-muted-foreground">
          v{fromCtx.version.versionNo} <VersionStatusBadge status={fromCtx.version.status} /> &rarr; v{toCtx.version.versionNo}{" "}
          <VersionStatusBadge status={toCtx.version.status} />
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Material change by audience</CardTitle>
          <CardDescription>
            Any changed section or claim marks that audience for re-acknowledgement. {changedSections.length} of {diff.sections.length} sections changed.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-3">
          {(["owner", "staff", "it"] as const).map((a) => (
            <div key={a} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
              <span>{AUDIENCE_LABEL[a]}</span>
              {diff.materialChangeByAudience[a] ? <Badge variant="destructive">Changed</Badge> : <Badge variant="secondary">Unchanged</Badge>}
            </div>
          ))}
        </CardContent>
      </Card>

      {changedSections.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">No differences between these two versions.</CardContent>
        </Card>
      ) : (
        changedSections.map((s) => (
          <Card key={s.key}>
            <CardHeader>
              <CardTitle className="text-base">
                {s.key} — {s.title}
              </CardTitle>
              <CardDescription>
                {AUDIENCE_LABEL[s.audience]}
                {!s.oldExists ? " · new in this version" : !s.newExists ? " · removed in this version" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <DiffOpsView ops={s.ops} />
              {s.claimDiffs.some((c) => c.status !== "unchanged") ? (
                <div className="flex flex-col gap-1 border-t pt-2 text-sm">
                  {s.claimDiffs
                    .filter((c) => c.status !== "unchanged")
                    .map((c) => (
                      <div key={c.key} className="flex items-center justify-between gap-2">
                        <span>{c.text}</span>
                        <Badge variant={c.status === "grounded" ? "default" : c.status === "removed" ? "outline" : "destructive"}>{c.status}</Badge>
                      </div>
                    ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}
