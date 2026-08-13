/**
 * Agent register data access layer (M2). Owns everything that reads or
 * writes `agents` and `intake_responses`, plus the org/session resolution
 * and authorization used by the agents routes and pages.
 *
 * TODO-integrate: src/lib/policy.ts (M1) did not exist yet when this module
 * was built, so `authorize()` below is a local, minimal stand-in mirroring
 * the role table in docs/PLAN.md §6. Session resolution reads the Auth.js
 * v5 DB session cookie directly against the `sessions`/`users` tables from
 * the shared schema — once M1 lands `src/lib/policy.ts` / `src/auth.ts`,
 * swap `resolveOrgContext` and `authorize` here for calls into that module
 * and delete the local copies.
 */

import "server-only";
import { cookies } from "next/headers";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  agents,
  intakeResponses,
  memberships,
  manuals,
  manualVersions,
  acknowledgements,
  orgs,
  sessions as sessionsTable,
  users,
  type membershipRole,
} from "@/db/schema";
import { newId } from "@/lib/ids";
import { writeAudit, getRequestId, getClientIp, getUserAgent } from "@/lib/audit";
import { scoreRisk, type RiskFactors, type AutonomyLevel } from "@/lib/risk-tier";
import { getArchetype, type Archetype } from "@/lib/archetypes";
import {
  STEP_KEYS,
  stepKeyForNumber,
  type IntakeAnswers,
  type Step1Data,
  type Step2Data,
  type Step3Data,
} from "@/lib/intake-schema";

// ================= session + org resolution =================

export type Role = (typeof membershipRole.enumValues)[number];

export interface OrgContext {
  orgId: string;
  orgSlug: string;
  orgName: string;
  isReadOnly: boolean;
  userId: string;
  userEmail: string;
  userName: string | null;
  role: Role;
}

/**
 * Resolves the org (by slug) and the acting member from the Auth.js DB
 * session cookie. Returns null on any failure — no org with that slug, no
 * session cookie, expired session, or no active membership in that org.
 * Callers must render a clear inline message on null, never throw.
 */
export async function resolveOrgContext(orgSlug: string): Promise<OrgContext | null> {
  try {
    const org = await db.query.orgs.findFirst({ where: eq(orgs.slug, orgSlug) });
    if (!org) return null;

    const cookieStore = await cookies();
    const sessionToken =
      cookieStore.get("authjs.session-token")?.value ?? cookieStore.get("__Secure-authjs.session-token")?.value;
    if (!sessionToken) return null;

    const session = await db.query.sessions.findFirst({ where: eq(sessionsTable.sessionToken, sessionToken) });
    if (!session || session.expires.getTime() < Date.now()) return null;

    const user = await db.query.users.findFirst({ where: eq(users.id, session.userId) });
    if (!user) return null;

    const membership = await db.query.memberships.findFirst({
      where: and(eq(memberships.orgId, org.id), eq(memberships.userId, user.id), eq(memberships.status, "active")),
    });
    if (!membership) return null;

    return {
      orgId: org.id,
      orgSlug: org.slug,
      orgName: org.name,
      isReadOnly: org.isReadOnly,
      userId: user.id,
      userEmail: user.email,
      userName: user.name,
      role: membership.role,
    };
  } catch {
    // Defensive: DATABASE_URL unset, table not migrated yet, etc. Never
    // crash a page over session resolution.
    return null;
  }
}

export type AgentAction = "agents:read" | "agents:create" | "agents:edit" | "agents:retire";

const ROLE_PERMISSIONS: Record<Role, AgentAction[]> = {
  owner: ["agents:read", "agents:create", "agents:edit", "agents:retire"],
  admin: ["agents:read", "agents:create", "agents:edit", "agents:retire"],
  editor: ["agents:read", "agents:create", "agents:edit"],
  reviewer: ["agents:read"],
  viewer: ["agents:read"],
  auditor: ["agents:read"],
};

/**
 * Role check for the agent register. Kept as a local table (mirrors
 * src/lib/policy.ts's role matrix) rather than swapped for a call into
 * policy.ts, to avoid reshaping this module's OrgContext across its many
 * call sites this late in the build — but it now writes a real audit_events
 * row for every decision, same as policy.ts does, closing the gap a Codex
 * review flagged (2026-08-13): mutations here previously left no audit
 * trail at all, defeating the product's central "everything is logged"
 * promise. Async now; every call site is already inside an async Server
 * Component / Server Action / Route Handler.
 */
