/**
 * Write-side of the manual editor (M4): section-body edits and gap answers,
 * with the fork-on-certified-edit rule enforced in exactly one place.
 *
 * Certified versions are immutable (plan invariant #3) — `ensureEditableVersion`
 * is the single chokepoint every write in this module routes through before
 * touching version_sections/claims. If the version is still draft/in_review it
 * hands back the same id untouched; if it's certified it creates version N+1
 * (status draft, prev_version_id set) with sections, claims, and evidence
 * bindings copied over (bindings are re-hashed for the new version id, since
 * binding_hash is a function of version_id), and returns the new id. Callers
 * MUST operate on the returned id, not the one they were given.
 */

import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { agents, claims as claimsTable, evidenceBindings, manuals, manualVersions, versionSections } from "@/db/schema";
import { newId } from "@/lib/ids";
import { bindingHash } from "@/lib/crypto/hash";
import { renderO8, renderS7 } from "@/lib/ai/render-templates";
import { reviewCadenceDaysForTier } from "@/lib/agents";
import { stripHumanEditedMarker, withHumanEditedMarker } from "@/lib/manual-render";

export interface EnsureEditableResult {
  versionId: string;
  forked: boolean;
  versionNo: number;
}

export async function ensureEditableVersion(orgId: string, versionId: string, actorUserId: string): Promise<EnsureEditableResult> {
  const version = await db.query.manualVersions.findFirst({ where: and(eq(manualVersions.id, versionId), eq(manualVersions.orgId, orgId)) });
  if (!version) throw new Error("Manual version not found.");
  if (version.status !== "certified") return { versionId, forked: false, versionNo: version.versionNo };

  const manual = await db.query.manuals.findFirst({ where: and(eq(manuals.id, version.manualId), eq(manuals.orgId, orgId)) });
  if (!manual) throw new Error("Parent manual not found.");
  const agent = await db.query.agents.findFirst({ where: and(eq(agents.id, manual.agentId), eq(agents.orgId, orgId)) });
  if (!agent) throw new Error("Parent agent not found.");
  const tier = agent.riskTier as 1 | 2 | 3;
  const cadence = reviewCadenceDaysForTier(tier);

  const [sections, claimRows, bindings, siblingVersions] = await Promise.all([
    db.select().from(versionSections).where(eq(versionSections.versionId, versionId)),
    db.select().from(claimsTable).where(eq(claimsTable.versionId, versionId)),
    db.select().from(evidenceBindings).where(eq(evidenceBindings.versionId, versionId)),
    db.select({ versionNo: manualVersions.versionNo }).from(manualVersions).where(eq(manualVersions.manualId, version.manualId)),
  ]);
  const nextVersionNo = siblingVersions.reduce((max, v) => Math.max(max, v.versionNo), 0) + 1;
  const newVersionId = newId();
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx.insert(manualVersions).values({
      id: newVersionId,
      manualId: version.manualId,
      orgId,
      versionNo: nextVersionNo,
      status: "draft",
      content: version.content,
      contentHash: null,
      prevVersionId: version.id,
      prevContentHash: version.contentHash,
      generatedBy: "hybrid",
      modelId: version.modelId,
      generationRunId: null,
      createdBy: actorUserId,
    });

    if (sections.length > 0) {
      await tx.insert(versionSections).values(
        sections.map((s) => {
          const rendered = s.sectionKey === "O8" || s.sectionKey === "S7";
          const bodyMd = !rendered
            ? s.bodyMd
            : s.sectionKey === "O8"
              ? renderO8({ versionNo: nextVersionNo, modelId: version.modelId ?? "unknown", generatedAt: now, reviewCadenceDays: cadence })
              : renderS7({ agentName: agent.name, versionNo: nextVersionNo });
          return {
            id: newId(),
            versionId: newVersionId,
            orgId,
            sectionKey: s.sectionKey,
            audience: s.audience,
            ordinal: s.ordinal,
            title: s.title,
            bodyMd,
            isRequired: s.isRequired,
            completeness: s.completeness,
            lastEditedBy: rendered ? null : s.lastEditedBy,
            lastEditedAt: rendered ? null : s.lastEditedAt,
          };
        })
      );
    }

    if (claimRows.length > 0) {
      await tx.insert(claimsTable).values(
        claimRows.map((c) => ({
          id: newId(),
          versionId: newVersionId,
          orgId,
          sectionKey: c.sectionKey,
          claimKey: c.claimKey,
          claimText: c.claimText,
          requiresEvidence: c.requiresEvidence,
          grounded: c.grounded,
          gapQuestion: c.gapQuestion,
          satisfied: c.satisfied,
          satisfiedAt: c.satisfiedAt,
        }))
      );
    }

    if (bindings.length > 0) {
      await tx.insert(evidenceBindings).values(
        bindings.map((b) => ({
          id: newId(),
          orgId,
          versionId: newVersionId,
          sectionKey: b.sectionKey,
          claimKey: b.claimKey,
          evidenceItemId: b.evidenceItemId,
          evidenceSha256AtBind: b.evidenceSha256AtBind,
          bindingNote: b.bindingNote,
          bindingHash: bindingHash(b.evidenceSha256AtBind, newVersionId, b.sectionKey, b.claimKey),
          boundBy: b.boundBy,
        }))
      );
    }
  });

  return { versionId: newVersionId, forked: true, versionNo: nextVersionNo };
}

