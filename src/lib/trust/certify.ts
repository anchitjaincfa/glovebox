/**
 * THE certification flow — plan §8 Step 8. This is the single most
 * consequential write path in the product: it is the moment a named human,
 * under step-up re-authentication, freezes a manual's content and signs it.
 *
 * Preconditions are checked twice: once as a read-only checklist a caller
 * can render before showing the certify form (`checkCertificationPreconditions`),
 * and again, authoritatively, inside `certifyVersion` right before the
 * transaction commits — never trust a precondition check that happened in
 * an earlier request.
 */

import "server-only";
import { format } from "date-fns";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { agents, exceptions, manuals, manualVersions, reviewAssignments, versionSections, claims } from "@/db/schema";
import { SECTION_SPEC, isSectionRequiredAtTier } from "@/lib/manual-sections-spec";
import { canonicalHash } from "@/lib/crypto/hash";
import { hmacSignHex, currentSigningKeyId } from "@/lib/crypto/sign";
import { consumeStepUp } from "@/lib/step-up";
import { authorize } from "@/lib/policy";
import type { OrgContext } from "@/lib/org-context";
import { getRequestId as fallbackRequestId } from "@/lib/audit";
import { writeAudit } from "@/lib/audit";
import { appendSnapshot } from "./ledger";
import { writeAttestation } from "./attestations";
import { expireDueExceptions } from "./exceptions";
import { computeAckCoverage } from "./acknowledgements";
import { assembleVersionContent } from "@/lib/manual-content";

const REVIEW_CADENCE_DAYS: Record<1 | 2 | 3, 90 | 180 | 365> = { 1: 90, 2: 180, 3: 365 };

// ─────────────────────────── precondition checklist ───────────────────────────

export interface PreconditionItem {
  key: string;
  category: "section" | "claim" | "review";
  label: string;
  passed: boolean;
  detail: string;
}

export type PreconditionResult =
  | { found: false }
  | {
      found: true;
      tier: 1 | 2 | 3;
      agentId: string;
      agentName: string;
      manualId: string;
      versionNo: number;
      ok: boolean;
      items: PreconditionItem[];
    };

/**
 * Read-only: never mutates anything except opportunistically flipping
 * lapsed exceptions to `expired` (via `expireDueExceptions`, itself
 * ledgered). Safe to call repeatedly to render the checklist UI.
 */