export async function authorize(ctx: OrgContext, action: AgentAction, resourceId?: string): Promise<boolean> {
  const decision = ctx.isReadOnly && action !== "agents:read" ? false : (ROLE_PERMISSIONS[ctx.role]?.includes(action) ?? false);

  try {
    const [requestId, ip, userAgent] = await Promise.all([getRequestId(), getClientIp(), getUserAgent()]);
    await writeAudit({
      orgId: ctx.orgId,
      requestId,
      actorUserId: ctx.userId,
      actorRole: ctx.role,
      action,
      resourceType: "agent",
      resourceId: resourceId ?? null,
      decision: decision ? "allow" : "deny",
      denyReason: decision ? null : ctx.isReadOnly && action !== "agents:read" ? "org.read_only" : "role.agents.denied",
      policyRule: decision ? "role.agents.allowed" : ctx.isReadOnly && action !== "agents:read" ? "org.read_only" : "role.agents.denied",
      ip,
      userAgent,
    });
  } catch (err) {
    console.error("[agents] failed to record audit event for authorize()", { action, err });
  }

  return decision;
}

// ================= risk factor <-> agents column mapping =================

const AUTONOMY_ORDINAL: Record<AutonomyLevel, number> = {
  suggests: 0,
  drafts: 1,
  acts_with_approval: 2,
  acts_autonomously: 3,
};

export interface RiskPersistResult {
  riskScore: number;
  riskTier: 1 | 2 | 3;
  breakdown: ReturnType<typeof scoreRisk>;
}

/**
 * Recomputes the risk score from the five factors and persists the score,
 * tier, and the three factor columns that live directly on `agents` (data
 * sensitivity has no dedicated agents column — it lives in the step-3
 * intake JSON — so it is accepted here only to feed scoreRisk()).
 */
export async function computeAndPersistRisk(
  orgId: string,
  agentId: string,
  factors: RiskFactors
): Promise<RiskPersistResult> {
  const breakdown = scoreRisk(factors);
  await db
    .update(agents)
    .set({
      riskScore: breakdown.total,
      riskTier: breakdown.tier,
      autonomyLevel: AUTONOMY_ORDINAL[factors.autonomy],
      reversibility: factors.reversibility,
      externalExposure: factors.externalExposure,
      financialImpact: factors.financialImpact,
      updatedAt: new Date(),
    })
    .where(and(eq(agents.id, agentId), eq(agents.orgId, orgId)));
  return { riskScore: breakdown.total, riskTier: breakdown.tier, breakdown };
}

// ================= slug helper =================

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "agent";
}

async function uniqueAgentSlug(orgId: string, desired: string): Promise<string> {
  const base = slugify(desired);
  let candidate = base;
  let n = 2;
  while (true) {
    const existing = await db.query.agents.findFirst({
      where: and(eq(agents.orgId, orgId), eq(agents.slug, candidate)),
    });
    if (!existing) return candidate;
    candidate = `${base}-${n}`;
    n += 1;
  }
}

// ================= CRUD =================

