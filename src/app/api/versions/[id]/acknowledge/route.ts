/**
 * Staff acknowledgement — the signing surface for S7. Any active member
 * except the time-boxed external auditor may acknowledge (policy.ts rule 6).
 */

import { NextResponse } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { resolveApiOrgContext } from "@/lib/trust/api-context";
import { authorize } from "@/lib/policy";
import { getClientIp, getRequestId, getUserAgent } from "@/lib/audit";
import { recordAcknowledgement } from "@/lib/trust/acknowledgements";
import { db } from "@/db";
import { manualVersions, versionSections, audience as audienceEnum } from "@/db/schema";

export const runtime = "nodejs";

const bodySchema = z.object({
  orgSlug: z.string().min(1),
  audience: z.enum(audienceEnum.enumValues as [string, ...string[]]),
});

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
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(parsed.data.orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const authz = await authorize(ctx, "version.acknowledge", { id: versionId, audience: parsed.data.audience as "owner" | "staff" | "it" });
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const version = await db.query.manualVersions.findFirst({ where: and(eq(manualVersions.id, versionId), eq(manualVersions.orgId, ctx.org.id)) });
  if (!version) return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  if (version.status !== "certified") {
    return NextResponse.json({ error: "This version is not certified yet — nothing to acknowledge." }, { status: 400, headers });
  }

  const s7 = await db.query.versionSections.findFirst({
    where: and(eq(versionSections.versionId, versionId), eq(versionSections.sectionKey, "S7")),
  });
  const statementText = s7?.bodyMd || `Acknowledgement of manual version ${version.versionNo} (content hash ${version.contentHash ?? "unknown"}).`;

  const result = await recordAcknowledgement({
    orgId: ctx.org.id,
    versionId,
    userId: ctx.user.id,
    audience: parsed.data.audience as "owner" | "staff" | "it",
    statementText,
    ip,
    userAgent,
    requestId,
  });

  return NextResponse.json({ ok: true, id: result.id, alreadyAcknowledged: result.alreadyAcknowledged }, { headers });
}