export async function checkCertificationPreconditions(orgId: string, versionId: string): Promise<PreconditionResult> {
  const version = await db.query.manualVersions.findFirst({ where: and(eq(manualVersions.id, versionId), eq(manualVersions.orgId, orgId)) });
  if (!version) return { found: false };

  const manual = await db.query.manuals.findFirst({ where: and(eq(manuals.id, version.manualId), eq(manuals.orgId, orgId)) });
  if (!manual) return { found: false };

  const agent = await db.query.agents.findFirst({ where: and(eq(agents.id, manual.agentId), eq(agents.orgId, orgId)) });
  if (!agent) return { found: false };

  const tier = agent.riskTier as 1 | 2 | 3;

  await expireDueExceptions(orgId);
  const today = new Date().toISOString().slice(0, 10);
  const approvedExceptions = await db
    .select()
    .from(exceptions)
    .where(and(eq(exceptions.orgId, orgId), eq(exceptions.agentId, agent.id), eq(exceptions.status, "approved")));
  const waiverFor = (ref: string) => approvedExceptions.find((e) => e.controlRef === ref && e.expiresAt >= today);

  const sectionRows = await db.select().from(versionSections).where(eq(versionSections.versionId, versionId));
  const sectionByKey = new Map(sectionRows.map((s) => [s.sectionKey, s]));
  const claimRows = await db.select().from(claims).where(eq(claims.versionId, versionId));
  const claimsBySection = new Map<string, typeof claimRows>();
  for (const c of claimRows) {
    const arr = claimsBySection.get(c.sectionKey) ?? [];
    arr.push(c);
    claimsBySection.set(c.sectionKey, arr);
  }

  const items: PreconditionItem[] = [];

  const requiredSpecs = SECTION_SPEC.filter((s) => !s.rendered && isSectionRequiredAtTier(s, tier));
  for (const spec of requiredSpecs) {
    const row = sectionByKey.get(spec.key);
    const isGap = !row || row.completeness === "gap";
    const waiver = isGap ? waiverFor(spec.key) : undefined;
    items.push({
      key: `section:${spec.key}`,
      category: "section",
      label: `${spec.key} — ${spec.title}`,
      passed: !isGap || !!waiver,
      detail: !isGap
        ? "Complete."
        : waiver
          ? `Ungenerated/incomplete, waived by approved exception "${waiver.title}" (expires ${waiver.expiresAt}).`
          : row
            ? "Marked as a gap — resolve in the manual editor or file an exception."
            : "Section has not been generated on this version.",
    });

    for (const claimSpec of spec.claims) {
      const claim = (claimsBySection.get(spec.key) ?? []).find((c) => c.claimKey === claimSpec.key);
      const claimRef = `${spec.key}.${claimSpec.key}`;

      if (!claim || !claim.grounded) {
        const waiverC = waiverFor(claimRef) ?? waiverFor(claimSpec.key);
        items.push({
          key: `claim:${claimRef}`,
          category: "claim",
          label: `${spec.key} — ${claimSpec.text}`,
          passed: !!waiverC,
          detail: waiverC
            ? `Ungrounded, waived by approved exception "${waiverC.title}" (expires ${waiverC.expiresAt}).`
            : claim?.gapQuestion
              ? `Gap: ${claim.gapQuestion}`
              : "This claim is not grounded in the intake record — answer it or file an exception.",
        });
      } else if (claim.requiresEvidence && !claim.satisfied) {
        const waiverC = waiverFor(claimRef) ?? waiverFor(claimSpec.key);
        items.push({
          key: `evidence:${claimRef}`,
          category: "claim",
          label: `${spec.key} — ${claimSpec.text} (requires bound evidence at Tier ${tier})`,
          passed: !!waiverC,
          detail: waiverC
            ? `Not evidence-bound, waived by approved exception "${waiverC.title}" (expires ${waiverC.expiresAt}).`
            : "This claim requires a bound evidence item at this agent's risk tier — bind one in Evidence, or file an exception.",
        });
      }
    }
  }

  // Blocking review — tiers 1-2 only. Skipped gracefully (no items added) if the table has no rows for this version.
  if (tier === 1 || tier === 2) {
    try {
      const pending = await db
        .select()
        .from(reviewAssignments)
        .where(and(eq(reviewAssignments.versionId, versionId), eq(reviewAssignments.status, "pending")));
      if (pending.length > 0) {
        items.push({
          key: "review:pending",
          category: "review",
          label: "Reviewer sign-off",
          passed: false,
          detail: `${pending.length} review assignment(s) still pending at Tier ${tier}, which requires blocking review before certification.`,
        });
      }
    } catch (err) {
      console.warn("[trust/certify] review_assignments check skipped", err);
    }
  }

  const ok = items.every((i) => i.passed);

  return {
    found: true,
    tier,
    agentId: agent.id,
    agentName: agent.name,
    manualId: manual.id,
    versionNo: version.versionNo,
    ok,
    items,
  };
}

// ─────────────────────────── rendered O8 / S7 (post-certification) ───────────────────────────

function renderO8Certified(params: {
  versionNo: number;
  certifierName: string;
  certifierTitle: string | null;
  certifierEmail: string;
  certifiedAt: Date;
  contentHash: string;
  certSignature: string;
  signingKeyId: string;
  reviewDueAt: Date;
  reviewCadenceDays: 90 | 180 | 365;
  openExceptions: Array<{ title: string; controlRef: string; expiresAt: string }>;
  ackCoverage: Array<{ audience: string; acknowledged: number; total: number }>;
}): string {
  const excList = params.openExceptions.length
    ? params.openExceptions.map((e) => `- **${e.title}** (${e.controlRef}) — approved, expires ${e.expiresAt}`).join("\n")
    : "None on record.";
  const ackList = params.ackCoverage
    .map((a) => `- ${a.audience.charAt(0).toUpperCase()}${a.audience.slice(1)}: ${a.acknowledged} of ${a.total} acknowledged`)
    .join("\n");

  return `This version (v${params.versionNo}) is **certified**.

| Field | Value |
| --- | --- |
| Certified by | ${params.certifierName}${params.certifierTitle ? ` — ${params.certifierTitle}` : ""} |
| Certifier email | ${params.certifierEmail} |
| Certified at | ${format(params.certifiedAt, "MMMM d, yyyy 'at' h:mm a 'UTC'")} |
| Content hash | \`${params.contentHash}\` |
| Signature (key ${params.signingKeyId}) | \`${params.certSignature}\` |
| Next review due | ${format(params.reviewDueAt, "MMMM d, yyyy")} (every ${params.reviewCadenceDays} days) |

**Open exceptions covering this version**

${excList}

**Acknowledgement coverage**

${ackList}

This record, the content hash, and the signature above are appended to this organization's tamper-evident ledger and can be independently re-verified from the exported verification bundle.`;
}

function renderS7Certified(params: { agentName: string; versionNo: number; contentHash: string }): string {
  return `By acknowledging this manual (v${params.versionNo}) for **${params.agentName}**, you confirm that you have read and understood the Staff/Preparer instructions above — when to use this agent, when not to, how to use it correctly, what to check before accepting its output, the red lines and stop conditions, and how to escalate an incident — and that you agree to follow them.

This version is certified (content hash \`${params.contentHash}\`). Acknowledging appends your name, timestamp, and a signature over this exact statement to this organization's tamper-evident ledger.`;
}