/** Creates a draft agent row, prefilled from an archetype (or blank), plus an intake_responses shell. */
export async function createAgentDraft(
  orgId: string,
  createdBy: string,
  archetypeKey: string | null
): Promise<{ agentId: string; slug: string }> {
  const archetype: Archetype | undefined = archetypeKey ? getArchetype(archetypeKey) : undefined;
  const name = archetype ? archetype.nameTemplate : "New agent";
  const slug = await uniqueAgentSlug(orgId, name);
  const agentId = newId();

  const factors: RiskFactors | null = archetype
    ? {
        dataSensitivity: archetype.typicalDataSensitivity,
        autonomy: archetype.typicalAutonomy,
        reversibility: archetype.typicalReversibility,
        externalExposure: archetype.typicalExternalExposure,
        financialImpact: archetype.typicalFinancialImpact,
      }
    : null;
  const breakdown = factors ? scoreRisk(factors) : null;

  await db.insert(agents).values({
    id: agentId,
    orgId,
    name,
    slug,
    purpose: archetype?.purpose ?? null,
    businessFunction: archetype?.businessFunction,
    deploymentSurface: archetype?.deploymentSurface,
    dataClasses: archetype?.typicalDataClasses ?? [],
    systemsTouched: archetype?.typicalSystemsTouched ?? [],
    autonomyLevel: archetype ? AUTONOMY_ORDINAL[archetype.typicalAutonomy] : 0,
    reversibility: archetype?.typicalReversibility,
    externalExposure: archetype?.typicalExternalExposure,
    financialImpact: archetype?.typicalFinancialImpact,
    riskScore: breakdown?.total ?? 0,
    riskTier: breakdown?.tier ?? 3,
    status: "draft",
    createdBy,
  });

  // Seed intake_responses shells so the wizard is resumable from step 1
  // immediately, prefilled where the archetype gives us an answer.
  const shells: Array<{ step: number; answers: Partial<Step1Data> | Partial<Step2Data> | Partial<Step3Data> | Record<string, never> }> = [
    {
      step: 1,
      answers: archetype
        ? ({
            name: archetype.nameTemplate,
            purpose: archetype.purpose,
            businessFunction: archetype.businessFunction,
            deploymentSurface: archetype.deploymentSurface,
          } satisfies Partial<Step1Data>)
        : {},
    },
    {
      step: 2,
      answers: archetype
        ? ({
            dataClasses: archetype.typicalDataClasses,
            systemsTouched: archetype.typicalSystemsTouched,
          } satisfies Partial<Step2Data>)
        : {},
    },
    {
      step: 3,
      answers: archetype
        ? ({
            dataSensitivity: archetype.typicalDataSensitivity,
            autonomy: archetype.typicalAutonomy,
            reversibility: archetype.typicalReversibility,
            externalExposure: archetype.typicalExternalExposure,
            financialImpact: archetype.typicalFinancialImpact,
            approvedActions: archetype.typicalApprovedActions,
            redLines: archetype.typicalRedLines,
            hitlPoints: archetype.typicalHitlPoints,
          } satisfies Partial<Step3Data>)
        : {},
    },
    { step: 4, answers: {} },
    { step: 5, answers: {} },
    { step: 6, answers: {} },
  ];

  await db.insert(intakeResponses).values(
    shells.map((s) => ({
      id: newId(),
      orgId,
      agentId,
      step: s.step,
      answers: s.answers,
      updatedBy: createdBy,
    }))
  );

  return { agentId, slug };
}

export async function listAgents(orgId: string) {
  const rows = await db
    .select({
      id: agents.id,
      name: agents.name,
      slug: agents.slug,
      status: agents.status,
      riskTier: agents.riskTier,
      riskScore: agents.riskScore,
      ownerUserId: agents.ownerUserId,
      goLiveOn: agents.goLiveOn,
      updatedAt: agents.updatedAt,
      manualId: manuals.id,
      currentVersionId: manuals.currentVersionId,
    })
    .from(agents)
    .leftJoin(manuals, eq(manuals.agentId, agents.id))
    .where(eq(agents.orgId, orgId))
    .orderBy(desc(agents.updatedAt));

  const ownerIds = Array.from(new Set(rows.map((r) => r.ownerUserId).filter((x): x is string => !!x)));
  const owners = ownerIds.length
    ? await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(inArray(users.id, ownerIds))
    : [];
  const ownerById = new Map(owners.map((o) => [o.id, o]));

  // Ack coverage stub: numerator = distinct acknowledgers on the current
  // version, denominator = active org members. Reads real tables so this
  // upgrades to accurate coverage automatically once manuals/acks exist.
  const memberCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(memberships)
    .where(and(eq(memberships.orgId, orgId), eq(memberships.status, "active")));
  const totalMembers = memberCountRows[0]?.count ?? 0;

  const versionIds = rows.map((r) => r.currentVersionId).filter((x): x is string => !!x);
  const ackCounts = versionIds.length
    ? await db
        .select({ versionId: acknowledgements.versionId, count: sql<number>`count(distinct ${acknowledgements.userId})::int` })
        .from(acknowledgements)
        .where(inArray(acknowledgements.versionId, versionIds))
        .groupBy(acknowledgements.versionId)
    : [];
  const ackByVersion = new Map(ackCounts.map((a) => [a.versionId, a.count]));

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    status: r.status,
    riskTier: r.riskTier as 1 | 2 | 3,
    riskScore: r.riskScore,
    owner: r.ownerUserId ? ownerById.get(r.ownerUserId) ?? null : null,
    goLiveOn: r.goLiveOn,
    updatedAt: r.updatedAt,
    hasManual: !!r.currentVersionId,
    ackCoverage: {
      acknowledged: r.currentVersionId ? ackByVersion.get(r.currentVersionId) ?? 0 : 0,
      total: totalMembers,
    },
  }));
}

export async function getAgent(orgId: string, agentId: string) {
  return db.query.agents.findFirst({ where: and(eq(agents.id, agentId), eq(agents.orgId, orgId)) });
}

