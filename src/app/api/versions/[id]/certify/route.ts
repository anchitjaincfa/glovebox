/**
 * GET returns the live precondition checklist for a version (used by the
 * certify page to render pass/fail before the certifier even requests a
 * step-up code). POST performs the actual certification — see
 * src/lib/trust/certify.ts for the full precondition + step-up + typed-name
 * + one-transaction write.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiOrgContext } from "@/lib/trust/api-context";
import { authorize } from "@/lib/policy";
import { getClientIp, getRequestId, getUserAgent } from "@/lib/audit";
import { checkCertificationPreconditions, certifyVersion } from "@/lib/trust/certify";

export const runtime = "nodejs";

const certifySchema = z.object({
  orgSlug: z.string().min(1),
  typedFullName: z.string().min(1).max(200),
  stepUpCode: z.string().min(4).max(8),
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: versionId } = await params;
  const requestId = await getRequestId();
  const headers = { "x-glovebox-request-id": requestId };
  const url = new URL(req.url);
  const orgSlug = url.searchParams.get("orgSlug");
  if (!orgSlug) return NextResponse.json({ error: "orgSlug is required" }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const authz = await authorize(ctx, "version.read", { id: versionId });
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const result = await checkCertificationPreconditions(ctx.org.id, versionId);
  if (!result.found) return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  return NextResponse.json(result, { headers });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: versionId } = await params;
  const [requestId, ip, userAgent] = await Promise.all([getRequestId(), getClientIp(), getUserAgent()]);
  const headers = { "x-glovebox-request-id": requestId };

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers });
  }
  const parsed = certifySchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(parsed.data.orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const result = await certifyVersion({
    ctx,
    versionId,
    typedFullName: parsed.data.typedFullName,
    stepUpCode: parsed.data.stepUpCode,
    ip,
    userAgent,
    requestId,
  });

  if (!result.ok) {
    const status =
      result.code === "forbidden" ? 403 : result.code === "not_found" ? 404 : result.code === "conflict" ? 409 : 422;
    return NextResponse.json({ error: result.error, code: result.code, items: result.items ?? null }, { status, headers });
  }
  return NextResponse.json({ ok: true, versionId: result.versionId, contentHash: result.contentHash, certifiedAt: result.certifiedAt }, { headers });
}
