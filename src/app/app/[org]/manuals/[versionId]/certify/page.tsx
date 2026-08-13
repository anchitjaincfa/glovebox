import { notFound } from "next/navigation";
import { format } from "date-fns";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { checkCertificationPreconditions } from "@/lib/trust/certify";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CertifyForm } from "./_components/CertifyForm";

export const dynamic = "force-dynamic";

export default async function CertifyPage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { version, agent } = vctx;

  const authz = await authorize(ctx, "version.certify", { id: versionId });

  if (version.status === "certified") {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4 py-8">
        <h1 className="text-xl font-semibold">{agent.name} — v{version.versionNo} is certified</h1>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Certification record</CardTitle>
            <CardDescription>
              Certified by {version.certifierNameSnapshot} on {version.certifiedAt ? format(version.certifiedAt, "MMMM d, yyyy 'at' h:mm a") : "—"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Content hash</span><span className="font-mono text-xs">{version.contentHash}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Signature</span><span className="font-mono text-xs">{version.certSignature?.slice(0, 24)}…</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Next review due</span><span>{version.reviewDueAt ? format(version.reviewDueAt, "MMMM d, yyyy") : "—"}</span></div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (authz.decision === "deny") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Only <span className="font-medium text-foreground">Owner</span> and{" "}
        <span className="font-medium text-foreground">Admin</span> roles can certify a manual. Your role is{" "}
        <Badge variant="outline">{ctx.role}</Badge>. This attempt was recorded in the audit trail.
      </div>
    );
  }

  const pre = await checkCertificationPreconditions(ctx.org.id, versionId);
  if (!pre.found) notFound();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 py-4">
      <div>
        <h1 className="text-xl font-semibold">Certify — {agent.name}</h1>
        <p className="text-sm text-muted-foreground">
          Version {version.versionNo} · Tier {pre.tier}. Certification freezes the content hash, signs it, and
          appends it to the ledger. Certified versions are immutable — editing forks a new draft.
        </p>
      </div>

      <CertifyForm
        orgSlug={orgSlug}
        versionId={versionId}
        agentName={agent.name}
        userName={ctx.user.name ?? ""}
        initialItems={pre.items}
        initialOk={pre.ok}
      />
    </div>
  );
}