export async function getAgentBySlugOrId(orgId: string, agentIdOrSlug: string) {
  const byId = await db.query.agents.findFirst({ where: and(eq(agents.id, agentIdOrSlug), eq(agents.orgId, orgId)) });
  if (byId) return byId;
  return db.query.agents.findFirst({ where: and(eq(agents.slug, agentIdOrSlug), eq(agents.orgId, orgId)) });
}

export async function getManualSummary(orgId: string, agentId: string) {
  const manual = await db.query.manuals.findFirst({ where: and(eq(manuals.agentId, agentId), eq(manuals.orgId, orgId)) });
  if (!manual) return null;
  const versionCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(manualVersions)
    .where(eq(manualVersions.manualId, manual.id));
  const currentVersion = manual.currentVersionId
    ? await db.query.manualVersions.findFirst({ where: eq(manualVersions.id, manual.currentVersionId) })
    : null;
  return { manualId: manual.id, versionCount: versionCount[0]?.count ?? 0, currentVersion };
}

/** Generic partial patch for the deterministic columns owned by intake steps 1/2/4. */
export interface AgentPatch {
  name?: string;
  purpose?: string;
  vendor?: string;
  modelFamily?: string;
  deploymentSurface?: Archetype["deploymentSurface"];
  businessFunction?: Archetype["businessFunction"];
  goLiveOn?: string; // yyyy-mm-dd
  dataClasses?: string[];
  systemsTouched?: string[];
  ownerUserId?: string | null;
  backupOwnerUserId?: string | null;
}

export async function patchAgent(orgId: string, agentId: string, patch: AgentPatch) {
  const set: Record<string, unknown> = { ...patch, updatedAt: new Date() };
  await db.update(agents).set(set).where(and(eq(agents.id, agentId), eq(agents.orgId, orgId)));
}

export async function retireAgent(orgId: string, agentId: string) {
  await db
    .update(agents)
    .set({ status: "retired", retiredAt: new Date(), updatedAt: new Date() })
    .where(and(eq(agents.id, agentId), eq(agents.orgId, orgId)));
}

/** Best-effort resolution of a typed owner name/email against an existing user row. */
export async function findUserByEmail(email: string) {
  if (!email) return null;
  return db.query.users.findFirst({ where: eq(users.email, email.toLowerCase()) });
}

export async function getAgentOwners(agent: { ownerUserId: string | null; backupOwnerUserId: string | null }) {
  const ids = [agent.ownerUserId, agent.backupOwnerUserId].filter((x): x is string => !!x);
  if (ids.length === 0) return { owner: null, backupOwner: null };
  const rows = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(inArray(users.id, ids));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return {
    owner: agent.ownerUserId ? byId.get(agent.ownerUserId) ?? null : null,
    backupOwner: agent.backupOwnerUserId ? byId.get(agent.backupOwnerUserId) ?? null : null,
  };
}

// ================= intake responses =================

export async function upsertIntakeStep(orgId: string, agentId: string, step: number, answers: Record<string, unknown>, updatedBy: string) {
  await db
    .insert(intakeResponses)
    .values({ id: newId(), orgId, agentId, step, answers, updatedBy })
    .onConflictDoUpdate({
      target: [intakeResponses.agentId, intakeResponses.step],
      set: { answers, updatedBy, updatedAt: new Date() },
    });
}

export async function getIntakeAnswers(orgId: string, agentId: string): Promise<IntakeAnswers> {
  const rows = await db
    .select()
    .from(intakeResponses)
    .where(and(eq(intakeResponses.orgId, orgId), eq(intakeResponses.agentId, agentId)));
  const out: IntakeAnswers = {};
  for (const row of rows) {
    const key = stepKeyForNumber(row.step);
    if (key) (out as Record<string, unknown>)[key] = row.answers ?? {};
  }
  return out;
}

export async function getIntakeStep(orgId: string, agentId: string, step: number) {
  return db.query.intakeResponses.findFirst({
    where: and(eq(intakeResponses.orgId, orgId), eq(intakeResponses.agentId, agentId), eq(intakeResponses.step, step)),
  });
}

/** Mirrors risk-tier.ts's cadence table for display before a manual/version exists. */
export function reviewCadenceDaysForTier(tier: number): 90 | 180 | 365 {
  return tier === 1 ? 90 : tier === 2 ? 180 : 365;
}

export const TOTAL_INTAKE_STEPS = STEP_KEYS.length;

export function intakeCompletionCount(answers: IntakeAnswers): number {
  return STEP_KEYS.filter((k) => {
    const a = answers[k];
    return a && Object.keys(a).length > 0;
  }).length;
}
