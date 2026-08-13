/**
 * The hash-chained snapshot appender. This is THE only code path allowed to
 * write to `snapshots` — every other module (and every other file in this
 * module) that needs to record a ledger event calls `appendSnapshot()`,
 * never `db.insert(snapshots)` directly.
 *
 * One org, one chain. `org_ledger_heads` holds the running (seq, chainHash)
 * head, locked `FOR UPDATE` for the duration of the append so concurrent
 * writers serialize instead of racing on `seq`.
 */

import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orgLedgerHeads, snapshots } from "@/db/schema";
import { newId } from "@/lib/ids";
import { canonicalHash, chainHash as computeChainHash, GENESIS_HASH } from "@/lib/crypto/hash";
import { hmacSignHex, hmacVerify, currentSigningKeyId } from "@/lib/crypto/sign";

/** The transaction-client type accepted by every trust/* writer, so callers
 * that need multiple trust operations in one atomic unit (certify.ts) can
 * open a single `db.transaction()` and thread `tx` through as a savepoint. */
type TxParam = Parameters<typeof db.transaction>[0];
export type DbClient = typeof db | Parameters<TxParam>[0];

export interface AppendSnapshotInput {
  orgId: string;
  eventType: string;
  subjectType: string;
  subjectId: string;
  payload: Record<string, unknown>;
  actorUserId?: string | null;
  actorIp?: string | null;
  requestId?: string | null;
}

export interface AppendedSnapshot {
  id: string;
  seq: number;
  payloadHash: string;
  chainHash: string;
  signature: string;
  signingKeyId: string;
}

/**
 * Appends one event to the org's hash chain. Runs inside its own
 * transaction by default; pass `client` (a `tx` from an in-flight
 * `db.transaction()`) to make the append part of a larger atomic write —
 * drizzle/postgres-js implements nested `transaction()` calls as SQL
 * savepoints, so this stays fully atomic with the caller's other writes.
 */
export async function appendSnapshot(input: AppendSnapshotInput, client: DbClient = db): Promise<AppendedSnapshot> {
  const { orgId, eventType, subjectType, subjectId, payload, actorUserId = null, actorIp = null, requestId = null } = input;

  return client.transaction(async (tx) => {
    let [head] = await tx.select().from(orgLedgerHeads).where(eq(orgLedgerHeads.orgId, orgId)).for("update");

    if (!head) {
      await tx.insert(orgLedgerHeads).values({ orgId, lastSeq: 0, lastChainHash: GENESIS_HASH }).onConflictDoNothing();
      [head] = await tx.select().from(orgLedgerHeads).where(eq(orgLedgerHeads.orgId, orgId)).for("update");
    }
    if (!head) {
      throw new Error(`appendSnapshot: failed to acquire ledger head for org ${orgId}`);
    }

    const nextSeq = head.lastSeq + 1;
    const payloadHash = canonicalHash(payload);
    const hash = computeChainHash(head.lastChainHash, nextSeq, eventType, payloadHash);
    const signingKeyId = currentSigningKeyId();
    const signature = hmacSignHex(hash, signingKeyId);
    const id = newId();

    await tx.insert(snapshots).values({
      id,
      orgId,
      seq: nextSeq,
      eventType,
      subjectType,
      subjectId,
      payload,
      payloadHash,
      prevHash: head.lastChainHash,
      chainHash: hash,
      signature,
      signingKeyId,
      actorUserId,
      actorIp,
      requestId,
    });

    await tx.update(orgLedgerHeads).set({ lastSeq: nextSeq, lastChainHash: hash }).where(eq(orgLedgerHeads.orgId, orgId));

    return { id, seq: nextSeq, payloadHash, chainHash: hash, signature, signingKeyId };
  });
}

export interface VerifyChainResult {
  valid: boolean;
  brokenAtSeq: number | null;
  reason: string | null;
  checked: number;
  headSeq: number;
  headChainHash: string;
}

/**
 * Reads every snapshot for the org in seq order and recomputes the entire
 * chain from scratch — payload hash, chain hash, and HMAC signature — plus
 * cross-checks the recomputed head against `org_ledger_heads`. Returns the
 * first seq where anything diverges from what stored data claims.
 */
export async function verifyChain(orgId: string): Promise<VerifyChainResult> {
  const rows = await db.select().from(snapshots).where(eq(snapshots.orgId, orgId)).orderBy(snapshots.seq);

  let prevHash = GENESIS_HASH;
  let expectedSeq = 1;

  for (const row of rows) {
    if (row.seq !== expectedSeq) {
      return { valid: false, brokenAtSeq: row.seq, reason: `expected seq ${expectedSeq}, found ${row.seq}`, checked: expectedSeq - 1, headSeq: rows.length, headChainHash: prevHash };
    }

    const recomputedPayloadHash = canonicalHash(row.payload);
    if (recomputedPayloadHash !== row.payloadHash) {
      return { valid: false, brokenAtSeq: row.seq, reason: "payload_hash mismatch — payload was altered", checked: expectedSeq - 1, headSeq: rows.length, headChainHash: prevHash };
    }

    if (row.prevHash !== prevHash) {
      return { valid: false, brokenAtSeq: row.seq, reason: "prev_hash does not match the prior row's chain_hash", checked: expectedSeq - 1, headSeq: rows.length, headChainHash: prevHash };
    }

    const recomputedChainHash = computeChainHash(prevHash, row.seq, row.eventType, recomputedPayloadHash);
    if (recomputedChainHash !== row.chainHash) {
      return { valid: false, brokenAtSeq: row.seq, reason: "chain_hash does not recompute from (prev_hash, seq, event_type, payload_hash)", checked: expectedSeq - 1, headSeq: rows.length, headChainHash: prevHash };
    }

    if (!hmacVerify(row.chainHash, row.signature, row.signingKeyId)) {
      return { valid: false, brokenAtSeq: row.seq, reason: "HMAC signature does not verify against the recorded signing key", checked: expectedSeq - 1, headSeq: rows.length, headChainHash: prevHash };
    }

    prevHash = row.chainHash;
    expectedSeq += 1;
  }

  const [head] = await db.select().from(orgLedgerHeads).where(eq(orgLedgerHeads.orgId, orgId));
  const expectedHeadHash = rows.length ? prevHash : GENESIS_HASH;
  if (head && (head.lastSeq !== rows.length || head.lastChainHash !== expectedHeadHash)) {
    return {
      valid: false,
      brokenAtSeq: rows.length + 1,
      reason: "org_ledger_heads does not match the recomputed chain tail",
      checked: rows.length,
      headSeq: rows.length,
      headChainHash: prevHash,
    };
  }

  return { valid: true, brokenAtSeq: null, reason: null, checked: rows.length, headSeq: rows.length, headChainHash: prevHash };
}
