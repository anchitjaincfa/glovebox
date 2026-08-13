import { notFound } from "next/navigation";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { manualVersions } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { loadAudienceSections } from "@/lib/manual-view";
import { VersionSubNav } from "../_components/VersionSubNav";
import { SectionCard } from "../_components/SectionCard";
import { CertificationRecordCard } from "../_components/CertificationRecordCard";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { VersionStatusBadge } from "../_components/badges";

export const dynamic = "force-dynamic";

export default async function OwnerManualPage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { version, agent } = vctx;
  const tier = agent.riskTier as 1 | 2 | 3;

  const [sections, canEdit, canCertify, otherVersions] = await Promise.all([
    loadAudienceSections(ctx.org.id, versionId, "owner", tier),
    authorize(ctx, "section.edit", { id: versionId, audience: "owner" }).then((r) => r.decision === "allow"),
    authorize(ctx, "version.certify", { id: versionId }).then((r) => r.decision === "allow"),
    db
      .select({ id: manualVersions.id, versionNo: manualVersions.versionNo, status: manualVersions.status })
      .from(manualVersions)
      .where(eq(manualVersions.manualId, version.manualId))
      .orderBy(desc(manualVersions.versionNo)),
  ]);

  const nonO8 = sections.filter((s) => !s.spec.rendered);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-16">
      <VersionSubNav orgSlug={orgSlug} versionId={versionId} active="owner" agentName={agent.name} versionNo={version.versionNo} tier={tier} status={version.status} />

      {nonO8.map((s) => (
        <SectionCard key={s.spec.key} orgSlug={orgSlug} versionId={versionId} section={s} canEdit={canEdit} />
      ))}

      <CertificationRecordCard orgSlug={orgSlug} version={version} canCertify={canCertify} />

      {otherVersions.length > 1 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Version history</CardTitle>
            <CardDescription>Compare this version against any earlier one.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {otherVersions.map((v) => (
              <div key={v.id} className="flex items-center justify-between py-2 text-sm">
                <div className="flex items-center gap-2">
                  <span className={v.id === versionId ? "font-medium" : ""}>v{v.versionNo}</span>
                  <VersionStatusBadge status={v.status} />
                </div>
                {v.id !== versionId ? (
                  <Link href={`/app/${orgSlug}/manuals/${versionId}/diff/${v.id}`} className="text-primary hover:underline">
                    Compare to current
                  </Link>
                ) : (
                  <span className="text-xs text-muted-foreground">viewing</span>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
