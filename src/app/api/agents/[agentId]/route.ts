import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  resolveOrgContext,
  authorize,
  getAgentBySlugOrId,
  patchAgent,
  retireAgent,
  getIntakeAnswers,
} from "@/lib/agents";

export const runtime = "nodejs";

async function ctxFromQuery(req: NextRequest) {
  const orgSlug = req.nextUrl.searchParams.get("org");
  if (!orgSlug) return { error: NextResponse.json({ error: "Missing ?org=<slug>" }, { status: 400 }) } as const;
  const ctx = await resolveOrgContext(orgSlug);
  if (!ctx) return { error: NextResponse.json({ error: "Not signed in or not a member of this organization." }, { status: 401 }) } as const;
  return { ctx } as const;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const resolved = await ctxFromQuery(req);
  if ("error" in resolved) return resolved.error;
  const { ctx } = resolved;
  if (!(await authorize(ctx, "agents:read"))) return NextResponse.json({ error: "Not authorized." }, { status: 403 });

  const agent = await getAgentBySlugOrId(ctx.orgId, agentId);
  if (!agent) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const intake = await getIntakeAnswers(ctx.orgId, agent.id);
  return NextResponse.json({ agent, intake });
}

const patchSchema = z.object({
  orgSlug: z.string().min(1),
  patch: z.object({
    name: z.string().min(2).optional(),
    purpose: z.string().optional(),
    vendor: z.string().optional(),
    modelFamily: z.string().optional(),
    deploymentSurface: z.enum(["vendor_saas", "browser_extension", "api_integration", "internal_script", "desktop_app"]).optional(),
    businessFunction: z.enum(["bookkeeping", "tax_prep", "payroll", "audit", "advisory", "client_comms", "admin", "other"]).optional(),
    goLiveOn: z.string().optional(),
    dataClasses: z.array(z.string()).optional(),
    systemsTouched: z.array(z.string()).optional(),
    ownerUserId: z.string().nullable().optional(),
    backupOwnerUserId: z.string().nullable().optional(),
  }),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid body", issues: parsed.error.issues }, { status: 400 });

  const ctx = await resolveOrgContext(parsed.data.orgSlug);
  if (!ctx) return NextResponse.json({ error: "Not signed in or not a member of this organization." }, { status: 401 });
  if (!(await authorize(ctx, "agents:edit"))) return NextResponse.json({ error: "Not authorized." }, { status: 403 });

  const agent = await getAgentBySlugOrId(ctx.orgId, agentId);
  if (!agent) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await patchAgent(ctx.orgId, agent.id, parsed.data.patch);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const resolved = await ctxFromQuery(req);
  if ("error" in resolved) return resolved.error;
  const { ctx } = resolved;
  if (!(await authorize(ctx, "agents:retire"))) return NextResponse.json({ error: "Not authorized." }, { status: 403 });

  const agent = await getAgentBySlugOrId(ctx.orgId, agentId);
  if (!agent) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await retireAgent(ctx.orgId, agent.id);
  return NextResponse.json({ ok: true });
}
