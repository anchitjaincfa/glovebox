import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * HMAC-SHA256 signing over chain heads, attestations and acknowledgements.
 * Keys are looked up by signingKeyId so they can rotate without
 * invalidating historical signatures — old rows keep the key id they were
 * signed under; verification always uses that id, never "the current key".
 *
 * Honest scope: this makes the ledger tamper-evident under Glovebox's own
 * key custody. It is NOT third-party notarization. Say so in the product,
 * not just here (see Trust Center /trust/architecture). Anchoring the
 * chain head to a public transparency log is a P2 roadmap item.
 */

function keyring(): Record<string, string> {
  const primary = process.env.GLOVEBOX_SIGNING_KEY;
  const primaryId = process.env.GLOVEBOX_SIGNING_KEY_ID || "k1";
  if (!primary) {
    // Fail loud in any environment that actually signs something. Seed
    // scripts and local dev should set a deterministic dev key.
    throw new Error("GLOVEBOX_SIGNING_KEY is not set");
  }
  return { [primaryId]: primary };
}

export function currentSigningKeyId(): string {
  return process.env.GLOVEBOX_SIGNING_KEY_ID || "k1";
}

export function hmacSignHex(payload: string, keyId: string = currentSigningKeyId()): string {
  const keys = keyring();
  const key = keys[keyId];
  if (!key) throw new Error(`unknown signing key id: ${keyId}`);
  return createHmac("sha256", key).update(payload).digest("hex");
}

export function hmacVerify(payload: string, signatureHex: string, keyId: string): boolean {
  const keys = keyring();
  const key = keys[keyId];
  if (!key) return false;
  const expected = createHmac("sha256", key).update(payload).digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signatureHex, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
