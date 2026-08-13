/**
 * Attestation rows — the durable, signed record of "a named human affirmed
 * X, verified this way, at this time." certify.ts writes one of these for
 * every certification; exception approval / evidence review flows could
 * write more later against the same `subject`/`subjectId` shape.
 */

import "server-only";
import { db } from "@/db";
import { attestations, type attestationMethod, type attestationSubject } from "@/db/schema";
import { newId } from "@/lib/ids";
import { canonicalHash } from "@/lib/crypto/hash";
import { hmacSignHex, currentSigningKeyId } from "@/lib/crypto/sign";
import type { DbClient } from "./ledger";

export type AttestationSubject = (typeof attestationSubject.enumValues)[number];
export type AttestationMethod = (typeof attestationMethod.enumValues)[number];

export interface WriteAttestationInput {
  orgId: string;
  versionId: string;
  subject: AttestationSubject;
  subjectId: string;
  statement: string;
  attestorUserId: string;
  attestorNameSnapshot: string;
  attestorTitleSnapshot?: string | null;
  attestorEmailSnapshot: string;
  method: AttestationMethod;
  ip?: string | null;
  userAgent?: string | null;
}

export interface WrittenAttestation {
  id: string;
  payloadHash: string;
  signature: string;
  signingKeyId: string;
}

/** Inserts one attestation row, signed over its own canonical payload. Accepts a `tx` to join a caller's transaction (certify.ts). */
export async function writeAttestation(input: WriteAttestationInput, client: DbClient = db): Promise<WrittenAttestation> {
  const signingKeyId = currentSigningKeyId();
  const payload = {
    orgId: input.orgId,
    versionId: input.versionId,
    subject: input.subject,
    subjectId: input.subjectId,
    statement: input.statement,
    attestorUserId: input.attestorUserId,
    attestorEmailSnapshot: input.attestorEmailSnapshot,
  };
  const payloadHash = canonicalHash(payload);
  const signature = hmacSignHex(payloadHash, signingKeyId);
  const id = newId();

  await client.insert(attestations).values({
    id,
    orgId: input.orgId,
    versionId: input.versionId,
    subject: input.subject,
    subjectId: input.subjectId,
    statement: input.statement,
    attestorUserId: input.attestorUserId,
    attestorNameSnapshot: input.attestorNameSnapshot,
    attestorTitleSnapshot: input.attestorTitleSnapshot ?? null,
    attestorEmailSnapshot: input.attestorEmailSnapshot,
    method: input.method,
    ip: input.ip ?? null,
    userAgent: input.userAgent ?? null,
    payloadHash,
    signature,
    signingKeyId,
  });

  return { id, payloadHash, signature, signingKeyId };
}
