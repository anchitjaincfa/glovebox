/**
 * Server-side bundle verification. Runs the SAME checks as the standalone
 * verify.mjs shipped in every bundle (src/lib/export/verify-mjs-template.ts)
 * — file hashes against manifest.json, manual.json's canonical content hash
 * against manifest.contentHash, and chain.json's per-entry payload_hash /
 * chain_hash recomputation — so the two never drift in what they consider a
 * PASS. verify.mjs cannot import this file (it must stay zero-dependency
 * and zero-network), so its logic is a hand-kept-identical copy; this file
 * is the one place that logic is exercised against real app code
 * (canonicalize/hash from src/lib/crypto), and is used by /api/verify.
 *
 * One thing this file can do that verify.mjs cannot: verify the HMAC
 * signature on each chain entry, because it runs inside Glovebox's own
 * server with access to the signing key. That is reported as a distinct,
 * clearly-labeled extra check — never conflated with the checks a stranger
 * can reproduce entirely offline.
 */

import "server-only";
import { sha256Hex, canonicalHash } from "@/lib/crypto/hash";
import { hmacVerify } from "@/lib/crypto/sign";

export type CheckStatus = "pass" | "fail" | "warn" | "info";

export interface VerifyCheck {
  id: string;
  status: CheckStatus;
  label: string;
  detail: string;
}

export interface VerifyReport {
  ok: boolean;
  checksRun: number;
  checksFailed: number;
  checks: VerifyCheck[];
}

interface ManifestFileEntry {
  name: string;
  sha256: string;
  placeholder?: boolean;
  evidenceSha256?: string;
}

interface ManifestShape {
  version?: number;
  contentHash?: string | null;
  chainHeadSeq?: number | null;
  chainHeadHash?: string | null;
  files?: ManifestFileEntry[];
}

interface ChainEntry {
  seq: number;
  eventType: string;
  subjectType?: string;
  subjectId?: string;
  payload: unknown;
  payloadHash: string;
  prevHash: string;
  chainHash: string;
  signature: string;
  signingKeyId: string;
}

interface ChainShape {
  entries?: ChainEntry[];
}

function push(checks: VerifyCheck[], status: CheckStatus, id: string, label: string, detail: string) {
  checks.push({ id, status, label, detail });
}

/**
 * Verifies an unzipped bundle. `files` maps the bundle's internal path
 * (e.g. "manual.json", "evidence/<sha256>-<name>") to its raw bytes, as
 * produced by `fflate.unzipSync()`.
 */
