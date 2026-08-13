/**
 * Evidence <-> claim bindings. Binding an evidence item to a claim is what
 * flips `claims.satisfied`, which certify.ts's precondition check reads.
 * Every bind/unbind is appended to the ledger — this is the mechanic the
 * whole "evidence-bound claim" story rests on.
 */

import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { claims, evidenceBindings, evidenceItems, manualVersions } from "@/db/schema";
import { newId } from "@/lib/ids";
import { bindingHash as computeBindingHash } from "@/lib/crypto/hash";
import { appendSnapshot } from "./ledger";

export interface BindEvidenceInput {
  orgId: string;
  versionId: string;
  sectionKey: string;
  claimKey: string;
  evidenceItemId: string;
  boundBy: string | null;
  note?: string | null;
  requestId?: string | null;
  actorIp?: string | null;
}

export type BindEvidenceResult =
  | { ok: true; bindingId: string; bindingHash: string }
  | { ok: false; error: string };

export async function bindEvidence(input: BindEvidenceInput): Promise<BindEvidenceResult> {
  // Certified versions are immutable (plan invariant #3). Binding or
  // unbinding evidence changes claims.satisfied, which is part of what got
  // certified — allowing it post-certification would let a certified
  // version silently stop meeting its own preconditions while keeping its
  // original content hash and signature. (Codex review finding, 2026-08-13.)
  const versionForBind = await db.query.manualVersions.findFirst({
    where: and(eq(manualVersions.id, input.versionId), eq(manualVersions.orgId, input.orgId)),
  });
  if (!versionForBind) return { ok: false, error: "Manual version not found." };
  if (versionForBind.status !== "draft" && versionForBind.status !== "in_review") {
    return { ok: false, error: `This version is ${versionForBind.status} and its evidence bindings can no longer be changed. Edit a section to fork a new draft first.` };
  }

  const evidence = await db.query.evidenceItems.findFirst({
    where: and(eq(evidenceItems.id, input.evidenceItemId), eq(evidenceItems.orgId, input.orgId)),
  });
  if (!evidence) return { ok: false, error: "Evidence item not found in this organization." };

  const claim = await db.query.claims.findFirst({
    where: and(eq(claims.versionId, input.versionId), eq(claims.claimKey, input.claimKey), eq(claims.orgId, input.orgId)),
  });
  if (!claim) return { ok: false, error: "Claim not found on this manual version." };

  const hash = computeBindingHash(evidence.sha256, input.versionId, input.sectionKey, input.claimKey);
  const id = newId();

  try {
    await db.insert(evidenceBindings).values({
      id,
      orgId: input.orgId,
      versionId: input.versionId,
      sectionKey: input.sectionKey,
      claimKey: input.claimKey,
      evidenceItemId: input.evidenceItemId,
      evidenceSha256AtBind: evidence.sha256,
      bindingNote: input.note ?? null,
      bindingHash: hash,
      boundBy: input.boundBy,
    });
  } catch (err) {
    console.error("[trust/bindings] insert failed", err);
    return { ok: false, error: "This evidence item is already bound to this claim." };
  }

  await db.update(claims).set({ satisfied: true, satisfiedAt: new Date() }).where(eq(claims.id, claim.id));

  await appendSnapshot({
    orgId: input.orgId,
    eventType: "evidence.bound",
    subjectType: "claim",
    subjectId: claim.id,
    payload: {
      versionId: input.versionId,
      sectionKey: input.sectionKey,
      claimKey: input.claimKey,
      evidenceItemId: input.evidenceItemId,
      evidenceSha256: evidence.sha256,
      bindingHash: hash,
    },
    actorUserId: input.boundBy,
    actorIp: input.actorIp ?? null,
    requestId: input.requestId ?? null,
  });

  return { ok: true, bindingId: id, bindingHash: hash };
}

export interface UnbindEvidenceInput {
  orgId: string;
  bindingId: string;
  actorUserId?: string | null;
  requestId?: string | null;
  actorIp?: string | null;
}

export type UnbindEvidenceResult = { ok: true } | { ok: false; error: string };

export async function unbindEvidence(input: UnbindEvidenceInput): Promise<UnbindEvidenceResult> {
  const binding = await db.query.evidenceBindings.findFirst({
    where: and(eq(evidenceBindings.id, input.bindingId), eq(evidenceBindings.orgId, input.orgId)),
  });
  if (!binding) return { ok: false, error: "Binding not found." };

  const versionForUnbind = await db.query.manualVersions.findFirst({
    where: and(eq(manualVersions.id, binding.versionId), eq(manualVersions.orgId, input.orgId)),
  });
  if (versionForUnbind && versionForUnbind.status !== "draft" && versionForUnbind.status !== "in_review") {
    return { ok: false, error: `This version is ${versionForUnbind.status} and its evidence bindings can no longer be changed. Edit a section to fork a new draft first.` };
  }

  await db.delete(evidenceBindings).where(eq(evidenceBindings.id, binding.id));

  const remaining = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(evidenceBindings)
    .where(and(eq(evidenceBindings.versionId, binding.versionId), eq(evidenceBindings.claimKey, binding.claimKey)));

  if ((remaining[0]?.count ?? 0) === 0) {
    await db
      .update(claims)
      .set({ satisfied: false, satisfiedAt: null })
      .where(and(eq(claims.versionId, binding.versionId), eq(claims.claimKey, binding.claimKey), eq(claims.orgId, input.orgId)));
  }

  await appendSnapshot({
    orgId: input.orgId,
    eventType: "evidence.unbound",
    subjectType: "claim",
    subjectId: binding.claimKey,
    payload: {
      versionId: binding.versionId,
      sectionKey: binding.sectionKey,
      claimKey: binding.claimKey,
      evidenceItemId: binding.evidenceItemId,
    },
    actorUserId: input.actorUserId ?? null,
    actorIp: input.actorIp ?? null,
    requestId: input.requestId ?? null,
  });

  return { ok: true };
}

export async function listBindingsForVersion(orgId: string, versionId: string) {
  return db
    .select({
      id: evidenceBindings.id,
      sectionKey: evidenceBindings.sectionKey,
      claimKey: evidenceBindings.claimKey,
      evidenceItemId: evidenceBindings.evidenceItemId,
      bindingNote: evidenceBindings.bindingNote,
      bindingHash: evidenceBindings.bindingHash,
      boundBy: evidenceBindings.boundBy,
      boundAt: evidenceBindings.boundAt,
      evidenceTitle: evidenceItems.title,
      evidenceFileName: evidenceItems.fileName,
      evidenceSha256: evidenceItems.sha256,
      evidenceKind: evidenceItems.kind,
    })
    .from(evidenceBindings)
    .innerJoin(evidenceItems, eq(evidenceItems.id, evidenceBindings.evidenceItemId))
    .where(and(eq(evidenceBindings.orgId, orgId), eq(evidenceBindings.versionId, versionId)));
}
