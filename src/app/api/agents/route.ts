/**
 * Programmatic CRUD for the agent register (M2). Org-scoped via a required
 * `org` query param / `orgSlug` body field rather than a path segment, since
 * this lives outside the /app/[org]/... UI tree. Same authz + session
 * resolution as the wizard's Server Actions — see src/lib/agents.ts.
 */
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { resolveOrgContext, authorize, listAgents, createAgentDraft } from "@/lib/agents";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const orgSlug = req.nextUrl.searchParams.get("org");
  if (!orgSlug) return NextResponse.json({ error: "Missing ?org=<slug>" }, { status: 400 });

  const ctx = await resolveOrgContext(orgSlug);
  if (!ctx) return NextResponse.json({ error: "Not signed in or not a member of this organization." }, { status: 401 });
  if (!(await authorize(ctx, "agents:read"))) return NextResponse.json({ error: "Not authorized." }, { status: 403 });

  const agents = await listAgents(ctx.orgId);
  return NextResponse.json({ agents });
}

const createSchema = z.object({
  orgSlug: z.string().min(1),
  archetypeKey: z.string().nullable().optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid body", issues: parsed.error.issues }, { status: 400 });

  const ctx = await resolveOrgContext(parsed.data.orgSlug);
  if (!ctx) return NextResponse.json({ error: "Not signed in or not a member of this organization." }, { status: 401 });
  if (!(await authorize(ctx, "agents:create"))) return NextResponse.json({ error: "Not authorized." }, { status: 403 });

  const { agentId, slug } = await createAgentDraft(ctx.orgId, ctx.userId, parsed.data.archetypeKey ?? null);
  return NextResponse.json({ agentId, slug }, { status: 201 });
}
