/**
 * Hash-chained ledger builder. One org, one chain: each call to append()
 * advances seq by 1, links prevHash from the running head, and signs the
 * result — exactly the shape org_ledger_heads + snapshots expect.
 */

import { canonicalHash, chainHash, GENESIS_HASH } from "@/lib/crypto/hash";
import { hmacSignHex, currentSigningKeyId } from "@/lib/crypto/sign";
import { newId } from "@/lib/ids";

export interface LedgerEventInput {
  eventType: string;
  subjectType: string;
  subjectId: string;
  payload: Record<string, unknown>;
  actorUserId?: string | null;
  requestId?: string | null;
  createdAt: Date;
}

export interface LedgerRow {
  id: string;
  orgId: string;
  seq: number;
  eventType: string;
  subjectType: string;
  subjectId: string;
  payload: Record<string, unknown>;
  payloadHash: string;
  prevHash: string;
  chainHash: string;
  signature: string;
  signingKeyId: string;
  actorUserId: string | null;
  requestId: string | null;
  createdAt: Date;
}

export class LedgerChain {
  private seq = 0;
  private head = GENESIS_HASH;
  readonly rows: LedgerRow[] = [];
  readonly signingKeyId = currentSigningKeyId();

  constructor(private readonly orgId: string) {}

  append(input: LedgerEventInput): LedgerRow {
    this.seq += 1;
    const payloadHash = canonicalHash(input.payload);
    const hash = chainHash(this.head, this.seq, input.eventType, payloadHash);
    const signature = hmacSignHex(hash, this.signingKeyId);
    const row: LedgerRow = {
      id: newId(),
      orgId: this.orgId,
      seq: this.seq,
      eventType: input.eventType,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      payload: input.payload,
      payloadHash,
      prevHash: this.head,
      chainHash: hash,
      signature,
      signingKeyId: this.signingKeyId,
      actorUserId: input.actorUserId ?? null,
      requestId: input.requestId ?? null,
      createdAt: input.createdAt,
    };
    this.head = hash;
    this.rows.push(row);
    return row;
  }

  get lastSeq(): number {
    return this.seq;
  }

  get lastChainHash(): string {
    return this.head;
  }
}
