"use server";

/**
 * Server Actions backing the agent register + intake wizard (M2). Every
 * write resolves the org/session context and calls the local `authorize()`
 * stub in src/lib/agents.ts before touching the database — see the
 * TODO-integrate note there for wiring into M1's real policy engine.
 */

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { ZodError } from "zod";
import {
  resolveOrgContext,
  authorize,
  createAgentDraft,
  upsertIntakeStep,
  computeAndPersistRisk,
  patchAgent,
  retireAgent,
  findUserByEmail,
  getAgentBySlugOrId,
} from "@/lib/agents";
import { schemaForStep, stepKeyForNumber, STEP3_PII_SCAN_FIELDS, type Step3Data } from "@/lib/intake-schema";
import { scanFieldsForPii, type PiiFinding } from "@/lib/pii-scan";
import type { RiskScoreBreakdown } from "@/lib/risk-tier";

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  piiFindings?: PiiFinding[];
  data?: T;
}

function fieldErrorsFromZod(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

export async function createAgentFromArchetypeAction(orgSlug: string, archetypeKey: string | null): Promise<ActionResult> {
  const ctx = await resolveOrgContext(orgSlug);
  if (!ctx) return { ok: false, error: "Sign in to this organization to create an agent." };
  if (!(await authorize(ctx, "agents:create"))) return { ok: false, error: "Your role cannot create agents." };

  const { agentId } = await createAgentDraft(ctx.orgId, ctx.userId, archetypeKey);
  revalidatePath(`/app/${orgSlug}/agents`);
  redirect(`/app/${orgSlug}/agents/${agentId}/intake/1`);
}

/**
 * Plain `Promise<void>` wrapper so this can be bound directly into a
 * `<form action={...}>` (whose action prop requires a void-returning
 * function). On success it redirects (throws), same as the action above;
 * on failure it just swallows the ActionResult since the picker page
 * already gates access before rendering these forms.
 */
export async function createAgentFromArchetypeFormAction(orgSlug: string, archetypeKey: string | null): Promise<void> {
  await createAgentFromArchetypeAction(orgSlug, archetypeKey);
}

export interface SaveIntakeStepResult {
  riskBreakdown?: RiskScoreBreakdown;
}

export async function saveIntakeStepAction(
  orgSlug: string,
  agentId: string,
  step: number,
  rawAnswers: Record<string, unknown>
): Promise<ActionResult<SaveIntakeStepResult>> {
  const ctx = await resolveOrgContext(orgSlug);
  if (!ctx) return { ok: false, error: "Sign in to this organization to edit this agent." };
  if (!(await authorize(ctx, "agents:edit"))) return { ok: false, error: "Your role cannot edit agents." };

  const agent = await getAgentBySlugOrId(ctx.orgId, agentId);
  if (!agent) return { ok: false, error: "Agent not found." };

  const stepKey = stepKeyForNumber(step);
  const schema = schemaForStep(step);
  if (!stepKey || !schema) return { ok: false, error: "Invalid intake step." };

  // Code-only PII pre-screen — runs before any persistence, never through the model.
  if (stepKey === "authority_autonomy") {
    const scanTargets: Record<string, string> = {};
    for (const field of STEP3_PII_SCAN_FIELDS) {
      const v = rawAnswers[field as string];
      if (typeof v === "string") scanTargets[field as string] = v;
    }
    const scan = scanFieldsForPii(scanTargets);
    if (scan.blocked) {
      return {
        ok: false,
        error: `This looks like it contains ${scan.findings[0].label} in "${scan.findings[0].field}". Remove it before saving — describe the control, don't paste the value.`,
        piiFindings: scan.findings,
      };
    }
  }

  const parsed = schema.safeParse(rawAnswers);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fieldErrorsFromZod(parsed.error) };
  }

  await upsertIntakeStep(ctx.orgId, agent.id, step, parsed.data as Record<string, unknown>, ctx.userId);

  let riskBreakdown: RiskScoreBreakdown | undefined;

  if (stepKey === "identity") {
    const d = parsed.data as { name: string; purpose: string; vendor: string; modelFamily?: string; deploymentSurface: string; businessFunction: string; goLiveOn: string };
    await patchAgent(ctx.orgId, agent.id, {
      name: d.name,
      purpose: d.purpose,
      vendor: d.vendor,
      modelFamily: d.modelFamily || undefined,
      deploymentSurface: d.deploymentSurface as never,
      businessFunction: d.businessFunction as never,
      goLiveOn: d.goLiveOn,
    });
  } else if (stepKey === "data_systems") {
    const d = parsed.data as { dataClasses: string[]; systemsTouched: string[] };
    await patchAgent(ctx.orgId, agent.id, { dataClasses: d.dataClasses, systemsTouched: d.systemsTouched });
  } else if (stepKey === "authority_autonomy") {
    const d = parsed.data as Step3Data;
    const result = await computeAndPersistRisk(ctx.orgId, agent.id, {
      dataSensitivity: d.dataSensitivity,
      autonomy: d.autonomy,
      reversibility: d.reversibility,
      externalExposure: d.externalExposure,
      financialImpact: d.financialImpact,
    });
    riskBreakdown = result.breakdown;
  } else if (stepKey === "people") {
    const d = parsed.data as { ownerEmail: string; backupOwnerEmail?: string };
    const owner = await findUserByEmail(d.ownerEmail);
    const backup = d.backupOwnerEmail ? await findUserByEmail(d.backupOwnerEmail) : null;
    await patchAgent(ctx.orgId, agent.id, {
      ownerUserId: owner?.id ?? null,
      backupOwnerUserId: backup?.id ?? null,
    });
  }

  revalidatePath(`/app/${orgSlug}/agents/${agent.id}`);
  revalidatePath(`/app/${orgSlug}/agents/${agent.id}/intake/${step}`);
  revalidatePath(`/app/${orgSlug}/agents`);

  return { ok: true, data: { riskBreakdown } };
}

export async function retireAgentAction(orgSlug: string, agentId: string): Promise<ActionResult> {
  const ctx = await resolveOrgContext(orgSlug);
  if (!ctx) return { ok: false, error: "Sign in to this organization to retire an agent." };
  if (!(await authorize(ctx, "agents:retire"))) return { ok: false, error: "Your role cannot retire agents." };

  const agent = await getAgentBySlugOrId(ctx.orgId, agentId);
  if (!agent) return { ok: false, error: "Agent not found." };

  await retireAgent(ctx.orgId, agent.id);
  revalidatePath(`/app/${orgSlug}/agents`);
  revalidatePath(`/app/${orgSlug}/agents/${agent.id}`);
  return { ok: true };
}
