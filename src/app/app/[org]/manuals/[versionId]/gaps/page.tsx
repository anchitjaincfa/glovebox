import { notFound } from "next/navigation";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { loadOpenGaps } from "@/lib/manual-view";
import { isSectionRequiredAtTier } from "@/lib/manual-sections-spec";
import { VersionSubNav } from "../_components/VersionSubNav";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { GapItem } from "./_components/GapItem";

export const dynamic = "force-dynamic";

const AUDIENCE_LABEL: Record<string, string> = { owner: "Owner / Partner", staff: "Staff / Preparer", it: "IT / Security" };

export default async function GapsPage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { version, agent } = vctx;
  const tier = agent.riskTier as 1 | 2 | 3;

  const [groups, canAnswer] = await Promise.all([
    loadOpenGaps(ctx.org.id, versionId, tier),
    authorize(ctx, "section.edit", { id: versionId }).then((r) => r.decision === "allow"),
  ]);

  const totalGaps = groups.reduce((n, g) => n + g.claims.length, 0);
  const blockingGaps = groups
    .filter((g) => isSectionRequiredAtTier(g.section.spec, tier))
    .reduce((n, g) => n + g.claims.length, 0);

  const byAudience = new Map<string, typeof groups>();
  for (const g of groups) {
    const arr = byAudience.get(g.section.spec.audience) ?? [];
    arr.push(g);
    byAudience.set(g.section.spec.audience, arr);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-16">
      <VersionSubNav orgSlug={orgSlug} versionId={versionId} active="gaps" agentName={agent.name} versionNo={version.versionNo} tier={tier} status={version.status} />

      <Alert variant={totalGaps > 0 ? "destructive" : "default"}>
        <AlertTitle>
          {totalGaps} gap{totalGaps === 1 ? "" : "s"} open. {blockingGaps} must be closed before this manual can be certified.
        </AlertTitle>
        <AlertDescription>
          A claim is a gap when the intake record does not ground it. Answer it inline, or file a time-boxed exception if it can&apos;t be
          answered yet. Gaps outside a required section for this agent&apos;s tier don&apos;t block certification but are still worth closing.
        </AlertDescription>
      </Alert>

      {totalGaps === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">No open gaps on this version.</CardContent>
        </Card>
      ) : (
        (["owner", "staff", "it"] as const).map((aud) => {
          const groupsForAud = byAudience.get(aud);
          if (!groupsForAud || groupsForAud.length === 0) return null;
          return (
            <Card key={aud}>
              <CardHeader>
                <CardTitle className="text-base">{AUDIENCE_LABEL[aud]}</CardTitle>
                <CardDescription>{groupsForAud.reduce((n, g) => n + g.claims.length, 0)} open claim(s).</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col">
                {groupsForAud.map((g) =>
                  g.claims.map((c) => (
                    <GapItem
                      key={`${g.section.spec.key}.${c.key}`}
                      orgSlug={orgSlug}
                      versionId={versionId}
                      sectionKey={g.section.spec.key}
                      claimKey={c.key}
                      claimText={c.text}
                      gapQuestion={c.gapQuestion}
                      audience={aud}
                      requiresEvidence={c.requiresEvidence}
                      canAnswer={canAnswer}
                      exceptionsHref={`/app/${orgSlug}/manuals/${versionId}/exceptions?controlRef=${encodeURIComponent(`${g.section.spec.key}.${c.key}`)}`}
                    />
                  ))
                )}
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}
