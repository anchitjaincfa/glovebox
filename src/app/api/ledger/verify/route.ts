/**
 * Re-verifies the current org's entire hash chain from scratch and returns
 * pass/fail. Powers the "Verify chain" button on /app/[org]/ledger.
 */

import { NextResponse } from "next/server";
import { resolveApiOrgContext } from "@/lib/trust/api-context";
import { authorize } from "@/lib/policy";
import { getRequestId } from "@/lib/audit";
import { verifyChain } from "@/lib/trust/ledger";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const requestId = await getRequestId();
  const headers = { "x-glovebox-request-id": requestId };
  const url = new URL(req.url);
  const orgSlug = url.searchParams.get("orgSlug");
  if (!orgSlug) return NextResponse.json({ error: "orgSlug is required" }, { status: 400, headers });

  const ctx = await resolveApiOrgContext(orgSlug);
  if (!ctx) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers });

  const authz = await authorize(ctx, "ledger.read");
  if (authz.decision === "deny") return NextResponse.json({ error: "forbidden", rule: authz.rule }, { status: 403, headers });

  const result = await verifyChain(ctx.org.id);
  return NextResponse.json({ ok: true, ...result }, { headers });
}
