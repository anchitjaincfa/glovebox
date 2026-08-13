/**
 * /manuals/[versionId] — redirects to the default audience view (Owner).
 *
 * Defensive: some upstream links (the agent overview page) hand this route
 * a manual id rather than a version id. Rather than 404 on that mismatch,
 * resolve it — try versionId first, then fall back to treating the param as
 * a manual id and redirecting to its current (or latest) version.
 */

import { redirect, notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { manuals, manualVersions } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";

export const dynamic = "force-dynamic";

export default async function ManualVersionRootPage({ params }: { params: Promise<{ org: string; versionId: string }> }) {
  const { org: orgSlug, versionId } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const version = await db.query.manualVersions.findFirst({
    where: and(eq(manualVersions.id, versionId), eq(manualVersions.orgId, ctx.org.id)),
  });
  if (version) {
    redirect(`/app/${orgSlug}/manuals/${versionId}/owner`);
  }

  const manual = await db.query.manuals.findFirst({ where: and(eq(manuals.id, versionId), eq(manuals.orgId, ctx.org.id)) });
  if (!manual) notFound();

  const target =
    (manual.currentVersionId
      ? await db.query.manualVersions.findFirst({ where: eq(manualVersions.id, manual.currentVersionId) })
      : null) ??
    (await db.query.manualVersions.findFirst({
      where: eq(manualVersions.manualId, manual.id),
      orderBy: [desc(manualVersions.versionNo)],
    }));

  if (!target) notFound();
  redirect(`/app/${orgSlug}/manuals/${target.id}/owner`);
}
