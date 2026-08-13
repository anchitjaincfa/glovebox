/**
 * Bind (POST) or unbind (DELETE) an evidence item against a claim on a
 * specific manual version. `[id]` is the evidence item id.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiOrgContext } from "@/lib/trust/api-context";
import { authorize } from "@/lib/policy";
import { getClientIp, getRequestId } from "@/lib/audit";
import { bindEvidence, unbindEvidence } from "@/lib/trust/bindings";

export const runtime = "nodejs";

const bindSchema = z.object({
  orgSlug: z.string().min(1),
  versionId: z.string().min(1),
  sectionKey: z.string().min(1),
  claimKey: z.string().min(1),
  note: z.string().max(2000).optional(),
});

const unbindSchema = z.object({
  orgSlug: z.string().min(1),
  bindingId: z.string().min(1),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: evidenceItemId } = await params;
  const [requestId, ip] = await Promise.all([getRequestId(), getClientIp()]);
  const headers = { "x-glovebox-request-id": requestId };

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers });
  }
  const parsed = bindSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(parsed.data.orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const authz = await authorize(ctx, "evidence.bind", { id: evidenceItemId });
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const result = await bindEvidence({
    orgId: ctx.org.id,
    versionId: parsed.data.versionId,
    sectionKey: parsed.data.sectionKey,
    claimKey: parsed.data.claimKey,
    evidenceItemId,
    boundBy: ctx.user.id,
    note: parsed.data.note ?? null,
    requestId,
    actorIp: ip,
  });

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400, headers });
  return NextResponse.json({ ok: true, bindingId: result.bindingId, bindingHash: result.bindingHash }, { headers });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: evidenceItemId } = await params;
  const [requestId, ip] = await Promise.all([getRequestId(), getClientIp()]);
  const headers = { "x-glovebox-request-id": requestId };

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers });
  }
  const parsed = unbindSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(parsed.data.orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const authz = await authorize(ctx, "evidence.unbind", { id: evidenceItemId });
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const result = await unbindEvidence({ orgId: ctx.org.id, bindingId: parsed.data.bindingId, actorUserId: ctx.user.id, requestId, actorIp: ip });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400, headers });
  return NextResponse.json({ ok: true }, { headers });
}
