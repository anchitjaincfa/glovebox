/**
 * Exceptions register: POST to file a new exception against a control ref
 * (by convention `<sectionKey>.<claimKey>`, e.g. "T3.dpa_in_force", or a
 * bare section key for a whole-section waiver), GET to list.
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveApiOrgContext } from "@/lib/trust/api-context";
import { authorize } from "@/lib/policy";
import { getClientIp, getRequestId } from "@/lib/audit";
import { fileException, listExceptions } from "@/lib/trust/exceptions";
import { riskRating } from "@/db/schema";

export const runtime = "nodejs";

const fileSchema = z.object({
  orgSlug: z.string().min(1),
  agentId: z.string().min(1),
  versionId: z.string().min(1).optional(),
  title: z.string().min(1).max(300),
  description: z.string().max(4000).optional(),
  controlRef: z.string().min(1).max(200),
  riskRating: z.enum(riskRating.enumValues as [string, ...string[]]),
  compensatingControl: z.string().max(2000).optional(),
  expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expiresAt must be yyyy-mm-dd"),
});

export async function GET(req: Request) {
  const requestId = await getRequestId();
  const headers = { "x-glovebox-request-id": requestId };
  const url = new URL(req.url);
  const orgSlug = url.searchParams.get("orgSlug");
  if (!orgSlug) return NextResponse.json({ error: "orgSlug is required" }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const authz = await authorize(ctx, "exception.list");
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const agentId = url.searchParams.get("agentId") ?? undefined;
  const versionId = url.searchParams.get("versionId") ?? undefined;
  const items = await listExceptions(ctx.org.id, { agentId, versionId });
  return NextResponse.json({ ok: true, items }, { headers });
}

export async function POST(req: Request) {
  const [requestId, ip] = await Promise.all([getRequestId(), getClientIp()]);
  const headers = { "x-glovebox-request-id": requestId };

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers });
  }
  const parsed = fileSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(parsed.data.orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const authz = await authorize(ctx, "exception.file");
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const result = await fileException({
    orgId: ctx.org.id,
    agentId: parsed.data.agentId,
    versionId: parsed.data.versionId ?? null,
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    controlRef: parsed.data.controlRef,
    riskRating: parsed.data.riskRating as (typeof riskRating.enumValues)[number],
    compensatingControl: parsed.data.compensatingControl ?? null,
    expiresAt: parsed.data.expiresAt,
    requestedBy: ctx.user.id,
    requestId,
    actorIp: ip,
  });

  return NextResponse.json({ ok: true, exceptionId: result.exceptionId }, { headers });
}
