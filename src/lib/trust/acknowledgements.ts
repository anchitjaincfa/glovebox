/**
 * Staff acknowledgements — the signing surface for S7 ("Your
 * acknowledgement"). Each acknowledgement is signed over its own payload
 * (independent of the ledger's chain signature) so a single ack row can be
 * verified in isolation, then also chained via appendSnapshot for the
 * org-wide audit trail.
 */

import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { acknowledgements, memberships, type audience as audienceEnum } from "@/db/schema";
import { newId } from "@/lib/ids";
import { canonicalHash } from "@/lib/crypto/hash";
import { hmacSignHex, currentSigningKeyId } from "@/lib/crypto/sign";
import { appendSnapshot } from "./ledger";

export type Audience = (typeof audienceEnum.enumValues)[number];

export interface RecordAcknowledgementInput {
  orgId: string;
  versionId: string;
  userId: string;
  audience: Audience;
  statementText: string;
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

export type RecordAcknowledgementResult = { ok: true; id: string; alreadyAcknowledged: boolean };

/** Idempotent: re-acknowledging the same (version, user, audience) just returns the existing row. */
export async function recordAcknowledgement(input: RecordAcknowledgementInput): Promise<RecordAcknowledgementResult> {
  const existing = await db.query.acknowledgements.findFirst({
    where: and(
      eq(acknowledgements.versionId, input.versionId),
      eq(acknowledgements.userId, input.userId),
      eq(acknowledgements.audience, input.audience)
    ),
  });
  if (existing) return { ok: true, id: existing.id, alreadyAcknowledged: true };

  const signingKeyId = currentSigningKeyId();
  const payload = {
    orgId: input.orgId,
    versionId: input.versionId,
    userId: input.userId,
    audience: input.audience,
    statementText: input.statementText,
  };
  const ackHash = canonicalHash(payload);
  const ackSignature = hmacSignHex(ackHash, signingKeyId);
  const id = newId();

  await db.insert(acknowledgements).values({
    id,
    orgId: input.orgId,
    versionId: input.versionId,
    userId: input.userId,
    audience: input.audience,
    statementText: input.statementText,
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null,
    ackHash,
    ackSignature,
    signingKeyId,
  });

  await appendSnapshot({
    orgId: input.orgId,
    eventType: "acknowledgement.recorded",
    subjectType: "acknowledgement",
    subjectId: id,
    payload: { versionId: input.versionId, userId: input.userId, audience: input.audience, ackHash },
    actorUserId: input.userId,
    actorIp: input.ip ?? null,
    requestId: input.requestId ?? null,
  });

  return { ok: true, id, alreadyAcknowledged: false };
}

export interface AckCoverage {
  audience: Audience;
  acknowledged: number;
  total: number;
}

/**
 * Per-audience coverage for a version: distinct acknowledgers over active
 * org members eligible to acknowledge (every role except the time-boxed
 * external auditor, per policy.ts rule 6).
 */
export async function computeAckCoverage(orgId: string, versionId: string): Promise<AckCoverage[]> {
  const totalRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(memberships)
    .where(and(eq(memberships.orgId, orgId), eq(memberships.status, "active"), sql`${memberships.role} <> 'auditor'`));
  const total = totalRows[0]?.count ?? 0;

  const rows = await db
    .select({ audience: acknowledgements.audience, count: sql<number>`count(distinct ${acknowledgements.userId})::int` })
    .from(acknowledgements)
    .where(eq(acknowledgements.versionId, versionId))
    .groupBy(acknowledgements.audience);
  const byAudience = new Map(rows.map((r) => [r.audience, r.count]));

  return (["owner", "staff", "it"] as const).map((a) => ({ audience: a, acknowledged: byAudience.get(a) ?? 0, total }));
}

export async function listAcknowledgementsForVersion(orgId: string, versionId: string) {
  return db.select().from(acknowledgements).where(and(eq(acknowledgements.orgId, orgId), eq(acknowledgements.versionId, versionId)));
}

export async function getAcknowledgement(orgId: string, versionId: string, userId: string, audience: Audience) {
  return db.query.acknowledgements.findFirst({
    where: and(
      eq(acknowledgements.orgId, orgId),
      eq(acknowledgements.versionId, versionId),
      eq(acknowledgements.userId, userId),
      eq(acknowledgements.audience, audience)
    ),
  });
}

/** Firm-wide matrix: every active (non-auditor) member x whether they've acknowledged the current version of every manual they're relevant to. Used by /app/[org]/acknowledgements. */
export async function listOrgAcknowledgements(orgId: string) {
  return db
    .select()
    .from(acknowledgements)
    .where(eq(acknowledgements.orgId, orgId));
}
