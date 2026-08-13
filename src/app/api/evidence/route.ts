/**
 * Evidence library: POST to upload a file (multipart/form-data — no
 * `@vercel/blob` dependency, see src/lib/trust/evidence.ts for the direct
 * Blob REST contract), GET to list the firm's evidence library.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiOrgContext } from "@/lib/trust/api-context";
import { authorize } from "@/lib/policy";
import { getRequestId } from "@/lib/audit";
import { uploadEvidence, listEvidence } from "@/lib/trust/evidence";
import { evidenceKind } from "@/db/schema";

export const runtime = "nodejs";

const kindSchema = z.enum(evidenceKind.enumValues as [string, ...string[]]);

export async function GET(req: Request) {
  const requestId = await getRequestId();
  const headers = { "x-glovebox-request-id": requestId };
  const url = new URL(req.url);
  const orgSlug = url.searchParams.get("orgSlug");
  if (!orgSlug) return NextResponse.json({ error: "orgSlug is required" }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const authz = await authorize(ctx, "evidence.list");
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const items = await listEvidence(ctx.org.id);
  return NextResponse.json({ ok: true, items }, { headers });
}

export async function POST(req: Request) {
  const requestId = await getRequestId();
  const headers = { "x-glovebox-request-id": requestId };

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "expected multipart/form-data" }, { status: 400, headers });
  }

  const orgSlug = String(form.get("orgSlug") ?? "");
  if (!orgSlug) return NextResponse.json({ error: "orgSlug is required" }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const authz = await authorize(ctx, "evidence.upload");
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file is required" }, { status: 400, headers });
  }

  const title = String(form.get("title") ?? file.name);
  const kindParsed = kindSchema.safeParse(form.get("kind"));
  if (!kindParsed.success) {
    return NextResponse.json({ error: "invalid kind", allowed: evidenceKind.enumValues }, { status: 400, headers });
  }
  const sourceSystem = form.get("sourceSystem") ? String(form.get("sourceSystem")) : null;
  const notes = form.get("notes") ? String(form.get("notes")) : null;

  const bytes = Buffer.from(await file.arrayBuffer());

  const result = await uploadEvidence({
    orgId: ctx.org.id,
    title,
    kind: kindParsed.data as (typeof evidenceKind.enumValues)[number],
    fileName: file.name || "evidence",
    mime: file.type || null,
    bytes,
    capturedBy: ctx.user.id,
    sourceSystem,
    notes,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400, headers });
  }

  return NextResponse.json({ ok: true, evidenceId: result.evidenceId, sha256: result.sha256 }, { headers });
}
