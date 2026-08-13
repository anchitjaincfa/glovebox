"use server";

import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { assignReviewer, decideReview, type ReviewAudienceScope } from "@/lib/review";

export interface ReviewActionResult {
  ok: boolean;
  error?: string;
}

export async function assignReviewerAction(
  orgSlug: string,
  versionId: string,
  reviewerUserId: string,
  audienceScope: ReviewAudienceScope
): Promise<ReviewActionResult> {
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) return { ok: false, error: "Manual version not found." };

  const authz = await authorize(ctx, "review.assign", { id: versionId, audience: audienceScope === "all" ? undefined : audienceScope });
  if (authz.decision === "deny") {
    return { ok: false, error: `Your role ("${ctx.role}") cannot assign reviewers.` };
  }
  if (!reviewerUserId) return { ok: false, error: "Choose a reviewer." };

  const result = await assignReviewer({ orgId: ctx.org.id, versionId, reviewerUserId, audienceScope, assignedBy: ctx.user.id });
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}

export async function decideReviewAction(
  orgSlug: string,
  versionId: string,
  assignmentId: string,
  decision: "approved" | "changes_requested",
  comment: string
): Promise<ReviewActionResult> {
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) return { ok: false, error: "Manual version not found." };

  const authz = await authorize(ctx, "review.decide", { id: versionId });
  if (authz.decision === "deny") {
    return { ok: false, error: `Your role ("${ctx.role}") cannot decide reviews.` };
  }

  const result = await decideReview({
    orgId: ctx.org.id,
    versionId,
    assignmentId,
    decision,
    comment: comment.trim() || null,
    actingUserId: ctx.user.id,
    actingRole: ctx.role,
  });
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}
