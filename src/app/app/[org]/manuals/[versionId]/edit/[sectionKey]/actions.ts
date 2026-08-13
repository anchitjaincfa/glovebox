"use server";

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { comments } from "@/db/schema";
import { newId } from "@/lib/ids";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { saveSectionBody } from "@/lib/manual-edit";
import { SECTION_SPEC } from "@/lib/manual-sections-spec";

export interface SaveSectionActionResult {
  ok: boolean;
  error?: string;
  targetVersionId?: string;
  forked?: boolean;
}

export async function saveSectionAction(orgSlug: string, versionId: string, sectionKey: string, bodyMd: string): Promise<SaveSectionActionResult> {
  const ctx = await getSessionAndOrg(orgSlug);

  const spec = SECTION_SPEC.find((s) => s.key === sectionKey);
  if (!spec) return { ok: false, error: "Unknown section." };
  if (spec.rendered) return { ok: false, error: "This section is rendered from the version record and cannot be edited directly." };

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) return { ok: false, error: "Manual version not found." };

  const authz = await authorize(ctx, "section.edit", { id: versionId, audience: spec.audience });
  if (authz.decision === "deny") {
    return { ok: false, error: `Your role ("${ctx.role}") cannot edit this manual.` };
  }
  if (!bodyMd.trim()) return { ok: false, error: "Section body cannot be empty." };

  try {
    const result = await saveSectionBody(ctx.org.id, versionId, sectionKey, bodyMd, ctx.user.id);
    return { ok: true, targetVersionId: result.targetVersionId, forked: result.forked };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not save this section." };
  }
}

export interface CommentActionResult {
  ok: boolean;
  error?: string;
}

export async function addCommentAction(orgSlug: string, versionId: string, sectionKey: string, body: string): Promise<CommentActionResult> {
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) return { ok: false, error: "Manual version not found." };

  const authz = await authorize(ctx, "section.comment", { id: versionId });
  if (authz.decision === "deny") {
    return { ok: false, error: `Your role ("${ctx.role}") cannot comment on this manual.` };
  }
  if (!body.trim()) return { ok: false, error: "Comment cannot be empty." };

  await db.insert(comments).values({
    id: newId(),
    versionId,
    orgId: ctx.org.id,
    sectionKey,
    anchor: sectionKey,
    body: body.trim(),
    authorUserId: ctx.user.id,
  });

  return { ok: true };
}

export async function resolveCommentAction(orgSlug: string, versionId: string, commentId: string): Promise<CommentActionResult> {
  const ctx = await getSessionAndOrg(orgSlug);

  const authz = await authorize(ctx, "section.comment", { id: versionId });
  if (authz.decision === "deny") {
    return { ok: false, error: `Your role ("${ctx.role}") cannot resolve comments on this manual.` };
  }

  await db
    .update(comments)
    .set({ resolvedAt: new Date(), resolvedBy: ctx.user.id })
    .where(and(eq(comments.id, commentId), eq(comments.orgId, ctx.org.id), eq(comments.versionId, versionId)));

  return { ok: true };
}

