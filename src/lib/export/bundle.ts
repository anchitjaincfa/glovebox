/**
 * Builds the verification bundle — plan §8 Step 10 / §7 export contract:
 *
 *   bundle.zip
 *   ├── manifest.json         every file name + its sha256, chain head, signing key id
 *   ├── manual-owner.pdf / manual-staff.pdf / manual-it.pdf
 *   ├── manual.json           canonicalize()'d version content — hashes to contentHash
 *   ├── evidence/<sha256>-<filename>   one per bound evidence item (or a labeled placeholder)
 *   ├── chain.json            the ledger segment for this version/manual, plus the chain head
 *   ├── verify.md              human-readable instructions
 *   └── verify.mjs             zero-dep, zero-network — see verify-mjs-template.ts
 *
 * This is the one place that assembles all of the above into a ZIP via
 * fflate and records the generation as a verification_bundles row + a
 * "bundle.generated" ledger event. Every GET of the bundle route rebuilds
 * it fresh from current DB state rather than caching — simpler, and always
 * reflects the live manual/evidence/ledger state at download time.
 */

import "server-only";
import { zipSync, strToU8 } from "fflate";
import { and, asc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import {
  claims as claimsTable,
  evidenceItems,
  orgLedgerHeads,
  orgs,
  snapshots,
  verificationBundles,
  bundleDownloads,
  versionSections,
} from "@/db/schema";
import { newId } from "@/lib/ids";
import { canonicalize } from "@/lib/crypto/canonical";
import { sha256Hex, GENESIS_HASH } from "@/lib/crypto/hash";
import { currentSigningKeyId } from "@/lib/crypto/sign";
import { getVersionContext } from "@/lib/trust/version-context";
import { listBindingsForVersion } from "@/lib/trust/bindings";
import { appendSnapshot } from "@/lib/trust/ledger";
import { renderManualPdf, type ManualAudience, type ManualPdfClaim, type ManualPdfInput, type ManualPdfSection } from "./pdf";
import { VERIFY_MJS_SOURCE } from "./verify-mjs-template";

// ─────────────────────────────── helpers ───────────────────────────────

function sanitizeFileName(name: string): string {
  const base = (name || "evidence").trim().replace(/[^a-zA-Z0-9._-]+/g, "_");
  return base.slice(-120) || "evidence";
}

interface ManifestFileEntry {
  name: string;
  sha256: string;
  bytes: number;
  placeholder?: boolean;
  evidenceSha256?: string;
  evidenceItemId?: string;
}

async function fetchEvidenceBytes(blobKey: string): Promise<Buffer | null> {
  try {
    const res = await fetch(blobKey);
    if (!res.ok) return null;
    const arrBuf = await res.arrayBuffer();
    return Buffer.from(arrBuf);
  } catch {
    return null;
  }
}

// ─────────────────────────────── public API ───────────────────────────────

export interface BuildBundleInput {
  orgId: string;
  versionId: string;
  actorUserId: string | null;
  actorIp?: string | null;
  actorUserAgent?: string | null;
  requestId?: string | null;
}

export type BuildBundleResult =
  | {
      ok: true;
      zipBytes: Uint8Array;
      sha256: string;
      byteSize: number;
      watermark: boolean;
      bundleId: string;
      fileName: string;
    }
  | { ok: false; error: string };

export async function buildVerificationBundle(input: BuildBundleInput): Promise<BuildBundleResult> {
  const { orgId, versionId } = input;

  const vctx = await getVersionContext(orgId, versionId);
  if (!vctx) return { ok: false, error: "This manual version could not be found." };
  const { version, manual, agent } = vctx;

  const org = await db.query.orgs.findFirst({ where: eq(orgs.id, orgId) });
  if (!org) return { ok: false, error: "Organization not found." };

  const tier = agent.riskTier as 1 | 2 | 3;

  const [sectionRows, claimRows, bindings, headRow, chainRows] = await Promise.all([
    db.select().from(versionSections).where(eq(versionSections.versionId, versionId)).orderBy(asc(versionSections.ordinal)),
    db.select().from(claimsTable).where(eq(claimsTable.versionId, versionId)),
    listBindingsForVersion(orgId, versionId),
    db.query.orgLedgerHeads.findFirst({ where: eq(orgLedgerHeads.orgId, orgId) }),
    db
      .select()
      .from(snapshots)
      .where(and(eq(snapshots.orgId, orgId), or(eq(snapshots.subjectId, versionId), eq(snapshots.subjectId, manual.id))))
      .orderBy(asc(snapshots.seq)),
  ]);

  const evidenceTitlesByClaim = new Map<string, string[]>();
  const bindingsByEvidenceItem = new Map<string, (typeof bindings)[number][]>();
  for (const b of bindings) {
    const arr = evidenceTitlesByClaim.get(b.claimKey) ?? [];
    arr.push(b.evidenceTitle);
    evidenceTitlesByClaim.set(b.claimKey, arr);
    const evArr = bindingsByEvidenceItem.get(b.evidenceItemId) ?? [];
    evArr.push(b);
    bindingsByEvidenceItem.set(b.evidenceItemId, evArr);
  }

  const claimsBySectionKey = new Map<string, typeof claimRows>();
  for (const c of claimRows) {
    const arr = claimsBySectionKey.get(c.sectionKey) ?? [];
    arr.push(c);
    claimsBySectionKey.set(c.sectionKey, arr);
  }

  function pdfClaimsFor(sectionKey: string): ManualPdfClaim[] {
    return (claimsBySectionKey.get(sectionKey) ?? []).map((c) => ({
      claimKey: c.claimKey,
      claimText: c.claimText,
      requiresEvidence: c.requiresEvidence,
      grounded: c.grounded,
      satisfied: c.satisfied,
      gapQuestion: c.gapQuestion,
      evidenceTitles: evidenceTitlesByClaim.get(c.claimKey) ?? [],
    }));
  }

  const isCertified = version.status === "certified";
  const watermark = !isCertified
    ? { label: "DRAFT", sublabel: "NOT CERTIFIED" }
    : org.plan === "trial" || org.watermarkExports
      ? { label: "TRIAL", sublabel: "WATERMARKED" }
      : null;

  const generatedAt = new Date();
  const pdfBaseInput: Omit<ManualPdfInput, "sections"> = {
    orgName: org.name,
    agentName: agent.name,
    agentPurpose: agent.purpose,
    tier,
    versionNo: version.versionNo,
    status: version.status,
    contentHash: version.contentHash,
    certifiedAt: version.certifiedAt,
    certifierName: version.certifierNameSnapshot,
    reviewDueAt: version.reviewDueAt,
    generatedAt,
    watermark,
  };

  function sectionsFor(audience: ManualAudience): ManualPdfSection[] {
    return sectionRows
      .filter((s) => s.audience === audience)
      .map((s) => ({ key: s.sectionKey, title: s.title, bodyMd: s.bodyMd, completeness: s.completeness, claims: pdfClaimsFor(s.sectionKey) }));
  }

  const [ownerPdf, staffPdf, itPdf] = await Promise.all([
    renderManualPdf("owner", { ...pdfBaseInput, sections: sectionsFor("owner") }),
    renderManualPdf("staff", { ...pdfBaseInput, sections: sectionsFor("staff") }),
    renderManualPdf("it", { ...pdfBaseInput, sections: sectionsFor("it") }),
  ]);

  // manual.json — the byte-exact canonical form of version.content. Its
  // sha256 is, by construction, the same algorithm certify.ts used to
  // produce contentHash, so a bundle for a certified version should
  // reproduce it exactly.
  const manualJsonBytes = strToU8(canonicalize(version.content ?? {}));

  // chain.json
  const chainJson = {
    orgId,
    generatedAt: generatedAt.toISOString(),
    subject: { manualId: manual.id, versionId },
    chainHead: {
      seq: headRow?.lastSeq ?? 0,
      chainHash: headRow?.lastChainHash ?? GENESIS_HASH,
      signingKeyId: currentSigningKeyId(),
    },
    entries: chainRows.map((r) => ({
      seq: r.seq,
      eventType: r.eventType,
      subjectType: r.subjectType,
      subjectId: r.subjectId,
      payload: r.payload,
      payloadHash: r.payloadHash,
      prevHash: r.prevHash,
      chainHash: r.chainHash,
      signature: r.signature,
      signingKeyId: r.signingKeyId,
      actorUserId: r.actorUserId,
      requestId: r.requestId,
      createdAt: r.createdAt.toISOString(),
    })),
  };
  const chainJsonBytes = strToU8(JSON.stringify(chainJson, null, 2));

  // evidence/ — one file per distinct bound evidence item
  const zipEntries: Record<string, Uint8Array> = {};
  const manifestFiles: ManifestFileEntry[] = [];
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;

  for (const [evidenceItemId, itemBindings] of bindingsByEvidenceItem) {
    const evidence = await db.query.evidenceItems.findFirst({ where: and(eq(evidenceItems.id, evidenceItemId), eq(evidenceItems.orgId, orgId)) });
    if (!evidence) continue;

    const safeName = sanitizeFileName(evidence.fileName);
    let bytes: Buffer | null = blobToken ? await fetchEvidenceBytes(evidence.blobKey) : null;
    if (bytes && sha256Hex(bytes) !== evidence.sha256) {
      // Bytes came back but don't match the recorded hash — do not package
      // a file under the real sha256 name that doesn't actually match it.
      bytes = null;
    }

    if (bytes) {
      const name = `evidence/${evidence.sha256}-${safeName}`;
      zipEntries[name] = new Uint8Array(bytes);
      manifestFiles.push({
        name,
        sha256: evidence.sha256,
        bytes: bytes.byteLength,
        evidenceItemId,
      });
    } else {
      const reason = !blobToken
        ? "Vercel Blob is not configured in this environment (BLOB_READ_WRITE_TOKEN unset)."
        : "The original file bytes could not be retrieved from storage at export time.";
      const placeholderText = [
        "GLOVEBOX EVIDENCE PLACEHOLDER — NOT THE ORIGINAL FILE",
        "",
        `Evidence item: ${evidence.title}`,
        `Original file name: ${evidence.fileName}`,
        `Recorded SHA-256 (bound at certification): ${evidence.sha256}`,
        `Bound to claim(s): ${itemBindings.map((b) => `${b.sectionKey}.${b.claimKey}`).join(", ")}`,
        "",
        reason,
        "",
        "This placeholder's own hash is what is recorded in manifest.json for this file — it does NOT match the",
        "recorded SHA-256 above, which is the hash of the real evidence file, by design. See manifest.json's",
        "\"placeholder\": true / \"evidenceSha256\" fields.",
      ].join("\n");
      const placeholderBytes = strToU8(placeholderText);
      const placeholderName = /\.txt$/i.test(safeName) ? safeName : `${safeName}.txt`;
      const name = `evidence/UNAVAILABLE-${evidence.sha256.slice(0, 12)}-${placeholderName}`;
      zipEntries[name] = placeholderBytes;
      manifestFiles.push({
        name,
        sha256: sha256Hex(Buffer.from(placeholderBytes)),
        bytes: placeholderBytes.byteLength,
        placeholder: true,
        evidenceSha256: evidence.sha256,
        evidenceItemId,
      });
    }
  }

  // verify.md
  const verifyMd = [
    "# Verifying this Glovebox bundle",
    "",
    `Agent: ${agent.name}`,
    `Firm: ${org.name}`,
    `Manual version: v${version.versionNo} (${version.status})`,
    version.contentHash ? `Content hash: ${version.contentHash}` : "Content hash: not yet certified.",
    "",
    "## Quick check (recommended)",
    "",
    "1. Unzip this bundle.",
    "2. From a terminal, `cd` into the unzipped folder.",
    "3. Run: `node verify.mjs`",
    "",
    "`verify.mjs` has zero dependencies and makes zero network calls — it only reads the files next to it and",
    "Node's built-in `crypto` module. It recomputes the SHA-256 of every file against manifest.json, recomputes",
    "the canonical content hash of manual.json, and recomputes every ledger entry in chain.json from its own",
    "recorded prev_hash/seq/event_type/payload. It prints a PASS/FAIL table and exits non-zero on any failure.",
    "",
    "## What this bundle proves, and what it does not",
    "",
    "- It proves the files in this bundle are exactly the bytes recorded at export time (manifest.json).",
    "- It proves manual.json's content really does hash to the content hash that was signed at certification.",
    "- It proves every included ledger entry is internally self-consistent.",
    "- It does NOT let you independently verify the HMAC signatures on those ledger entries — that requires",
    "  Glovebox's private signing key, which never leaves Glovebox's servers. The chain is tamper-evident under",
    "  Glovebox's own key custody, not third-party notarization. You can, however, re-run the same check online,",
    "  with the signature verified server-side, by uploading this bundle at /verify — no account required.",
    "",
    "## Files",
    "",
    "- `manual-owner.pdf`, `manual-staff.pdf`, `manual-it.pdf` — the three audience views, human-readable.",
    "- `manual.json` — the canonicalized manual content the content hash was computed from.",
    "- `chain.json` — the ledger entries for this version and its parent manual, plus the chain head at export.",
    "- `evidence/` — the bound evidence files (or a clearly labeled placeholder where bytes were unavailable).",
    "- `manifest.json` — every file above and its SHA-256.",
  ].join("\n");

  // manifest.json
  const pdfEntries: Array<[string, Buffer]> = [
    ["manual-owner.pdf", ownerPdf],
    ["manual-staff.pdf", staffPdf],
    ["manual-it.pdf", itPdf],
  ];
  for (const [name, bytes] of pdfEntries) {
    zipEntries[name] = new Uint8Array(bytes);
    manifestFiles.push({ name, sha256: sha256Hex(bytes), bytes: bytes.byteLength });
  }
  zipEntries["manual.json"] = manualJsonBytes;
  manifestFiles.push({ name: "manual.json", sha256: sha256Hex(Buffer.from(manualJsonBytes)), bytes: manualJsonBytes.byteLength });
  zipEntries["chain.json"] = chainJsonBytes;
  manifestFiles.push({ name: "chain.json", sha256: sha256Hex(Buffer.from(chainJsonBytes)), bytes: chainJsonBytes.byteLength });
  const verifyMdBytes = strToU8(verifyMd);
  zipEntries["verify.md"] = verifyMdBytes;
  manifestFiles.push({ name: "verify.md", sha256: sha256Hex(Buffer.from(verifyMdBytes)), bytes: verifyMdBytes.byteLength });
  const verifyMjsBytes = strToU8(VERIFY_MJS_SOURCE);
  zipEntries["verify.mjs"] = verifyMjsBytes;
  manifestFiles.push({ name: "verify.mjs", sha256: sha256Hex(Buffer.from(verifyMjsBytes)), bytes: verifyMjsBytes.byteLength });

  const manifest = {
    version: 1,
    generatedAt: generatedAt.toISOString(),
    org: { id: orgId, name: org.name },
    agent: { id: agent.id, name: agent.name, riskTier: tier },
    manual: { id: manual.id },
    manualVersion: { id: versionId, versionNo: version.versionNo, status: version.status },
    contentHash: version.contentHash,
    signingKeyId: currentSigningKeyId(),
    chainHeadSeq: headRow?.lastSeq ?? 0,
    chainHeadHash: headRow?.lastChainHash ?? GENESIS_HASH,
    watermark: !!watermark,
    files: manifestFiles,
  };
  zipEntries["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));

  const zipBytes = zipSync(zipEntries, { level: 6 });
  const sha256 = sha256Hex(Buffer.from(zipBytes));

  // Record the generation: a verification_bundles row + a chained ledger event.
  const bundleId = newId();
  const existingBundles = await db.select({ bundleNo: verificationBundles.bundleNo }).from(verificationBundles).where(eq(verificationBundles.versionId, versionId));
  const bundleNo = existingBundles.reduce((max, b) => Math.max(max, b.bundleNo), 0) + 1;

  try {
    await db.insert(verificationBundles).values({
      id: bundleId,
      orgId,
      versionId,
      bundleNo,
      // Bundles are generated on demand and streamed directly, never persisted
      // to object storage by this route — blobKey records the logical path
      // this bundle would occupy if a future pass adds caching/re-download.
      blobKey: `bundles/${orgId}/${versionId}/${bundleNo}.zip`,
      sha256,
      manifest,
      byteSize: zipBytes.byteLength,
      watermark: !!watermark,
      chainHeadSeq: headRow?.lastSeq ?? 0,
      chainHeadHash: headRow?.lastChainHash ?? GENESIS_HASH,
      generatedBy: input.actorUserId,
      downloadCount: 1,
    });

    await db.insert(bundleDownloads).values({
      id: newId(),
      bundleId,
      downloadedBy: input.actorUserId,
      ip: input.actorIp ?? null,
      userAgent: input.actorUserAgent ?? null,
    });

    await appendSnapshot({
      orgId,
      eventType: "bundle.generated",
      subjectType: "manual_version",
      subjectId: versionId,
      payload: { manualId: manual.id, bundleId, bundleNo, sha256, byteSize: zipBytes.byteLength, watermark: !!watermark },
      actorUserId: input.actorUserId,
      actorIp: input.actorIp ?? null,
      requestId: input.requestId ?? null,
    });
  } catch (err) {
    console.error("[export/bundle] failed to record bundle generation", err);
    // The bundle itself is still valid and self-verifying even if we
    // failed to log it — do not block the download over a logging error.
  }

  const fileName = `${agent.slug || agent.id}-v${version.versionNo}-bundle.zip`;

  return { ok: true, zipBytes, sha256, byteSize: zipBytes.byteLength, watermark: !!watermark, bundleId, fileName };
}
