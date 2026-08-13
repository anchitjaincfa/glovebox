/**
 * GET /api/versions/[id]/bundle?orgSlug=... — builds and streams the full
 * verification bundle ZIP for a manual version. Plan §8 Step 10 / M6 item 4.
 *
 * Two independent gates, both enforced before any bundle work happens:
 *   1. Plan tier — sandbox orgs, or orgs with bundlesEnabled=false, get a
 *      403 with an explanatory message. Per invariant #4, this is the ONLY
 *      thing plan tier gates on export routes (never truncating content).
 *   2. Evidence visibility — the bundle packages real evidence file bytes,
 *      so it reuses the existing evidence.download policy rule (denies
 *      viewer outright, denies auditor without a full grant) rather than
 *      inventing a parallel access rule.
 */

import { NextResponse } from "next/server";
import { resolveApiOrgContext } from "@/lib/trust/api-context";
import { authorize } from "@/lib/policy";
import { getClientIp, getRequestId, getUserAgent } from "@/lib/audit";
import { buildVerificationBundle } from "@/lib/export/bundle";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: versionId } = await params;
  const [requestId, ip, userAgent] = await Promise.all([getRequestId(), getClientIp(), getUserAgent()]);
  const headers = { "x-glovebox-request-id": requestId };

  const url = new URL(req.url);
  const orgSlug = url.searchParams.get("orgSlug");
  if (!orgSlug) return NextResponse.json({ error: "orgSlug is required" }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const readAuthz = await authorize(ctx, "version.read", { id: versionId });
  if (readAuthz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: readAuthz.rule }, { status: 403, headers });

  const evidenceAuthz = await authorize(ctx, "evidence.download", { id: versionId });
  if (evidenceAuthz.decision === "deny") {
    return NextResponse.json(
      {
        error:
          "Your role cannot download the full verification bundle, because it contains bound evidence file bytes. " +
          "Download a single audience PDF instead, or ask an Owner/Admin for the bundle.",
        rule: evidenceAuthz.rule,
      },
      { status: 403, headers }
    );
  }

  if (ctx.org.plan === "sandbox" || !ctx.org.bundlesEnabled) {
    return NextResponse.json(
      {
        error:
          ctx.org.plan === "sandbox"
            ? "Verification bundles are not available on sandbox organizations. This is a plan-tier limit, not a data restriction — nothing about your manuals is hidden or degraded."
            : "Verification bundles are not enabled on this plan yet. Contact your Glovebox account owner to enable bundle exports.",
      },
      { status: 403, headers }
    );
  }

  const result = await buildVerificationBundle({
    orgId: ctx.org.id,
    versionId,
    actorUserId: ctx.user.id,
    actorIp: ip,
    actorUserAgent: userAgent,
    requestId,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 404, headers });
  }

  return new Response(new Uint8Array(result.zipBytes), {
    status: 200,
    headers: {
      ...headers,
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${result.fileName}"`,
      "Content-Length": String(result.byteSize),
      "X-Glovebox-Bundle-Sha256": result.sha256,
    },
  });
}
