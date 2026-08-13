/**
 * POST /api/verify — public, no auth, no org context. Accepts an uploaded
 * verification bundle ZIP, unzips it with fflate, and runs it through the
 * exact same checks the standalone verify.mjs runs (src/lib/export/verify-core.ts),
 * plus one extra server-only check (HMAC signature verification) that a
 * fully offline script cannot perform. This is "verification that does not
 * require trusting us" — see /verify for the page that calls this.
 *
 * Deliberately does not touch the database or require an org — the whole
 * point is that a stranger with only the ZIP file can get an answer.
 */

import { NextResponse } from "next/server";
import { verifyBundleZip } from "@/lib/export/verify-core";

export const runtime = "nodejs";

const MAX_BUNDLE_BYTES = 50 * 1024 * 1024; // 50MB — generous for a manual + evidence bundle

export async function POST(req: Request) {
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BUNDLE_BYTES) {
    return NextResponse.json({ error: "bundle_too_large", message: "This file is larger than 50MB — that's not a Glovebox bundle." }, { status: 413 });
  }

  let bytes: Uint8Array;
  try {
    const contentType = req.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "no_file", message: "No file was uploaded under the \"file\" field." }, { status: 400 });
      }
      bytes = new Uint8Array(await file.arrayBuffer());
    } else {
      bytes = new Uint8Array(await req.arrayBuffer());
    }
  } catch (err) {
    return NextResponse.json({ error: "read_failed", message: err instanceof Error ? err.message : "Could not read the uploaded file." }, { status: 400 });
  }

  if (bytes.byteLength === 0) {
    return NextResponse.json({ error: "empty_upload", message: "The uploaded file was empty." }, { status: 400 });
  }
  if (bytes.byteLength > MAX_BUNDLE_BYTES) {
    return NextResponse.json({ error: "bundle_too_large", message: "This file is larger than 50MB — that's not a Glovebox bundle." }, { status: 413 });
  }

  const report = await verifyBundleZip(bytes);
  return NextResponse.json(report, { status: 200 });
}
