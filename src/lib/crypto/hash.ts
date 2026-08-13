import { createHash } from "node:crypto";
import { canonicalize } from "./canonical";

/** hex-encoded SHA-256 of a raw string. */
export function sha256Hex(input: string | Buffer): string {
  return createHash("sha256").update(input).digest("hex");
}

/** hex-encoded SHA-256 of the canonical JSON form of a value. */
export function canonicalHash(value: unknown): string {
  return sha256Hex(canonicalize(value));
}

export const GENESIS_HASH = "0".repeat(64);

/**
 * chain_hash = sha256hex(prev_hash | seq | event_type | payload_hash)
 * Locked spec — do not change the separator or field order; it is
 * reproduced verbatim in verify.mjs.
 */
export function chainHash(prevHash: string, seq: number, eventType: string, payloadHash: string): string {
  return sha256Hex(`${prevHash}|${seq}|${eventType}|${payloadHash}`);
}

/**
 * binding_hash = sha256hex(evidence_sha256 | version_id | section_key | claim_key)
 */
export function bindingHash(evidenceSha256: string, versionId: string, sectionKey: string, claimKey: string): string {
  return sha256Hex(`${evidenceSha256}|${versionId}|${sectionKey}|${claimKey}`);
}

/** SHA-256 of a file's bytes, for evidence ingest / verification. */
export function sha256OfBuffer(buf: Buffer | ArrayBuffer): string {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  return sha256Hex(b);
}
