import { notFound } from "next/navigation";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { loadAudienceSections } from "@/lib/manual-view";
import { getAcknowledgement } from "@/lib/trust/acknowledgements";
import { VersionSubNav } from "../_components/VersionSubNav";
import { SectionCard } from "../_components/SectionCard";
import { AcknowledgementCard } from "../_components/AcknowledgementCard";

export const dynamic = "force-dynamic";

export default async function StaffManualPage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { version, agent } = vctx;
  const tier = agent.riskTier as 1 | 2 | 3;

  const [sections, canEdit, myAck] = await Promise.all([
    loadAudienceSections(ctx.org.id, versionId, "staff", tier),
    authorize(ctx, "section.edit", { id: versionId, audience: "staff" }).then((r) => r.decision === "allow"),
    version.status === "certified" ? getAcknowledgement(ctx.org.id, versionId, ctx.user.id, "staff") : Promise.resolve(null),
  ]);

  const s7 = sections.find((s) => s.spec.key === "S7");
  const rest = sections.filter((s) => s.spec.key !== "S7");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-16">
      <VersionSubNav orgSlug={orgSlug} versionId={versionId} active="staff" agentName={agent.name} versionNo={version.versionNo} tier={tier} status={version.status} />

      {rest.map((s) => (
        <SectionCard key={s.spec.key} orgSlug={orgSlug} versionId={versionId} section={s} canEdit={canEdit} />
      ))}

      {s7 ? (
        <AcknowledgementCard
          orgSlug={orgSlug}
          versionId={versionId}
          status={version.status}
          section={s7}
          myAcknowledgement={myAck ? { acknowledgedAt: myAck.acknowledgedAt } : null}
        />
      ) : null}
    </div>
  );
}
