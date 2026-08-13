/**
 * GET /api/versions/[id]/pdf?orgSlug=...&audience=owner|staff|it — streams a
 * single audience's manual as a PDF. Plan §8 Step 10 / M6 item 5.
 *
 * Unlike the full bundle, a single-audience PDF carries no evidence file
 * bytes (only evidence titles inside the claims table), so it is not
 * gated behind the evidence.download rule the way /bundle is — a Viewer
 * (staff) reading their own Staff/Preparer PDF is exactly the intended
 * use. It is also not gated behind plan tier; only the full verification
 * bundle is a plan-limited feature per the locked plan.
 */

import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { claims as claimsTable, versionSections } from "@/db/schema";
import { resolveApiOrgContext } from "@/lib/trust/api-context";
import { authorize } from "@/lib/policy";
import { getRequestId } from "@/lib/audit";
import { getVersionContext } from "@/lib/trust/version-context";
import { listBindingsForVersion } from "@/lib/trust/bindings";
import { renderManualPdf, type ManualAudience, type ManualPdfClaim } from "@/lib/export/pdf";

export const runtime = "nodejs";

const AUDIENCES: ManualAudience[] = ["owner", "staff", "it"];

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: versionId } = await params;
  const requestId = await getRequestId();
  const headers = { "x-glovebox-request-id": requestId };

  const url = new URL(req.url);
  const orgSlug = url.searchParams.get("orgSlug");
  const audienceParam = url.searchParams.get("audience");
  if (!orgSlug) return NextResponse.json({ error: "orgSlug is required" }, { status: 400, headers });
  if (!audienceParam || !AUDIENCES.includes(audienceParam as ManualAudience)) {
    return NextResponse.json({ error: "audience must be one of owner, staff, it" }, { status: 400, headers });
  }
  const audience = audienceParam as ManualAudience;

  const ctx = await resolveApiOrgContext(orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const authz = await authorize(ctx, "version.read", { id: versionId, audience });
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const vctx = await getVersionContext(ctx.org.id, versionId);
  if (!vctx) return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  const { version, agent } = vctx;
  const tier = agent.riskTier as 1 | 2 | 3;

  const [sectionRows, claimRows, bindings] = await Promise.all([
    db
      .select()
      .from(versionSections)
      .where(and(eq(versionSections.versionId, versionId), eq(versionSections.audience, audience)))
      .orderBy(asc(versionSections.ordinal)),
    db.select().from(claimsTable).where(eq(claimsTable.versionId, versionId)),
    listBindingsForVersion(ctx.org.id, versionId),
  ]);

  const evidenceTitlesByClaim = new Map<string, string[]>();
  for (const b of bindings) {
    const arr = evidenceTitlesByClaim.get(b.claimKey) ?? [];
    arr.push(b.evidenceTitle);
    evidenceTitlesByClaim.set(b.claimKey, arr);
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
    : ctx.org.plan === "trial" || ctx.org.watermarkExports
      ? { label: "TRIAL", sublabel: "WATERMARKED" }
      : null;

  const pdfBuffer = await renderManualPdf(audience, {
    orgName: ctx.org.name,
    agentName: agent.name,
    agentPurpose: agent.purpose,
    tier,
    versionNo: version.versionNo,
    status: version.status,
    contentHash: version.contentHash,
    certifiedAt: version.certifiedAt,
    certifierName: version.certifierNameSnapshot,
    reviewDueAt: version.reviewDueAt,
    generatedAt: new Date(),
    watermark,
    sections: sectionRows.map((s) => ({ key: s.sectionKey, title: s.title, bodyMd: s.bodyMd, completeness: s.completeness, claims: pdfClaimsFor(s.sectionKey) })),
  });

  const fileName = `${agent.slug || agent.id}-v${version.versionNo}-${audience}.pdf`;

  return new Response(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${fileName}"`,
      "Content-Length": String(pdfBuffer.byteLength),
    },
  });
}
