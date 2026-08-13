/**
 * POST /api/manuals/[id]/generate — the one streamed claude-opus-5 call that
 * turns an agent's intake into a certified-ready draft manual. Plan §8 Step
 * 3.
 *
 * `[id]` is the AGENT id, not a manual id — manuals are 1:1 with agents
 * (manuals.agent_id is unique) and no manual row exists yet before the
 * first generation, so keying this route on the agent is what actually
 * lets it find-or-create the manual. The route lives under /api/manuals/
 * per the module contract; the param name reflects what you hand it.
 *
 * Response shape: every response is Server-Sent Events
 * (`text/event-stream`), even the ones that fail before a single model
 * token is generated (missing API key, not authorized, agent not found).
 * The client always reads the body as an SSE stream and switches on
 * `event.type`; there is no separate "sometimes JSON, sometimes SSE"
 * branch to get wrong. Event types:
 *
 *   section  — { key, audience, body_md, claimCount }        (live preview, best-effort)
 *   progress — { outputTokens, elapsedMs }                    (periodic)
 *   refusal  — { message, category }                          (stop_reason === "refusal")
 *   error    — { message }                                    (any other failure)
 *   done     — { manualVersionId, versionNo, openGaps, blockingGaps, costCents, inputTokens, outputTokens }
 */

import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  agents,
  claims as claimsTable,
  evidenceItems,
  generationRuns,
  manuals,
  manualVersions,
  memberships,
  orgs,
  users,
  versionSections,
} from "@/db/schema";
import { newId } from "@/lib/ids";
import { auth } from "@/lib/auth";
import { authorize } from "@/lib/policy";
import type { OrgContext, Role } from "@/lib/org-context";
import { getIntakeAnswers } from "@/lib/agents";
import { scoreRisk, type RiskScoreBreakdown } from "@/lib/risk-tier";
import { scanValueForPii } from "@/lib/pii-scan";
import { ARCHETYPES } from "@/lib/archetypes";
import { SECTION_SPEC, isSectionRequiredAtTier, type SectionAudience } from "@/lib/manual-sections-spec";
import { getAnthropicClient, hasAnthropicKey, MissingAnthropicKeyError, DRAFTING_MODEL, computeCostCents } from "@/lib/ai/client";
import { buildSystemBlocks } from "@/lib/ai/system-prompt";
import { MANUAL_DRAFT_JSON_SCHEMA, ManualDraftSchema } from "@/lib/ai/manual-draft-schema";
import { scanForCompleteSections, newSectionScanState } from "@/lib/ai/stream-section-parser";
import {
  renderIdentityFactsBlock,
  renderAccountabilityFactsBlock,
  renderRiskTierSection,
  renderO8,
  renderS7,
} from "@/lib/ai/render-templates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROMPT_VERSION = "m3-2026-08-13";

// ================= SSE plumbing =================

const encoder = new TextEncoder();

type SseEvent = Record<string, unknown>;

