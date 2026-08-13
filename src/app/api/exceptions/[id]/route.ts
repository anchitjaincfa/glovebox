/**
 * Approve or close a single exception. `[id]` is the exception id. Approval
 * is owner/admin only (policy.ts's "approve" verb bucket); closing is the
 * generic write bucket (owner/admin/editor).
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiOrgContext } from "@/lib/trust/api-context";
import { authorize } from "@/lib/policy";
import { getClientIp, getRequestId } from "@/lib/audit";
import { approveException, closeException } from "@/lib/trust/exceptions";

export const runtime = "nodejs";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ orgSlug: z.string().min(1), action: z.literal("approve") }),
  z.object({ orgSlug: z.string().min(1), action: z.literal("close"), closureNote: z.string().max(2000).optional() }),
]);

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: exceptionId } = await params;
  const [requestId, ip] = await Promise.all([getRequestId(), getClientIp()]);
  const headers = { "x-glovebox-request-id": requestId };

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers });
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(parsed.data.orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  if (parsed.data.action === "approve") {
    const authz = await authorize(ctx, "exception.approve", { id: exceptionId });
    if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

    const result = await approveException(ctx.org.id, exceptionId, ctx.user.id, { requestId, actorIp: ip });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400, headers });
    return NextResponse.json({ ok: true }, { headers });
  }

  const authz = await authorize(ctx, "exception.close", { id: exceptionId });
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const result = await closeException(ctx.org.id, exceptionId, ctx.user.id, parsed.data.closureNote ?? null, { requestId, actorIp: ip });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400, headers });
  return NextResponse.json({ ok: true }, { headers });
}