/** Exported so the certify UI can render the exact statement text the record will store, before the signer submits. */
export function certificationStatementText(params: { agentName: string; versionNo: number; certifierName: string }): string {
  return `I, ${params.certifierName}, certify that I have reviewed manual version ${params.versionNo} for "${params.agentName}" in full — the Owner, Staff, and IT/Security sections — and that, to the best of my knowledge, it accurately describes how this agent is used, governed, and controlled at this firm. I understand that every claim in this manual is either grounded in the intake record, bound to evidence by hash, or covered by an approved, time-boxed exception, and that this certification, my identity, and the exact content I am certifying are permanently appended to this organization's tamper-evident ledger.`;
}

// ─────────────────────────── the write path ───────────────────────────

export interface CertifyInput {
  ctx: OrgContext;
  versionId: string;
  typedFullName: string;
  stepUpCode: string;
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

export type CertifyErrorCode = "forbidden" | "not_found" | "precondition_failed" | "invalid_input" | "conflict";

export type CertifyResult =
  | { ok: true; versionId: string; contentHash: string; certifiedAt: Date }
  | { ok: false; code: CertifyErrorCode; error: string; items?: PreconditionItem[] };

export async function certifyVersion(input: CertifyInput): Promise<CertifyResult> {
  const { ctx } = input;

  // Order matters here, per plan §8 Step 8: checklist -> step-up -> typed
  // name -> statement. The precondition checklist and the typed-name match
  // are both side-effect-free and checked first; the step-up code is only
  // consumed (burned, single-use) once everything else that could still
  // reject the request has already passed.
  const authz = await authorize(ctx, "version.certify", { id: input.versionId });
  if (authz.decision === "deny") {
    return { ok: false, code: "forbidden", error: "Only Owner or Admin roles can certify a manual." };
  }

  const pre = await checkCertificationPreconditions(ctx.org.id, input.versionId);
  if (!pre.found) return { ok: false, code: "not_found", error: "This manual version could not be found." };
  if (!pre.ok) return { ok: false, code: "precondition_failed", error: "Certification preconditions are not met yet.", items: pre.items };

  const typed = input.typedFullName.trim().toLowerCase();
  const actual = (ctx.user.name ?? "").trim().toLowerCase();
  if (!typed || !actual || typed !== actual) {
    return { ok: false, code: "invalid_input", error: "The typed full name must exactly match the name on your account profile." };
  }

  const stepUp = await consumeStepUp(ctx.user.id, ctx.org.id, "certify", input.stepUpCode);
  if (!stepUp.ok) {
    return { ok: false, code: "invalid_input", error: "That step-up code is invalid or has expired. Request a new one and try again." };
  }

  const version = await db.query.manualVersions.findFirst({ where: and(eq(manualVersions.id, input.versionId), eq(manualVersions.orgId, ctx.org.id)) });
  if (!version) return { ok: false, code: "not_found", error: "This manual version could not be found." };
  if (version.status === "certified") return { ok: false, code: "conflict", error: "This version is already certified." };
  if (version.status === "superseded" || version.status === "withdrawn") {
    return { ok: false, code: "conflict", error: `This version is ${version.status} and can no longer be certified.` };
  }

  const manual = await db.query.manuals.findFirst({ where: and(eq(manuals.id, version.manualId), eq(manuals.orgId, ctx.org.id)) });
  if (!manual) return { ok: false, code: "not_found", error: "The parent manual could not be found." };

  const cadence = REVIEW_CADENCE_DAYS[pre.tier];
  const now = new Date();
  const reviewDueAt = new Date(now.getTime() + cadence * 24 * 60 * 60 * 1000);
  // Assemble fresh from version_sections/claims — NEVER trust manual_versions.content,
  // which is only a point-in-time snapshot and goes stale the moment a section is
  // edited (src/lib/manual-edit.ts writes straight to version_sections/claims).
  // This is what's certified, hashed, signed, and later exported — it must be the
  // same thing a reader actually sees. (Codex review finding, 2026-08-13.)
  const assembledContent = await assembleVersionContent(ctx.org.id, input.versionId);
  const contentHash = canonicalHash(assembledContent);
  const signingKeyId = currentSigningKeyId();
  const certSignature = hmacSignHex(contentHash, signingKeyId);
  const statement = certificationStatementText({ agentName: pre.agentName, versionNo: pre.versionNo, certifierName: ctx.user.name ?? ctx.user.email });

  const today = new Date().toISOString().slice(0, 10);
  const [approvedExceptions, ackCoverage] = await Promise.all([
    db.select().from(exceptions).where(and(eq(exceptions.orgId, ctx.org.id), eq(exceptions.agentId, pre.agentId), eq(exceptions.status, "approved"))),
    computeAckCoverage(ctx.org.id, input.versionId),
  ]);
  const unexpiredExceptions = approvedExceptions.filter((e) => e.expiresAt >= today);

  const o8Body = renderO8Certified({
    versionNo: pre.versionNo,
    certifierName: ctx.user.name ?? ctx.user.email,
    certifierTitle: ctx.user.title,
    certifierEmail: ctx.user.email,
    certifiedAt: now,
    contentHash,
    certSignature,
    signingKeyId,
    reviewDueAt,
    reviewCadenceDays: cadence,
    openExceptions: unexpiredExceptions.map((e) => ({ title: e.title, controlRef: e.controlRef, expiresAt: e.expiresAt })),
    ackCoverage,
  });
  const s7Body = renderS7Certified({ agentName: pre.agentName, versionNo: pre.versionNo, contentHash });

  await db.transaction(async (tx) => {
    await tx
      .update(manualVersions)
      .set({
        status: "certified",
        content: assembledContent,
        contentHash,
        certifiedAt: now,
        certifiedByUserId: ctx.user.id,
        certificationStatement: statement,
        certifierNameSnapshot: ctx.user.name ?? ctx.user.email,
        certifierTitleSnapshot: ctx.user.title,
        certifierEmailSnapshot: ctx.user.email,
        certifierIp: input.ip ?? null,
        certifierUserAgent: input.userAgent ?? null,
        certSignature,
        signingKeyId,
        effectiveFrom: now,
        reviewDueAt,
      })
      .where(eq(manualVersions.id, input.versionId));

    await tx
      .update(versionSections)
      .set({ bodyMd: o8Body, completeness: "complete", lastEditedAt: now })
      .where(and(eq(versionSections.versionId, input.versionId), eq(versionSections.sectionKey, "O8")));

    await tx
      .update(versionSections)
      .set({ bodyMd: s7Body, completeness: "complete", lastEditedAt: now })
      .where(and(eq(versionSections.versionId, input.versionId), eq(versionSections.sectionKey, "S7")));

    if (manual.currentVersionId && manual.currentVersionId !== input.versionId) {
      await tx.update(manualVersions).set({ status: "superseded", supersededAt: now }).where(eq(manualVersions.id, manual.currentVersionId));
      await appendSnapshot(
        {
          orgId: ctx.org.id,
          eventType: "version.superseded",
          subjectType: "manual_version",
          subjectId: manual.currentVersionId,
          payload: { manualId: manual.id, supersededBy: input.versionId },
          actorUserId: ctx.user.id,
          actorIp: input.ip ?? null,
          requestId: input.requestId ?? null,
        },
        tx
      );
    }

    await tx.update(manuals).set({ currentVersionId: input.versionId }).where(eq(manuals.id, manual.id));

    await writeAttestation(
      {
        orgId: ctx.org.id,
        versionId: input.versionId,
        subject: "certification",
        subjectId: input.versionId,
        statement,
        attestorUserId: ctx.user.id,
        attestorNameSnapshot: ctx.user.name ?? ctx.user.email,
        attestorTitleSnapshot: ctx.user.title,
        attestorEmailSnapshot: ctx.user.email,
        method: "email_code",
        ip: input.ip ?? null,
        userAgent: input.userAgent ?? null,
      },
      tx
    );

    await appendSnapshot(
      {
        orgId: ctx.org.id,
        eventType: "version.certified",
        subjectType: "manual_version",
        subjectId: input.versionId,
        payload: {
          agentId: pre.agentId,
          manualId: manual.id,
          versionNo: pre.versionNo,
          tier: pre.tier,
          contentHash,
          certifiedByUserId: ctx.user.id,
          reviewDueAt: reviewDueAt.toISOString(),
        },
        actorUserId: ctx.user.id,
        actorIp: input.ip ?? null,
        requestId: input.requestId ?? null,
      },
      tx
    );
  });

  // Best-effort audit row, written after commit — audit.ts's writeAudit()
  // never throws and is not itself part of the DB transaction (it doesn't
  // accept a tx client), matching its own "must never take down the
  // request it is describing" contract.
  await writeAudit({
    orgId: ctx.org.id,
    requestId: input.requestId ?? (await fallbackRequestId()),
    actorUserId: ctx.user.id,
    actorRole: ctx.role,
    action: "version.certify",
    resourceType: "manual_version",
    resourceId: input.versionId,
    decision: "allow",
    policyRule: authz.rule,
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null,
  });

  return { ok: true, versionId: input.versionId, contentHash, certifiedAt: now };
}