function frame(event: SseEvent): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(event)}\n\n`);
}

/** A one-shot SSE response — used for failures that happen before any model call. */
function sseOnce(event: SseEvent): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(frame(event));
      controller.close();
    },
  });
  return new Response(stream, { headers: sseHeaders() });
}

function sseHeaders(): HeadersInit {
  return {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  };
}

// ================= org/session resolution =================
// This route is not under /app/[org]/... — there's no org slug in the URL,
// only the agent id — so it can't reuse getSessionAndOrg(orgSlug). Resolve
// the org from the agent's own org_id instead, then build the same
// OrgContext shape src/lib/org-context.ts produces so authorize() from
// src/lib/policy.ts works identically here.

type ResolveResult =
  | { ok: true; ctx: OrgContext; agent: typeof agents.$inferSelect }
  | { ok: false; status: number; message: string };

async function resolveGenerationContext(agentId: string): Promise<ResolveResult> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { ok: false, status: 401, message: "You must be signed in to generate a manual." };
  }

  const agent = await db.query.agents.findFirst({ where: eq(agents.id, agentId) });
  if (!agent) {
    return { ok: false, status: 404, message: "Agent not found." };
  }

  const org = await db.query.orgs.findFirst({ where: eq(orgs.id, agent.orgId) });
  if (!org) {
    return { ok: false, status: 404, message: "Organization not found." };
  }

  const membership = await db.query.memberships.findFirst({
    where: and(eq(memberships.orgId, org.id), eq(memberships.userId, userId), eq(memberships.status, "active")),
  });
  if (!membership) {
    return { ok: false, status: 403, message: "You are not an active member of this organization." };
  }

  const dbUser = await db.query.users.findFirst({ where: eq(users.id, userId) });

  const ctx: OrgContext = {
    user: {
      id: userId,
      email: dbUser?.email ?? session.user?.email ?? "",
      name: dbUser?.name ?? session.user?.name ?? null,
      title: dbUser?.title ?? null,
      image: dbUser?.image ?? session.user?.image ?? null,
    },
    org,
    membership,
    role: membership.role as Role,
  };

  return { ok: true, ctx, agent };
}

// ================= route =================

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: agentId } = await params;

  let resolved: ResolveResult;
  try {
    resolved = await resolveGenerationContext(agentId);
  } catch (err) {
    console.error("[generate] failed to resolve org context", err);
    return sseOnce({ type: "error", message: "Could not resolve your session or organization. Try signing in again." });
  }

  if (!resolved.ok) {
    return sseOnce({ type: "error", message: resolved.message });
  }
  const { ctx, agent } = resolved;

  const authz = await authorize(ctx, "manual.generate", { id: agent.id });
  if (authz.decision === "deny") {
    return sseOnce({ type: "error", message: `Your role ("${ctx.role}") is not permitted to generate manuals here (${authz.rule}).` });
  }

  if (!hasAnthropicKey()) {
    return sseOnce({ type: "error", message: new MissingAnthropicKeyError().message });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: SseEvent) => {
        try {
          controller.enqueue(frame(event));
        } catch {
          // controller already closed (client disconnected) — nothing to do
        }
      };
      try {
        await runGeneration(ctx, agent, send);
      } catch (err) {
        console.error("[generate] unhandled error during generation", err);
        send({ type: "error", message: err instanceof Error ? err.message : "Generation failed unexpectedly." });
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, { headers: sseHeaders() });
}

// ================= generation =================

interface ReconciledClaim {
  sectionKey: string;
  claimKey: string;
  claimText: string;
  requiresEvidence: boolean;
  grounded: boolean;
  gapQuestion: string | null;
}

interface ReconciledSection {
  sectionKey: string;
  audience: SectionAudience;
  ordinal: number;
  title: string;
  bodyMd: string;
  isRequired: boolean;
}

function overrideClaim(claims: ReconciledClaim[], sectionKey: string, claimKey: string, grounded: boolean, fallbackGapQuestion: string) {
  const claim = claims.find((c) => c.sectionKey === sectionKey && c.claimKey === claimKey);
  if (!claim) return;
  claim.grounded = grounded;
  claim.gapQuestion = grounded ? null : fallbackGapQuestion;
}

async function runGeneration(ctx: OrgContext, agent: typeof agents.$inferSelect, send: (event: SseEvent) => void) {
  const startedAt = Date.now();

  // ---- 1. gather inputs ----
  const answers = await getIntakeAnswers(ctx.org.id, agent.id);

  const step3 = answers.authority_autonomy;
  const hasFullStep3 = !!(
    step3?.dataSensitivity &&
    step3?.autonomy &&
    step3?.reversibility &&
    step3?.externalExposure &&
    step3?.financialImpact
  );
  if (!hasFullStep3) {
    send({
      type: "error",
      message:
        "Complete intake step 3 (Authority and autonomy) before generating a manual — the risk tier it produces is deterministic and drives every section of the manual, so generation refuses to guess at it.",
    });
    return;
  }
  const breakdown: RiskScoreBreakdown = scoreRisk({
    dataSensitivity: step3!.dataSensitivity!,
    autonomy: step3!.autonomy!,
    reversibility: step3!.reversibility!,
    externalExposure: step3!.externalExposure!,
    financialImpact: step3!.financialImpact!,
  });

  // Best-effort archetype match. The agents table does not persist which
  // archetype an agent was created from (createAgentDraft() only uses it
  // to prefill intake) — this is a known gap in M2's schema, not something
  // M3 can fix from here. Matching on the exact prefilled name is the best
  // available signal; it silently yields no archetype for renamed agents.
  const archetype = ARCHETYPES.find((a) => a.nameTemplate === agent.name) ?? null;

  const ownerIds = [agent.ownerUserId, agent.backupOwnerUserId].filter((x): x is string => !!x);
  const ownerRows = ownerIds.length
    ? await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(inArray(users.id, ownerIds))
    : [];
  const ownerById = new Map(ownerRows.map((r) => [r.id, r]));
  const owner = agent.ownerUserId ? ownerById.get(agent.ownerUserId) ?? null : null;
  const backupOwner = agent.backupOwnerUserId ? ownerById.get(agent.backupOwnerUserId) ?? null : null;

  const evidenceOnFile = await db
    .select({ title: evidenceItems.title, kind: evidenceItems.kind })
    .from(evidenceItems)
    .where(eq(evidenceItems.orgId, ctx.org.id))
    .limit(50);

  // ---- 2. resolve/create the manual + next version number (needed before rendering O8/S7) ----
  let manual = await db.query.manuals.findFirst({ where: eq(manuals.agentId, agent.id) });
  if (!manual) {
    const manualId = newId();
    try {
      await db.insert(manuals).values({ id: manualId, orgId: ctx.org.id, agentId: agent.id, currentVersionId: null });
      manual = { id: manualId, orgId: ctx.org.id, agentId: agent.id, currentVersionId: null, createdAt: new Date() };
    } catch (err) {
      // Unique constraint on manuals.agent_id — a concurrent generate call for
      // the same agent won the race. Re-read rather than fail the request.
      manual = await db.query.manuals.findFirst({ where: eq(manuals.agentId, agent.id) });
      if (!manual) throw err;
    }
  }
  const existingVersions = await db
    .select({ versionNo: manualVersions.versionNo })
    .from(manualVersions)
    .where(eq(manualVersions.manualId, manual.id));
  const versionNo = existingVersions.reduce((max, v) => Math.max(max, v.versionNo), 0) + 1;

  // ---- 3. build the request ----
  const userPayload = {
    firm: { name: ctx.org.name, plan: ctx.org.plan },
    agent: {
      name: agent.name,
      purpose: agent.purpose,
      vendor: agent.vendor,
      modelFamily: agent.modelFamily,
      businessFunction: agent.businessFunction,
      deploymentSurface: agent.deploymentSurface,
      goLiveOn: agent.goLiveOn,
      dataClasses: agent.dataClasses,
      systemsTouched: agent.systemsTouched,
      owner: owner ? { name: owner.name, email: owner.email } : null,
      backupOwner: backupOwner ? { name: backupOwner.name, email: backupOwner.email } : null,
    },
    archetype: archetype ? { key: archetype.key, title: archetype.cardTitle, purpose: archetype.purpose } : null,
    riskTier: breakdown.tier,
    intake: answers,
    evidenceOnFile,
  };

  // ---- 3b. FINAL gate before anything reaches the model. Independent of
  // the intake wizard's client-side, step-3-only check — this scans every
  // string in the assembled payload (every intake step, agent fields,
  // evidence titles) and refuses to call Anthropic at all if anything
  // SSN/TIN/routing/account/card-shaped is present anywhere in it. Pure
  // regex + checksum, no model call. (Codex review finding, 2026-08-13:
  // the earlier per-step scan didn't cover this path.)
  const piiScan = scanValueForPii(userPayload);
  if (piiScan.blocked) {
    send({
      type: "error",
      message:
        "This agent's intake appears to contain a literal sensitive value (" +
        piiScan.findings.map((f) => `${f.label} in "${f.field}"`).join(", ") +
        ") and generation has been refused. Remove it from the intake before generating — Glovebox never sends " +
        "literal client SSNs, TINs, account, or card numbers to a model.",
    });
    return;
  }

  const client = getAnthropicClient();
  const anthropicStream = client.messages.stream({
    model: DRAFTING_MODEL,
    max_tokens: 32000,
    thinking: { type: "adaptive" },
    output_config: { effort: "high", format: { type: "json_schema", schema: MANUAL_DRAFT_JSON_SCHEMA } },
    system: buildSystemBlocks(breakdown.tier),
    messages: [
      {
        role: "user",
        content: `Generate the manual for this agent from the following canonical data (JSON):\n\n${JSON.stringify(userPayload, null, 2)}`,
      },
    ],
  });

  // ---- 4. stream section previews + progress to the client ----
  let accumulatedText = "";
  let scanState = newSectionScanState();
  let lastProgressAt = 0;

  for await (const event of anthropicStream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      accumulatedText += event.delta.text;
      const scanned = scanForCompleteSections(accumulatedText, scanState);
      scanState = scanned.state;
      for (const raw of scanned.objects) {
        try {
          const parsed = JSON.parse(raw) as { key?: unknown; audience?: unknown; body_md?: unknown; claims?: unknown };
          send({
            type: "section",
            key: parsed.key,
            audience: parsed.audience,
            body_md: parsed.body_md,
            claimCount: Array.isArray(parsed.claims) ? parsed.claims.length : 0,
          });
        } catch {
          // partial/garbled substring — this is a live preview only, safe to skip
        }
      }
    } else if (event.type === "message_delta") {
      const now = Date.now();
      if (now - lastProgressAt > 400) {
        lastProgressAt = now;
        send({ type: "progress", outputTokens: event.usage.output_tokens ?? 0, elapsedMs: now - startedAt });
      }
    }
  }

  const finalMessage = await anthropicStream.finalMessage();
  const latencyMs = Date.now() - startedAt;
  const usage = {
    inputTokens: finalMessage.usage.input_tokens ?? 0,
    outputTokens: finalMessage.usage.output_tokens ?? 0,
    cacheReadTokens: finalMessage.usage.cache_read_input_tokens ?? 0,
    cacheCreationTokens: finalMessage.usage.cache_creation_input_tokens ?? 0,
  };
  const costCents = computeCostCents(usage);

  // Check stop_reason BEFORE reading content — a refusal's content array can be empty.
  if (finalMessage.stop_reason === "refusal") {
    const category = finalMessage.stop_details?.category ?? null;
    await db.insert(generationRuns).values({
      id: newId(),
      orgId: ctx.org.id,
      agentId: agent.id,
      manualVersionId: null,
      modelId: DRAFTING_MODEL,
      effort: "high",
      promptVersion: PROMPT_VERSION,
      inputSnapshot: userPayload,
      outputRaw: null,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cacheReadTokens: usage.cacheReadTokens,
      cacheCreationTokens: usage.cacheCreationTokens,
      costCents,
      latencyMs,
      status: "refused",
      stopReason: finalMessage.stop_reason,
      refusalCategory: category,
      createdBy: ctx.user.id,
    });
    send({
      type: "refusal",
      message:
        "Claude declined to draft this manual" +
        (category ? ` (policy category: ${category})` : "") +
        ". This can happen on benign requests that mention sensitive-sounding topics — SSNs, TINs, payroll, security controls. Try regenerating, or edit the manual by hand from the intake answers.",
      category,
    });
    return;
  }

  const textBlock = finalMessage.content.find((b): b is Extract<typeof b, { type: "text" }> => b.type === "text");
  if (!textBlock) {
    await writeFailedRun(ctx, agent, userPayload, usage, costCents, latencyMs, finalMessage.stop_reason, "no_text_block");
    send({ type: "error", message: "The model returned no text output. Try regenerating." });
    return;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(textBlock.text);
  } catch (err) {
    await writeFailedRun(ctx, agent, userPayload, usage, costCents, latencyMs, finalMessage.stop_reason, "invalid_json");
    console.error("[generate] model output failed JSON.parse", err);
    send({ type: "error", message: "The model's output was not valid JSON. Try regenerating." });
    return;
  }

  const validation = ManualDraftSchema.safeParse(parsedJson);
  if (!validation.success) {
    await writeFailedRun(ctx, agent, userPayload, usage, costCents, latencyMs, finalMessage.stop_reason, "schema_mismatch");
    console.error("[generate] model output failed schema validation", validation.error.message);
    send({ type: "error", message: "The model's output didn't match the required manual structure. Try regenerating." });
    return;
  }
  const draft = validation.data;
  const draftByKey = new Map(draft.sections.map((s) => [s.key, s]));

  // ---- 5. reconcile against SECTION_SPEC + apply deterministic overrides ----
  const finalSections: ReconciledSection[] = [];
  const finalClaims: ReconciledClaim[] = [];

  for (const spec of SECTION_SPEC) {
    const isRequired = isSectionRequiredAtTier(spec, breakdown.tier);

    if (spec.rendered) {
      const bodyMd =
        spec.key === "O8"
          ? renderO8({ versionNo, modelId: DRAFTING_MODEL, generatedAt: new Date(), reviewCadenceDays: breakdown.reviewCadenceDays })
          : renderS7({ agentName: agent.name, versionNo });
      finalSections.push({ sectionKey: spec.key, audience: spec.audience, ordinal: spec.ordinal, title: spec.title, bodyMd, isRequired });
      continue;
    }

    const modelSection = draftByKey.get(spec.key);
    let bodyMd =
      modelSection?.body_md?.trim() ||
      `_The model did not draft this section (generation may have run out of budget). Edit it by hand, or regenerate._`;

    const modelClaimsByKey = new Map((modelSection?.claims ?? []).map((c) => [c.claim_key, c]));
    for (const claimSpec of spec.claims) {
      const requiresEvidence = claimSpec.requiresEvidenceTiers.includes(breakdown.tier);
      const modelClaim = modelClaimsByKey.get(claimSpec.key);
      const grounded = modelClaim?.grounded ?? false;
      let gapQuestion = grounded ? null : modelClaim?.gap_question?.trim() || null;
      if (!grounded && !gapQuestion) {
        gapQuestion = `Provide the missing detail so "${claimSpec.text}" can be grounded — the model left this ungrounded without a specific question.`;
      }
      finalClaims.push({ sectionKey: spec.key, claimKey: claimSpec.key, claimText: claimSpec.text, requiresEvidence, grounded, gapQuestion });
    }

    if (spec.key === "O1") {
      bodyMd += renderIdentityFactsBlock({
        name: agent.name,
        vendor: agent.vendor,
        modelFamily: agent.modelFamily,
        businessFunction: agent.businessFunction,
        deploymentSurface: agent.deploymentSurface,
        goLiveOn: agent.goLiveOn,
      });
      overrideClaim(finalClaims, "O1", "vendor_named", !!agent.vendor, "Name the vendor and model behind this agent (intake step 1).");
      overrideClaim(finalClaims, "O1", "golive_dated", !!agent.goLiveOn, "Record this agent's go-live date (intake step 1).");
    } else if (spec.key === "O3") {
      bodyMd = renderRiskTierSection(breakdown);
      overrideClaim(finalClaims, "O3", "tier_justified", true, "");
    } else if (spec.key === "O4") {
      bodyMd += renderAccountabilityFactsBlock({
        owner: owner ? { name: owner.name, email: owner.email } : null,
        backupOwner: backupOwner ? { name: backupOwner.name, email: backupOwner.email } : null,
        escalationChain: answers.people?.escalationChain ?? null,
        reviewCadenceDays: breakdown.reviewCadenceDays,
      });
      overrideClaim(finalClaims, "O4", "owner_named", !!owner, "Name this agent's owner and backup owner (intake step 4).");
      overrideClaim(
        finalClaims,
        "O4",
        "escalation_chain_named",
        !!answers.people?.escalationChain,
        "Describe the escalation chain for this agent (intake step 4)."
      );
    }

    finalSections.push({ sectionKey: spec.key, audience: spec.audience, ordinal: spec.ordinal, title: spec.title, bodyMd, isRequired });
  }

  const openGaps = finalClaims.filter((c) => !c.grounded).length;
  const blockingGaps = finalClaims.filter((c) => !c.grounded && c.requiresEvidence).length;

  // ---- 6. persist: manual_versions, version_sections, claims, generation_runs — one transaction ----
  const versionId = newId();
  const runId = newId();

  await db.transaction(async (tx) => {
    await tx.insert(manualVersions).values({
      id: versionId,
      manualId: manual!.id,
      orgId: ctx.org.id,
      versionNo,
      status: "draft",
      content: {
        sections: finalSections.map((s) => ({
          ...s,
          claims: finalClaims.filter((c) => c.sectionKey === s.sectionKey),
        })),
        generatedAt: new Date().toISOString(),
      },
      contentHash: null, // frozen at certification time (M5), not at draft generation
      generatedBy: "ai",
      modelId: DRAFTING_MODEL,
      generationRunId: runId,
      createdBy: ctx.user.id,
    });

    await tx.insert(versionSections).values(
      finalSections.map((s) => ({
        id: newId(),
        versionId,
        orgId: ctx.org.id,
        sectionKey: s.sectionKey,
        audience: s.audience,
        ordinal: s.ordinal,
        title: s.title,
        bodyMd: s.bodyMd,
        isRequired: s.isRequired,
        completeness: (finalClaims.filter((c) => c.sectionKey === s.sectionKey).some((c) => !c.grounded) ? "gap" : "complete") as
          | "gap"
          | "complete",
      }))
    );

    if (finalClaims.length > 0) {
      await tx.insert(claimsTable).values(
        finalClaims.map((c) => ({
          id: newId(),
          versionId,
          orgId: ctx.org.id,
          sectionKey: c.sectionKey,
          claimKey: c.claimKey,
          claimText: c.claimText,
          requiresEvidence: c.requiresEvidence,
          grounded: c.grounded,
          gapQuestion: c.gapQuestion,
        }))
      );
    }

    await tx.insert(generationRuns).values({
      id: runId,
      orgId: ctx.org.id,
      agentId: agent.id,
      manualVersionId: versionId,
      modelId: DRAFTING_MODEL,
      effort: "high",
      promptVersion: PROMPT_VERSION,
      inputSnapshot: userPayload,
      outputRaw: parsedJson as object,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cacheReadTokens: usage.cacheReadTokens,
      cacheCreationTokens: usage.cacheCreationTokens,
      costCents,
      latencyMs,
      status: "succeeded",
      stopReason: finalMessage.stop_reason,
      createdBy: ctx.user.id,
    });

    // agents.status flips to "certified" only at certification (M5); nothing to do here.
  });

  send({
    type: "done",
    manualId: manual.id,
    manualVersionId: versionId,
    versionNo,
    openGaps,
    blockingGaps,
    costCents,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    cacheReadTokens: usage.cacheReadTokens,
    cacheCreationTokens: usage.cacheCreationTokens,
    latencyMs,
  });
}

async function writeFailedRun(
  ctx: OrgContext,
  agent: typeof agents.$inferSelect,
  inputSnapshot: unknown,
  usage: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheCreationTokens: number },
  costCents: number,
  latencyMs: number,
  stopReason: string | null,
  errorTag: string
) {
  try {
    await db.insert(generationRuns).values({
      id: newId(),
      orgId: ctx.org.id,
      agentId: agent.id,
      manualVersionId: null,
      modelId: DRAFTING_MODEL,
      effort: "high",
      promptVersion: PROMPT_VERSION,
      inputSnapshot: inputSnapshot as object,
      outputRaw: null,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cacheReadTokens: usage.cacheReadTokens,
      cacheCreationTokens: usage.cacheCreationTokens,
      costCents,
      latencyMs,
      status: "failed",
      stopReason,
      error: errorTag,
      createdBy: ctx.user.id,
    });
  } catch (err) {
    console.error("[generate] failed to write failed generation_runs row", err);
  }
}
