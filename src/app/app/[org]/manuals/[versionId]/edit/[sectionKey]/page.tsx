import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { versionSections } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { SECTION_SPEC } from "@/lib/manual-sections-spec";
import { stripHumanEditedMarker } from "@/lib/manual-render";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HumanEditedBadge } from "../../_components/badges";
import { SectionEditorForm } from "./_components/SectionEditorForm";
import { CommentsPanel } from "./_components/CommentsPanel";
import { listSectionComments } from "./queries";

export const dynamic = "force-dynamic";

export default async function EditSectionPage({ params }: { params: Promise<{ org: string; versionId: string; sectionKey: string }> }) {
  const { org: orgSlug, versionId, sectionKey } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const spec = SECTION_SPEC.find((s) => s.key === sectionKey);
  if (!spec) notFound();

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) notFound();
  const { version, agent } = vctx;

  const backHref = `/app/${orgSlug}/manuals/${versionId}/${spec.audience}`;

  if (spec.rendered) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center text-sm text-muted-foreground">
        {spec.key} is rendered from the version record, not edited directly.{" "}
        <a className="text-primary hover:underline" href={backHref}>
          Back to {spec.audience}
        </a>
        .
      </div>
    );
  }

  const [canEdit, canComment, sectionRow, comments] = await Promise.all([
    authorize(ctx, "section.edit", { id: versionId, audience: spec.audience }).then((r) => r.decision === "allow"),
    authorize(ctx, "section.comment", { id: versionId }).then((r) => r.decision === "allow"),
    db.query.versionSections.findFirst({
      where: and(eq(versionSections.versionId, versionId), eq(versionSections.sectionKey, sectionKey), eq(versionSections.orgId, ctx.org.id)),
    }),
    listSectionComments(ctx.org.id, versionId, sectionKey),
  ]);

  if (!canEdit) {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Your role (<span className="font-medium text-foreground">{ctx.role}</span>) cannot edit manual sections.
      </div>
    );
  }

  if (!sectionRow) {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        {spec.key} — {spec.title} has not been generated on this version yet. Generate the manual first, then come back to edit.
      </div>
    );
  }

  const { body, editedAtIso } = stripHumanEditedMarker(sectionRow.bodyMd);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-16">
      <div>
        <a href={backHref} className="text-xs text-muted-foreground hover:underline">
          &larr; Back to {spec.audience}
        </a>
        <h1 className="mt-1 text-xl font-semibold">
          Edit {spec.key} — {spec.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {agent.name} · Version {version.versionNo}
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Section body</CardTitle>
          <HumanEditedBadge editedAtIso={editedAtIso} />
        </CardHeader>
        <CardContent>
          <SectionEditorForm orgSlug={orgSlug} versionId={versionId} sectionKey={sectionKey} initialBody={body} isCertified={version.status === "certified"} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Comments</CardTitle>
          <CardDescription>Anchored to this section.</CardDescription>
        </CardHeader>
        <CardContent>
          <CommentsPanel
            orgSlug={orgSlug}
            versionId={versionId}
            sectionKey={sectionKey}
            canComment={canComment}
            comments={comments.map((c) => ({
              id: c.id,
              body: c.body,
              authorName: c.authorName,
              authorEmail: c.authorEmail,
              createdAt: c.createdAt.toISOString(),
              resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