export interface SaveSectionResult {
  targetVersionId: string;
  forked: boolean;
}

/** Full replace of a section's body (the /edit editor). Forks first if the version is certified. */
export async function saveSectionBody(
  orgId: string,
  versionId: string,
  sectionKey: string,
  newBodyMd: string,
  actorUserId: string
): Promise<SaveSectionResult> {
  const { versionId: targetVersionId, forked } = await ensureEditableVersion(orgId, versionId, actorUserId);
  const now = new Date();
  const marked = withHumanEditedMarker(newBodyMd, now);

  const result = await db
    .update(versionSections)
    .set({ bodyMd: marked, lastEditedBy: actorUserId, lastEditedAt: now })
    .where(and(eq(versionSections.versionId, targetVersionId), eq(versionSections.sectionKey, sectionKey), eq(versionSections.orgId, orgId)))
    .returning({ id: versionSections.id });

  if (result.length === 0) throw new Error("That section has not been generated on this version yet.");

  return { targetVersionId, forked };
}

export interface AnswerGapResult {
  targetVersionId: string;
  forked: boolean;
}

/** Appends a gap answer to a section's body and grounds the matching claim. Forks first if the version is certified. */
export async function answerGap(
  orgId: string,
  versionId: string,
  sectionKey: string,
  claimKey: string,
  answerText: string,
  actorUserId: string
): Promise<AnswerGapResult> {
  const trimmed = answerText.trim();
  if (!trimmed) throw new Error("Answer cannot be empty.");

  const { versionId: targetVersionId, forked } = await ensureEditableVersion(orgId, versionId, actorUserId);
  const now = new Date();

  const section = await db.query.versionSections.findFirst({
    where: and(eq(versionSections.versionId, targetVersionId), eq(versionSections.sectionKey, sectionKey), eq(versionSections.orgId, orgId)),
  });
  if (!section) throw new Error("That section has not been generated on this version yet.");

  const claim = await db.query.claims.findFirst({
    where: and(eq(claimsTable.versionId, targetVersionId), eq(claimsTable.claimKey, claimKey), eq(claimsTable.orgId, orgId)),
  });
  if (!claim) throw new Error("That claim could not be found on this version.");

  const { body } = stripHumanEditedMarker(section.bodyMd);
  const appended = `${body}\n\n**Gap answered — ${claim.claimText}:** ${trimmed}`;
  const marked = withHumanEditedMarker(appended, now);

  await db.transaction(async (tx) => {
    await tx.update(versionSections).set({ bodyMd: marked, lastEditedBy: actorUserId, lastEditedAt: now }).where(eq(versionSections.id, section.id));
    await tx.update(claimsTable).set({ grounded: true, gapQuestion: null }).where(eq(claimsTable.id, claim.id));

    // Recompute this section's cached completeness from the now-grounded claim set.
    const currentClaims = await tx
      .select()
      .from(claimsTable)
      .where(and(eq(claimsTable.versionId, targetVersionId), eq(claimsTable.sectionKey, sectionKey)));
    const allGrounded = currentClaims.every((c) => (c.id === claim.id ? true : c.grounded));
    await tx.update(versionSections).set({ completeness: allGrounded ? "complete" : "gap" }).where(eq(versionSections.id, section.id));
  });

  return { targetVersionId, forked };
}
