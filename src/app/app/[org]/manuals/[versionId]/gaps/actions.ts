"use server";

import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getVersionContext } from "@/lib/trust/version-context";
import { answerGap } from "@/lib/manual-edit";
import type { SectionAudience } from "@/lib/manual-sections-spec";

export interface AnswerGapActionResult {
  ok: boolean;
  error?: string;
  targetVersionId?: string;
  forked?: boolean;
}

export async function answerGapAction(
  orgSlug: string,
  versionId: string,
  sectionKey: string,
  claimKey: string,
  audience: SectionAudience,
  answerText: string
): Promise<AnswerGapActionResult> {
  const ctx = await getSessionAndOrg(orgSlug);

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) return { ok: false, error: "Manual version not found." };

  const authz = await authorize(ctx, "section.edit", { id: versionId, audience });
  if (authz.decision === "deny") {
    return { ok: false, error: `Your role ("${ctx.role}") cannot answer gaps on this manual.` };
  }

  try {
    const result = await answerGap(ctx.org.id, versionId, sectionKey, claimKey, answerText, ctx.user.id);
    return { ok: true, targetVersionId: result.targetVersionId, forked: result.forked };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not save that answer." };
  }
}