export function verifyBundleFiles(files: Record<string, Uint8Array>): VerifyReport {
  const checks: VerifyCheck[] = [];

  const manifestBytes = files["manifest.json"];
  if (!manifestBytes) {
    push(checks, "fail", "manifest", "manifest.json", "manifest.json is missing from the uploaded bundle — cannot verify.");
    return finalize(checks);
  }

  let manifest: ManifestShape;
  try {
    manifest = JSON.parse(Buffer.from(manifestBytes).toString("utf8"));
  } catch (err) {
    push(checks, "fail", "manifest", "manifest.json", `manifest.json did not parse as JSON: ${err instanceof Error ? err.message : String(err)}`);
    return finalize(checks);
  }
  push(checks, "pass", "manifest", "manifest.json", `parsed ${manifest.files?.length ?? 0} file entries`);

  const listedNames = new Set<string>(["manifest.json"]);
  for (const entry of manifest.files ?? []) {
    listedNames.add(entry.name);
    const bytes = files[entry.name];
    if (!bytes) {
      push(checks, "fail", `file:${entry.name}`, entry.name, "file listed in manifest.json is missing from the uploaded bundle.");
      continue;
    }
    const actual = sha256Hex(Buffer.from(bytes));
    if (actual !== entry.sha256) {
      push(checks, "fail", `file:${entry.name}`, entry.name, `sha256 mismatch — expected ${entry.sha256}, got ${actual}.`);
      continue;
    }
    if (entry.placeholder) {
      push(
        checks,
        "warn",
        `file:${entry.name}`,
        entry.name,
        `sha256 matches the manifest, but this is a labeled PLACEHOLDER — the original evidence bytes (sha256 ${entry.evidenceSha256 ?? "unknown"}) were not available at export time and are not verified here.`
      );
    } else {
      push(checks, "pass", `file:${entry.name}`, entry.name, "sha256 matches manifest");
    }
  }

  for (const name of Object.keys(files)) {
    if (!listedNames.has(name)) {
      push(checks, "warn", `extra:${name}`, name, "present in the upload but not listed in manifest.json — not covered by this verification.");
    }
  }

  // manual.json canonical content hash
  const manualBytes = files["manual.json"];
  if (!manualBytes) {
    push(checks, "fail", "content-hash", "manual.json content hash", "manual.json is missing.");
  } else if (!manifest.contentHash) {
    push(checks, "warn", "content-hash", "manual.json content hash", "this version has no frozen content hash yet (not certified) — nothing to check against.");
  } else {
    try {
      const parsed = JSON.parse(Buffer.from(manualBytes).toString("utf8"));
      const recomputed = canonicalHash(parsed);
      if (recomputed === manifest.contentHash) {
        push(checks, "pass", "content-hash", "manual.json content hash", `canonical hash matches manifest.contentHash (${recomputed.slice(0, 16)}…).`);
      } else {
        push(checks, "fail", "content-hash", "manual.json content hash", `expected ${manifest.contentHash}, recomputed ${recomputed}.`);
      }
    } catch (err) {
      push(checks, "fail", "content-hash", "manual.json content hash", `manual.json did not parse as JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // chain.json — payload_hash / chain_hash recomputation, plus (server-only) signature verification
  const chainBytes = files["chain.json"];
  if (!chainBytes) {
    push(checks, "warn", "chain", "chain.json", "missing — ledger entries were not checked.");
  } else {
    let chain: ChainShape;
    try {
      chain = JSON.parse(Buffer.from(chainBytes).toString("utf8"));
    } catch (err) {
      chain = {};
      push(checks, "fail", "chain-parse", "chain.json", `did not parse as JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
    const entries = chain.entries ?? [];
    if (entries.length === 0) {
      push(checks, "warn", "chain-empty", "chain.json entries", "no ledger entries recorded for this version/manual.");
    }
    for (const e of entries) {
      const id = `chain:${e.seq}`;
      const label = `chain seq ${e.seq} (${e.eventType})`;
      let recomputedPayloadHash: string;
      try {
        recomputedPayloadHash = canonicalHash(e.payload);
      } catch (err) {
        push(checks, "fail", id, label, `payload failed to canonicalize: ${err instanceof Error ? err.message : String(err)}`);
        continue;
      }
      if (recomputedPayloadHash !== e.payloadHash) {
        push(checks, "fail", id, label, "payload_hash mismatch — the recorded payload does not match its own hash.");
        continue;
      }
      const recomputedChainHash = sha256Hex(`${e.prevHash}|${e.seq}|${e.eventType}|${recomputedPayloadHash}`);
      if (recomputedChainHash !== e.chainHash) {
        push(checks, "fail", id, label, "chain_hash does not recompute from (prev_hash, seq, event_type, payload_hash).");
        continue;
      }
      push(checks, "pass", id, label, "payload_hash and chain_hash both recompute correctly.");

      // Extra, server-only check: verify the HMAC signature against the
      // signing key on this server. A stranger's offline verify.mjs cannot
      // do this — it has no access to GLOVEBOX_SIGNING_KEY. Skip cleanly
      // if the key isn't configured in this environment.
      try {
        const verified = hmacVerify(e.chainHash, e.signature, e.signingKeyId);
        push(
          checks,
          verified ? "pass" : "fail",
          `${id}:sig`,
          `${label} signature`,
          verified
            ? `HMAC signature verifies against signing key ${e.signingKeyId} (server-side check only — verify.mjs cannot reproduce this without the private key).`
            : `HMAC signature does NOT verify against signing key ${e.signingKeyId}.`
        );
      } catch {
        push(checks, "info", `${id}:sig`, `${label} signature`, "signing key not configured in this environment — signature not checked.");
      }
    }

    if (manifest.chainHeadSeq != null) {
      push(
        checks,
        "info",
        "chain-head",
        "chain head at export",
        `org ledger was at seq ${manifest.chainHeadSeq}, hash ${(manifest.chainHeadHash ?? "").slice(0, 16)}… — this bundle includes only entries for this version/manual, not the full organization ledger.`
      );
    }
  }

  return finalize(checks);
}

function finalize(checks: VerifyCheck[]): VerifyReport {
  const checksFailed = checks.filter((c) => c.status === "fail").length;
  return { ok: checksFailed === 0, checksRun: checks.length, checksFailed, checks };
}

/** Convenience: verifies bundle bytes without asking the caller to run fflate first. */
export async function verifyBundleZip(zipBytes: Uint8Array): Promise<VerifyReport> {
  const { unzipSync } = await import("fflate");
  let unzipped: Record<string, Uint8Array>;
  try {
    unzipped = unzipSync(zipBytes);
  } catch (err) {
    return {
      ok: false,
      checksRun: 1,
      checksFailed: 1,
      checks: [{ id: "zip", status: "fail", label: "bundle.zip", detail: `Could not read this as a ZIP file: ${err instanceof Error ? err.message : String(err)}` }],
    };
  }
  return verifyBundleFiles(unzipped);
}
