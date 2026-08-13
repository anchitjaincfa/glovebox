import { notFound } from "next/navigation";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { loadAudienceSections } from "@/lib/manual-view";
import { VersionSubNav } from "../_components/VersionSubNav";
import { SectionCard } from "../_components/SectionCard";

export const dynamic = "force-dynamic";

export default async function ItManualPage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { version, agent } = vctx;
  const tier = agent.riskTier as 1 | 2 | 3;

  const [sections, canEdit] = await Promise.all([
    loadAudienceSections(ctx.org.id, versionId, "it", tier),
    authorize(ctx, "section.edit", { id: versionId, audience: "it" }).then((r) => r.decision === "allow"),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-16">
      <VersionSubNav orgSlug={orgSlug} versionId={versionId} active="it" agentName={agent.name} versionNo={version.versionNo} tier={tier} status={version.status} />

      {sections.map((s) => (
        <SectionCard key={s.spec.key} orgSlug={orgSlug} versionId={versionId} section={s} canEdit={canEdit} />
      ))}
    </div>
  );
}
