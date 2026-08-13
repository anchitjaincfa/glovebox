/**
 * Evidence ingest. `@vercel/blob` is not an installed dependency in this
 * repo — per the module brief we speak Vercel Blob's REST contract directly
 * over `fetch`: PUT the raw bytes to `https://blob.vercel-storage.com/<pathname>`
 * with the read/write token as a bearer token. If `BLOB_READ_WRITE_TOKEN` is
 * unset, bytes are never silently dropped — upload requests fail loudly with
 * a clear, actionable message.
 *
 * SHA-256 is always computed server-side over the exact bytes received, so
 * `evidence_items.sha256` is never a client-supplied value.
 */

import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { evidenceItems, type evidenceKind } from "@/db/schema";
import { newId } from "@/lib/ids";
import { sha256OfBuffer } from "@/lib/crypto/hash";

export type EvidenceKind = (typeof evidenceKind.enumValues)[number];

const BLOB_API_BASE = "https://blob.vercel-storage.com";
const BLOB_API_VERSION = "7";

function sanitizeFileName(name: string): string {
  const base = name.trim().replace(/[^a-zA-Z0-9._-]+/g, "_");
  return base.slice(-160) || "evidence";
}

interface BlobPutResult {
  url: string;
  pathname: string;
}

async function putToBlob(pathname: string, bytes: Buffer, contentType: string, token: string): Promise<BlobPutResult> {
  const res = await fetch(`${BLOB_API_BASE}/${pathname}`, {
    method: "PUT",
    headers: {
      authorization: `Bearer ${token}`,
      "x-api-version": BLOB_API_VERSION,
      "x-content-type": contentType || "application/octet-stream",
    },
    body: new Uint8Array(bytes),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Vercel Blob upload failed (HTTP ${res.status}): ${text || res.statusText}`);
  }

  const data = (await res.json()) as { url?: string; pathname?: string };
  if (!data.url) throw new Error("Vercel Blob upload succeeded but returned no URL.");
  return { url: data.url, pathname: data.pathname ?? pathname };
}

export interface UploadEvidenceInput {
  orgId: string;
  title: string;
  kind: EvidenceKind;
  fileName: string;
  mime: string | null;
  bytes: Buffer;
  capturedBy: string | null;
  sourceSystem?: string | null;
  notes?: string | null;
}

export type UploadEvidenceResult = { ok: true; evidenceId: string; sha256: string } | { ok: false; error: string };

/** Computes sha256, PUTs to Vercel Blob, inserts `evidence_items`. Never throws — always returns a tagged result. */
export async function uploadEvidence(input: UploadEvidenceInput): Promise<UploadEvidenceResult> {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return { ok: false, error: "Add BLOB_READ_WRITE_TOKEN to enable evidence uploads." };
  }
  if (input.bytes.byteLength === 0) {
    return { ok: false, error: "The uploaded file is empty." };
  }

  const sha256 = sha256OfBuffer(input.bytes);
  const safeName = sanitizeFileName(input.fileName);
  const pathname = `evidence/${input.orgId}/${sha256}-${safeName}`;

  let blobKey: string;
  try {
    const blob = await putToBlob(pathname, input.bytes, input.mime ?? "application/octet-stream", token);
    blobKey = blob.url;
  } catch (err) {
    console.error("[trust/evidence] blob upload failed", err);
    return { ok: false, error: err instanceof Error ? err.message : "Evidence upload failed." };
  }

  const id = newId();
  try {
    await db.insert(evidenceItems).values({
      id,
      orgId: input.orgId,
      title: input.title,
      kind: input.kind,
      blobKey,
      fileName: input.fileName,
      mime: input.mime,
      sizeBytes: input.bytes.byteLength,
      sha256,
      capturedAt: new Date(),
      capturedBy: input.capturedBy,
      sourceSystem: input.sourceSystem ?? null,
      notes: input.notes ?? null,
    });
  } catch (err) {
    console.error("[trust/evidence] evidence_items insert failed after successful blob upload", err);
    return { ok: false, error: "Uploaded the file but failed to record it. Try again." };
  }

  return { ok: true, evidenceId: id, sha256 };
}

export async function listEvidence(orgId: string) {
  return db.select().from(evidenceItems).where(eq(evidenceItems.orgId, orgId)).orderBy(desc(evidenceItems.createdAt));
}

export async function getEvidence(orgId: string, evidenceId: string) {
  return db.query.evidenceItems.findFirst({ where: and(eq(evidenceItems.id, evidenceId), eq(evidenceItems.orgId, orgId)) });
}
