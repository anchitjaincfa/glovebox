import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { claims } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { listBindingsForVersion } from "@/lib/trust/bindings";
import { listEvidence } from "@/lib/trust/evidence";
import { SECTION_SPEC, isSectionRequiredAtTier } from "@/lib/manual-sections-spec";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BindClaimRow } from "./_components/BindClaimRow";

export const dynamic = "force-dynamic";

export default async function VersionEvidencePage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);
  const authz = await authorize(ctx, "evidence.list", { id: versionId });

  if (authz.decision === "deny") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Your role (<span className="font-medium text-foreground">{ctx.role}</span>) cannot view evidence bindings.
      </div>
    );
  }

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { version, agent } = vctx;
  const tier = agent.riskTier as 1 | 2 | 3;

  const [claimRows, bindings, library, canBind] = await Promise.all([
    db.select().from(claims).where(eq(claims.versionId, versionId)),
    listBindingsForVersion(ctx.org.id, versionId),
    listEvidence(ctx.org.id),
    authorize(ctx, "evidence.bind", { id: versionId }).then((r) => r.decision === "allow"),
  ]);

  const claimByKey = new Map(claimRows.map((c) => [c.claimKey, c]));
  const bindingsByClaim = new Map<string, typeof bindings>();
  for (const b of bindings) {
    const arr = bindingsByClaim.get(b.claimKey) ?? [];
    arr.push(b);
    bindingsByClaim.set(b.claimKey, arr);
  }

  const requiredSections = SECTION_SPEC.filter((s) => !s.rendered && isSectionRequiredAtTier(s, tier) && s.claims.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Evidence — {agent.name}</h1>
        <p className="text-sm text-muted-foreground">
          Version {version.versionNo} · Tier {tier} · every claim marked &ldquo;requires evidence&rdquo; must be bound
          to a hashed file, or covered by an approved exception, before this version can be certified.
        </p>
      </div>

      {requiredSections.map((spec) => (
        <Card key={spec.key}>
          <CardHeader>
            <CardTitle className="text-base">
              {spec.key} — {spec.title}
            </CardTitle>
            <CardDescription>{spec.purpose}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {spec.claims.map((claimSpec) => {
              const claim = claimByKey.get(claimSpec.key);
              const requiresEvidence = claimSpec.requiresEvidenceTiers.includes(tier);
              const claimBindings = bindingsByClaim.get(claimSpec.key) ?? [];
              return (
                <BindClaimRow
                  key={claimSpec.key}
                  orgSlug={orgSlug}
                  versionId={versionId}
                  sectionKey={spec.key}
                  claimKey={claimSpec.key}
                  claimText={claimSpec.text}
                  requiresEvidence={requiresEvidence}
                  grounded={claim?.grounded ?? false}
                  satisfied={claim?.satisfied ?? false}
                  bindings={claimBindings.map((b) => ({ id: b.id, title: b.evidenceTitle, sha256: b.evidenceSha256 }))}
                  library={library.map((e) => ({ id: e.id, title: e.title, kind: e.kind }))}
                  canBind={canBind}
                />
              );
            })}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
