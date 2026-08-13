import { notFound } from "next/navigation";
import { format } from "date-fns";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { versionSections } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { getAcknowledgement } from "@/lib/trust/acknowledgements";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AcknowledgeForm } from "./_components/AcknowledgeForm";

export const dynamic = "force-dynamic";

export default async function AcknowledgePage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { version, agent } = vctx;

  const authz = await authorize(ctx, "version.acknowledge", { id: versionId, audience: "staff" });
  if (authz.decision === "deny") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Your role (<span className="font-medium text-foreground">{ctx.role}</span>) cannot acknowledge manuals.
      </div>
    );
  }

  if (version.status !== "certified") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Version {version.versionNo} of {agent.name} is not certified yet — there is nothing to acknowledge.
      </div>
    );
  }

  const [s7, existingAck] = await Promise.all([
    db.query.versionSections.findFirst({ where: and(eq(versionSections.versionId, versionId), eq(versionSections.sectionKey, "S7")) }),
    getAcknowledgement(ctx.org.id, versionId, ctx.user.id, "staff"),
  ]);

  const statementText = s7?.bodyMd ?? `Acknowledgement of manual version ${version.versionNo} for ${agent.name}.`;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 py-4">
      <div>
        <h1 className="text-xl font-semibold">Acknowledge — {agent.name}</h1>
        <p className="text-sm text-muted-foreground">Version {version.versionNo}, certified {version.certifiedAt ? format(version.certifiedAt, "MMMM d, yyyy") : ""}.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">S7 — Your acknowledgement</CardTitle>
          <CardDescription>Read the statement below, then sign.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="whitespace-pre-wrap rounded-md border bg-muted/40 p-4 text-sm">{statementText}</div>

          {existingAck ? (
            <p className="text-sm text-primary">
              You acknowledged this version on {format(existingAck.acknowledgedAt, "MMMM d, yyyy 'at' h:mm a")}. Signature{" "}
              <span className="font-mono text-xs text-muted-foreground">{existingAck.ackSignature.slice(0, 16)}…</span>
            </p>
          ) : (
            <AcknowledgeForm orgSlug={orgSlug} versionId={versionId} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
