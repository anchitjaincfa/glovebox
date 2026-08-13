/**
 * Harbor & Vance CPAs demo fixture — M8.
 *
 * Idempotent: deletes everything for org slug "harbor-vance" (and this
 * script's own global KB articles) then inserts fresh, all inside one
 * transaction. Run with:
 *
 *   npx dotenv -e .env.local -- npx tsx scripts/seed.ts
 */

import { eq, and, isNull, like } from "drizzle-orm";
import type { PgTransaction } from "drizzle-orm/pg-core";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { newId } from "@/lib/ids";
import { canonicalHash, sha256Hex, sha256OfBuffer, bindingHash } from "@/lib/crypto/hash";
import { hmacSignHex, currentSigningKeyId } from "@/lib/crypto/sign";
import { scoreRisk } from "@/lib/risk-tier";

import { NOW, ORG_SLUG, FIRM_EMAIL_DOMAIN, KB_SLUG_PREFIX, daysFromNow, monthsBeforeNow, mulberry32, pick, intBetween } from "@/db/seed/constants";
import { ALL_PEOPLE, CORE_PEOPLE, ROSTER, ORG, DANA_VANCE, MARCUS_REYES, PRIYA_SHAH, ELAINE_CHO, TOM_OKAFOR, rosterSlice, type SeedPerson } from "@/db/seed/people";
import { AGENT_PROFILES, type AgentProfile, type AgentSlug } from "@/db/seed/agents-profiles";
import {
  assembleManual,
  deriveEarlierContent,
  LEDGER_TRIAGE_CONTENT,
  RECONCILER_1099_CONTENT,
  EMAIL_DRAFTER_V4_CONTENT,
  EMAIL_DRAFTER_V3_CONTENT,
  ENGAGEMENT_LETTER_CONTENT,
  DEPRECIATION_CHECKER_CONTENT,
  PAYROLL_WATCHER_CONTENT,
  type AssembledManual,
  type ManualContent,
} from "@/db/seed/content";
import { EVIDENCE_ITEMS, BINDING_PLAN, type EvidenceItemDef } from "@/db/seed/evidence";
import { KB_ARTICLES } from "@/db/seed/kb-articles";
import { LedgerChain } from "@/db/seed/ledger";

const rng = mulberry32(0x6a2b0b13);
const SIGNING_KEY_ID = currentSigningKeyId();

// ============================================================================
// Version plan — per agent, the manual_versions history to create.
// ============================================================================

interface VersionPlan {
  versionNo: number;
  status: "draft" | "certified" | "superseded";
  content: ManualContent;
  certifiedAt: Date | null;
  certifierId: string | null;
  reviewDueAt: Date | null;
  supersededAt: Date | null;
  createdAt: Date;
  isCurrent: boolean;
}

function certStatement(agentName: string, certifierName: string): string {
  return (
    `I, ${certifierName}, certify that the operating manual for "${agentName}" accurately reflects how this agent ` +
    `is configured, governed, and used at Harbor & Vance CPAs as of this version, that every required claim is ` +
    `either grounded and evidence-bound or covered by an approved exception, and that I am authorized to certify ` +
    `on behalf of the firm.`
  );
}

function versionPlansFor(agent: AgentProfile): VersionPlan[] {
  const cadence = scoreRisk(agent.riskFactors).reviewCadenceDays;
  const cadenceMs = cadence * 24 * 60 * 60 * 1000;

  switch (agent.slug) {
    case "ledger-triage-bot": {
      const v1At = monthsBeforeNow(13, 10);
      const v2At = monthsBeforeNow(7, 5);
      const v3At = monthsBeforeNow(1, 12);
      const c1 = deriveEarlierContent(LEDGER_TRIAGE_CONTENT, 0.45);
      const c2 = deriveEarlierContent(LEDGER_TRIAGE_CONTENT, 0.7);
      return [
        { versionNo: 1, status: "superseded", content: c1, certifiedAt: v1At, certifierId: PRIYA_SHAH.id, reviewDueAt: new Date(v1At.getTime() + cadenceMs), supersededAt: v2At, createdAt: v1At, isCurrent: false },
        { versionNo: 2, status: "superseded", content: c2, certifiedAt: v2At, certifierId: PRIYA_SHAH.id, reviewDueAt: new Date(v2At.getTime() + cadenceMs), supersededAt: v3At, createdAt: v2At, isCurrent: false },
        { versionNo: 3, status: "certified", content: LEDGER_TRIAGE_CONTENT, certifiedAt: v3At, certifierId: DANA_VANCE.id, reviewDueAt: new Date(v3At.getTime() + cadenceMs), supersededAt: null, createdAt: v3At, isCurrent: true },
      ];
    }
    case "1099-reconciler": {
      const v1At = monthsBeforeNow(10, 20);
      const v2At = monthsBeforeNow(2, 0);
      const c1 = deriveEarlierContent(RECONCILER_1099_CONTENT, 0.5);
      return [
        { versionNo: 1, status: "superseded", content: c1, certifiedAt: v1At, certifierId: DANA_VANCE.id, reviewDueAt: new Date(v1At.getTime() + cadenceMs), supersededAt: v2At, createdAt: v1At, isCurrent: false },
        { versionNo: 2, status: "certified", content: RECONCILER_1099_CONTENT, certifiedAt: v2At, certifierId: DANA_VANCE.id, reviewDueAt: new Date(v2At.getTime() + cadenceMs), supersededAt: null, createdAt: v2At, isCurrent: true },
      ];
    }
    case "client-email-drafter": {
      const v1At = monthsBeforeNow(14, 5);
      const v2At = monthsBeforeNow(10, 8);
      const v3At = monthsBeforeNow(5, 15);
      const v4At = daysFromNow(-20);
      const c1 = deriveEarlierContent(EMAIL_DRAFTER_V3_CONTENT, 0.4);
      const c2 = deriveEarlierContent(EMAIL_DRAFTER_V3_CONTENT, 0.65);
      return [
        { versionNo: 1, status: "superseded", content: c1, certifiedAt: v1At, certifierId: DANA_VANCE.id, reviewDueAt: new Date(v1At.getTime() + cadenceMs), supersededAt: v2At, createdAt: v1At, isCurrent: false },
        { versionNo: 2, status: "superseded", content: c2, certifiedAt: v2At, certifierId: DANA_VANCE.id, reviewDueAt: new Date(v2At.getTime() + cadenceMs), supersededAt: v3At, createdAt: v2At, isCurrent: false },
        { versionNo: 3, status: "superseded", content: EMAIL_DRAFTER_V3_CONTENT, certifiedAt: v3At, certifierId: DANA_VANCE.id, reviewDueAt: new Date(v3At.getTime() + cadenceMs), supersededAt: v4At, createdAt: v3At, isCurrent: false },
        { versionNo: 4, status: "certified", content: EMAIL_DRAFTER_V4_CONTENT, certifiedAt: v4At, certifierId: DANA_VANCE.id, reviewDueAt: new Date(v4At.getTime() + cadenceMs), supersededAt: null, createdAt: v4At, isCurrent: true },
      ];
    }
    case "engagement-letter-assembler": {
      const v1At = monthsBeforeNow(6, 8);
      return [
        { versionNo: 1, status: "certified", content: ENGAGEMENT_LETTER_CONTENT, certifiedAt: v1At, certifierId: DANA_VANCE.id, reviewDueAt: new Date(v1At.getTime() + cadenceMs), supersededAt: null, createdAt: v1At, isCurrent: true },
      ];
    }
    case "depreciation-schedule-checker": {
      const createdAt = daysFromNow(-10);
      return [
        { versionNo: 1, status: "draft", content: DEPRECIATION_CHECKER_CONTENT, certifiedAt: null, certifierId: null, reviewDueAt: null, supersededAt: null, createdAt, isCurrent: true },
      ];
    }
    case "payroll-anomaly-watcher": {
      const v1At = monthsBeforeNow(9, 10);
      const v2At = daysFromNow(-102); // reviewDueAt lands 12 days in the past (90-day Tier 1 cadence)
      const c1 = deriveEarlierContent(PAYROLL_WATCHER_CONTENT, 0.5);
      return [
        { versionNo: 1, status: "superseded", content: c1, certifiedAt: v1At, certifierId: MARCUS_REYES.id, reviewDueAt: new Date(v1At.getTime() + cadenceMs), supersededAt: v2At, createdAt: v1At, isCurrent: false },
        { versionNo: 2, status: "certified", content: PAYROLL_WATCHER_CONTENT, certifiedAt: v2At, certifierId: DANA_VANCE.id, reviewDueAt: daysFromNow(-12), supersededAt: null, createdAt: v2At, isCurrent: true },
      ];
    }
  }
}

// ============================================================================
// O8 / S7 rendering — never hand-authored, computed from certification /
// acknowledgement facts. Excluded from the content hash (see below).
// ============================================================================

function renderOwnerCertificationSection(opts: {
  status: "draft" | "certified" | "superseded";
  agentName: string;
  versionNo: number;
  contentHash: string;
  certifierName: string | null;
  certifierTitle: string | null;
  certifiedAt: Date | null;
  reviewDueAt: Date | null;
  statement: string | null;
  openExceptionCount: number;
  supersededAt: Date | null;
}): string {
  if (opts.status === "draft") {
    return (
      `This manual has not yet been certified. Certification requires every required, evidence-bound claim to be ` +
      `grounded and bound, or covered by an approved, unexpired exception, followed by step-up re-authentication ` +
      `and a signed certification statement from an Owner or Admin. See the Gaps tab for what's still open on ` +
      `version ${opts.versionNo}.`
    );
  }
  const lines = [
    `**Certified by:** ${opts.certifierName} (${opts.certifierTitle})`,
    `**Certified at:** ${opts.certifiedAt!.toISOString()}`,
    `**Content hash:** \`${opts.contentHash}\``,
    `**Next review due:** ${opts.reviewDueAt!.toISOString()}`,
    `**Open exceptions at certification:** ${opts.openExceptionCount}`,
    "",
    `**Certification statement:**`,
    `> ${opts.statement}`,
  ];
  if (opts.status === "superseded") {
    lines.push("", `This version was superseded on ${opts.supersededAt!.toISOString()} and is retained as an immutable historical record.`);
  }
  return lines.join("\n");
}

function renderStaffAckSection(opts: {
  status: "draft" | "certified" | "superseded";
  versionNo: number;
  contentHash: string;
  ackStatement: string;
  ackCoverageLine: string;
  supersededAt: Date | null;
}): string {
  if (opts.status === "draft") {
    return "There is nothing to acknowledge yet. Acknowledgement requests go out to staff once this version is certified.";
  }
  const lines = [
    `**What you're acknowledging (version ${opts.versionNo}, content hash \`${opts.contentHash.slice(0, 16)}…\`):**`,
    `> ${opts.ackStatement}`,
    "",
    opts.ackCoverageLine,
  ];
  if (opts.status === "superseded") {
    lines.push("", `This version was superseded on ${opts.supersededAt!.toISOString()}. See the current version for live acknowledgement status.`);
  }
  return lines.join("\n");
}

const STAFF_ACK_STATEMENT =
  "I have read this agent's staff manual, understand when to use it and when not to, and agree to follow the " +
  "checklist and escalation steps before accepting or sending anything it produces.";

// ============================================================================
// Build everything in memory first, then insert once inside a transaction.
// ============================================================================

interface BuiltVersion {
  agent: AgentProfile;
  plan: VersionPlan;
  id: string;
  manualId: string;
  contentHash: string;
  assembled: AssembledManual;
}

async function main() {
  console.log(`Seeding ${ORG.name} (${ORG.slug})…`);

  // ---- delete existing rows (idempotent) ----
  await db.transaction(async (tx) => {
    const existingOrg = await tx.select({ id: schema.orgs.id }).from(schema.orgs).where(eq(schema.orgs.slug, ORG_SLUG));
    if (existingOrg[0]) {
      const orgId = existingOrg[0].id;
      const orgScopedTables = [
        schema.claims,
        schema.versionSections,
        schema.evidenceBindings,
        schema.exceptions,
        schema.acknowledgements,
        schema.attestations,
        schema.snapshots,
        schema.manualVersions,
        schema.manuals,
        schema.agents,
        schema.evidenceItems,
        schema.auditEvents,
        schema.memberships,
        schema.invites,
        schema.stepUpChallenges,
        schema.intakeResponses,
        schema.generationRuns,
        schema.reviewAssignments,
        schema.comments,
        schema.verificationBundles,
        schema.apiKeys,
        schema.siemWebhooks,
        schema.emailLog,
      ];
      for (const table of orgScopedTables) {
        await tx.delete(table).where(eq((table as { orgId: unknown }).orgId as never, orgId));
      }
      await tx.delete(schema.orgLedgerHeads).where(eq(schema.orgLedgerHeads.orgId, orgId));
      await tx.delete(schema.orgs).where(eq(schema.orgs.id, orgId));
    }
    await tx.delete(schema.users).where(like(schema.users.email, `%@${FIRM_EMAIL_DOMAIN}`));
    await tx.delete(schema.kbArticles).where(and(isNull(schema.kbArticles.orgId), like(schema.kbArticles.slug, `${KB_SLUG_PREFIX}%`)));
  });

  console.log("Cleared prior fixture rows.");

  // ---- build version content / hashes up front (pure, no DB) ----
  const builtVersions: BuiltVersion[] = [];
  const manualIdByAgent = new Map<AgentSlug, string>();
  const versionIdByAgentVersion = new Map<string, string>(); // `${slug}:${versionNo}` -> id
  const currentVersionByAgent = new Map<AgentSlug, BuiltVersion>();

  for (const agent of AGENT_PROFILES) {
    const tier = scoreRisk(agent.riskFactors).tier;
    const manualId = newId();
    manualIdByAgent.set(agent.slug, manualId);
    const plans = versionPlansFor(agent);

    for (const plan of plans) {
      const assembled = assembleManual(plan.content, tier);
      const hashInput = {
        agentId: agent.id,
        versionNo: plan.versionNo,
        sections: assembled.sections.filter((s) => s.sectionKey !== "O8" && s.sectionKey !== "S7"),
        claims: assembled.claims,
      };
      const contentHash = canonicalHash(hashInput);

      const versionId = newId();
      versionIdByAgentVersion.set(`${agent.slug}:${plan.versionNo}`, versionId);

      const built: BuiltVersion = { agent, plan, id: versionId, manualId, contentHash, assembled };
      builtVersions.push(built);
      if (plan.isCurrent) currentVersionByAgent.set(agent.slug, built);
    }
  }

  // ============================================================================
  // Exceptions (need version ids before rendering O8, since open-exception
  // count at certification is part of the rendered record).
  // ============================================================================

  const ledgerV3Id = versionIdByAgentVersion.get("ledger-triage-bot:3")!;
  const payrollV2Id = versionIdByAgentVersion.get("payroll-anomaly-watcher:2")!;
  const emailV3Id = versionIdByAgentVersion.get("client-email-drafter:3")!;

  const ledgerAgentId = AGENT_PROFILES.find((a) => a.slug === "ledger-triage-bot")!.id;
  const payrollAgentId = AGENT_PROFILES.find((a) => a.slug === "payroll-anomaly-watcher")!.id;
  const emailAgentId = AGENT_PROFILES.find((a) => a.slug === "client-email-drafter")!.id;

  interface ExceptionRow {
    id: string;
    agentId: string;
    versionId: string;
    title: string;
    description: string;
    controlRef: string;
    riskRating: "low" | "medium" | "high";
    compensatingControl: string | null;
    requestedBy: string;
    approvedBy: string | null;
    approvedAt: Date | null;
    expiresAt: Date;
    status: "open" | "approved" | "expired" | "closed";
    closureNote: string | null;
    closedAt: Date | null;
    createdAt: Date;
  }

  const exceptions: ExceptionRow[] = [
    {
      id: newId(),
      agentId: ledgerAgentId,
      versionId: ledgerV3Id,
      title: "Extend Cadence Ledger AI credential rotation to 120 days pending vendor SSO migration",
      description:
        "Cadence Ledger AI is migrating their admin console to support SSO, which will remove the need for a " +
        "standalone API key entirely. Marcus Reyes has requested a temporary extension of the rotation cadence " +
        "from 90 to 120 days to avoid rotating a credential that will be retired within the migration window.",
      controlRef: "T4.rotation_cadence_stated",
      riskRating: "medium",
      compensatingControl: "1Password vault access remains restricted to Marcus Reyes only; no other change to access scope.",
      requestedBy: MARCUS_REYES.id,
      approvedBy: null,
      approvedAt: null,
      expiresAt: daysFromNow(45),
      status: "open",
      closureNote: null,
      closedAt: null,
      createdAt: daysFromNow(-25),
    },
    {
      id: newId(),
      agentId: payrollAgentId,
      versionId: payrollV2Id,
      title: "Delay Q3 PayGuard re-test pending Gusto API version migration",
      description:
        "PayGuard Analytics' quarterly re-test could not be completed on schedule because Gusto's payroll API " +
        "underwent a version migration that changed the run-export format PayGuard depends on. Dana Vance approved " +
        "an interim exception to the 90-day re-test cadence while PayGuard updates its integration.",
      controlRef: "T7.retest_cadence_stated",
      riskRating: "medium",
      compensatingControl: "Payroll specialists continue the manual spot-check procedure (O7) on every flagged run in the interim.",
      requestedBy: MARCUS_REYES.id,
      approvedBy: DANA_VANCE.id,
      approvedAt: monthsBeforeNow(2, 20),
      expiresAt: daysFromNow(6),
      status: "approved",
      closureNote: null,
      closedAt: null,
      createdAt: monthsBeforeNow(3, 0),
    },
    {
      id: newId(),
      agentId: emailAgentId,
      versionId: emailV3Id,
      title: "Temporary allowance to draft for recently-acquired client list pending Karbon flag migration",
      description:
        "A block of newly onboarded clients from an acquired book of business had not yet been tagged in Karbon " +
        "with their correct collections-hold/do-not-contact status during data migration. Dana Vance approved a " +
        "temporary exception allowing drafts for this specific client list while the migration completed, with " +
        "manual verification against the acquiring firm's records in the interim.",
      controlRef: "S2.prohibited_inputs_listed",
      riskRating: "high",
      compensatingControl: "Manual cross-check against the acquired firm's collections list before every draft to an affected client.",
      requestedBy: DANA_VANCE.id,
      approvedBy: DANA_VANCE.id,
      approvedAt: monthsBeforeNow(5, 25),
      expiresAt: daysFromNow(-25),
      status: "expired",
      closureNote: "Karbon flag migration completed; permanent do-not-contact check shipped in v4 (see S2/S5 diff).",
      closedAt: null,
      createdAt: monthsBeforeNow(6, 0),
    },
  ];

  const openExceptionCountAtVersion = (versionId: string, asOf: Date): number =>
    exceptions.filter((e) => e.versionId === versionId && e.status === "open" && e.createdAt <= asOf).length;

  // ============================================================================
  // Evidence items + bindings
  // ============================================================================

  interface BuiltEvidenceItem extends EvidenceItemDef {
    id: string;
    sha256: string;
    sizeBytes: number;
    capturedAt: Date;
  }

  const evidenceByKey = new Map<string, BuiltEvidenceItem>();
  for (const def of EVIDENCE_ITEMS) {
    const buf = Buffer.from(def.body, "utf8");
    evidenceByKey.set(def.key, {
      ...def,
      id: newId(),
      sha256: sha256OfBuffer(buf),
      sizeBytes: buf.length,
      capturedAt: daysFromNow(-intBetween(rng, 20, 300)),
    });
  }

  interface EvidenceBindingRow {
    id: string;
    versionId: string;
    sectionKey: string;
    claimKey: string;
    evidenceItemId: string;
    evidenceSha256AtBind: string;
    bindingNote: string | null;
    bindingHash: string;
    boundBy: string;
    boundAt: Date;
  }

  const evidenceBindingRows: EvidenceBindingRow[] = [];
  for (const b of BINDING_PLAN) {
    const item = evidenceByKey.get(b.evidenceKey);
    if (!item) throw new Error(`Unknown evidence key in binding plan: ${b.evidenceKey}`);
    const current = currentVersionByAgent.get(b.agentSlug);
    if (!current) throw new Error(`No current version for agent ${b.agentSlug}`);
    const hash = bindingHash(item.sha256, current.id, b.sectionKey, b.claimKey);
    evidenceBindingRows.push({
      id: newId(),
      versionId: current.id,
      sectionKey: b.sectionKey,
      claimKey: b.claimKey,
      evidenceItemId: item.id,
      evidenceSha256AtBind: item.sha256,
      bindingNote: b.note ?? null,
      bindingHash: hash,
      boundBy: MARCUS_REYES.id,
      boundAt: new Date(
        Math.min(
          Math.max(item.capturedAt.getTime(), current.plan.certifiedAt?.getTime() ?? current.plan.createdAt.getTime()) + 1000 * 60 * 60 * 6,
          NOW.getTime() - 1000
        )
      ),
    });
  }

  // Ledger events are per evidence-item-bound-to-a-version (not per claim binding row) — an
  // evidence item that backs three claims in one version is one real-world "I bound this
  // evidence" action, so it's one chained event with all covered claim keys in the payload.
  const evidenceBoundGroups = new Map<string, { versionId: string; evidenceItemId: string; boundBy: string; boundAt: Date; claimKeys: string[] }>();
  for (const b of evidenceBindingRows) {
    const groupKey = `${b.versionId}:${b.evidenceItemId}`;
    const existing = evidenceBoundGroups.get(groupKey);
    if (existing) {
      existing.claimKeys.push(b.claimKey);
      if (b.boundAt < existing.boundAt) existing.boundAt = b.boundAt;
    } else {
      evidenceBoundGroups.set(groupKey, { versionId: b.versionId, evidenceItemId: b.evidenceItemId, boundBy: b.boundBy, boundAt: b.boundAt, claimKeys: [b.claimKey] });
    }
  }

  // ============================================================================
  // Acknowledgements
  // ============================================================================

  interface AckRow {
    id: string;
    versionId: string;
    userId: string;
    audience: "owner" | "staff" | "it";
    statementText: string;
    acknowledgedAt: Date;
    ackHash: string;
    ackSignature: string;
  }

  const OWNER_ACK_STATEMENT =
    "I have reviewed and certified this agent's owner manual as an accurate record of its authority envelope, risk tier, and accountability chain.";
  const IT_ACK_STATEMENT =
    "I have reviewed this agent's technical manual and confirm the architecture, access, logging, and incident-response record as documented.";

  function buildAck(versionId: string, person: SeedPerson, audience: "owner" | "staff" | "it", statement: string, acknowledgedAt: Date): AckRow {
    const payload = { versionId, userId: person.id, audience, statementText: statement, acknowledgedAt: acknowledgedAt.toISOString() };
    const ackHash = canonicalHash(payload);
    return {
      id: newId(),
      versionId,
      userId: person.id,
      audience,
      statementText: statement,
      acknowledgedAt,
      ackHash,
      ackSignature: hmacSignHex(ackHash, SIGNING_KEY_ID),
    };
  }

  const ackRows: AckRow[] = [];

  function ackWindow(certifiedAt: Date, maxDays: number, i: number, n: number): Date {
    const spread = Math.min(maxDays, 25);
    const dayOffset = 1 + Math.floor((i / Math.max(n - 1, 1)) * spread) + intBetween(rng, 0, 2);
    const d = new Date(certifiedAt.getTime() + dayOffset * 24 * 60 * 60 * 1000);
    return d.getTime() > NOW.getTime() ? daysFromNow(-intBetween(rng, 1, 5)) : d;
  }

  {
    // Ledger Triage Bot — 22/24 staff acks, plus owner + IT.
    const v = currentVersionByAgent.get("ledger-triage-bot")!;
    const roster = rosterSlice(24, 3);
    roster.slice(0, 22).forEach((p, i) => ackRows.push(buildAck(v.id, p, "staff", STAFF_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 45, i, 24))));
    ackRows.push(buildAck(v.id, DANA_VANCE, "owner", OWNER_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 10, 0, 1)));
    ackRows.push(buildAck(v.id, MARCUS_REYES, "it", IT_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 10, 0, 1)));
  }
  {
    // 1099 Reconciler — fully acknowledged (14/14 staff), plus owner + IT.
    const v = currentVersionByAgent.get("1099-reconciler")!;
    const roster = rosterSlice(14, 0);
    roster.forEach((p, i) => ackRows.push(buildAck(v.id, p, "staff", STAFF_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 20, i, 14))));
    ackRows.push(buildAck(v.id, DANA_VANCE, "owner", OWNER_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 5, 0, 1)));
    ackRows.push(buildAck(v.id, MARCUS_REYES, "it", IT_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 10, 0, 1)));
  }
  {
    // Client Email Drafter v4 — 15/18 staff (re-requested after the do-not-contact fix), owner + IT.
    const v = currentVersionByAgent.get("client-email-drafter")!;
    const roster = rosterSlice(18, 8);
    roster.slice(0, 15).forEach((p, i) => ackRows.push(buildAck(v.id, p, "staff", STAFF_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 20, i, 18))));
    ackRows.push(buildAck(v.id, DANA_VANCE, "owner", OWNER_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 3, 0, 1)));
    ackRows.push(buildAck(v.id, MARCUS_REYES, "it", IT_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 7, 0, 1)));
  }
  {
    // Engagement Letter Assembler — small partner-only roster, fully acknowledged.
    const v = currentVersionByAgent.get("engagement-letter-assembler")!;
    const roster = rosterSlice(6, 20);
    roster.forEach((p, i) => ackRows.push(buildAck(v.id, p, "staff", STAFF_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 15, i, 6))));
    ackRows.push(buildAck(v.id, DANA_VANCE, "owner", OWNER_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 5, 0, 1)));
  }
  {
    // Payroll Anomaly Watcher — 8/9 staff, matching the overdue-review texture.
    const v = currentVersionByAgent.get("payroll-anomaly-watcher")!;
    const roster = rosterSlice(9, 15);
    roster.slice(0, 8).forEach((p, i) => ackRows.push(buildAck(v.id, p, "staff", STAFF_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 30, i, 9))));
    ackRows.push(buildAck(v.id, MARCUS_REYES, "owner", OWNER_ACK_STATEMENT, ackWindow(v.plan.certifiedAt!, 5, 0, 1)));
  }

  const ackCountByVersion = new Map<string, number>();
  for (const a of ackRows) ackCountByVersion.set(a.versionId, (ackCountByVersion.get(a.versionId) ?? 0) + 1);

  // ============================================================================
  // Now render O8/S7 for every version and finalize version_sections rows.
  // ============================================================================

  interface FinalVersionRow {
    id: string;
    manualId: string;
    versionNo: number;
    status: "draft" | "certified" | "superseded";
    content: unknown;
    contentHash: string | null;
    prevVersionId: string | null;
    prevContentHash: string | null;
    generatedBy: "ai" | "human" | "hybrid";
    certifiedAt: Date | null;
    certifiedByUserId: string | null;
    certificationStatement: string | null;
    certifierNameSnapshot: string | null;
    certifierTitleSnapshot: string | null;
    certifierEmailSnapshot: string | null;
    certSignature: string | null;
    signingKeyId: string | null;
    effectiveFrom: Date | null;
    reviewDueAt: Date | null;
    supersededAt: Date | null;
    createdAt: Date;
  }
  interface FinalSectionRow {
    id: string;
    versionId: string;
    orgId: string;
    sectionKey: string;
    audience: "owner" | "staff" | "it";
    ordinal: number;
    title: string;
    bodyMd: string;
    bodyHash: string;
    isRequired: boolean;
    completeness: "complete" | "gap" | "na";
    lastEditedBy: string;
    lastEditedAt: Date;
  }
  interface FinalClaimRow {
    id: string;
    versionId: string;
    orgId: string;
    sectionKey: string;
    claimKey: string;
    claimText: string;
    requiresEvidence: boolean;
    grounded: boolean;
    gapQuestion: string | null;
    satisfied: boolean;
    satisfiedAt: Date | null;
  }
  const finalVersions: FinalVersionRow[] = [];
  const finalSections: FinalSectionRow[] = [];
  const finalClaims: FinalClaimRow[] = [];

  const peopleById = new Map(ALL_PEOPLE.map((p) => [p.id, p]));

  for (const built of builtVersions) {
    const { agent, plan, id: versionId, contentHash, assembled } = built;
    const certifier = plan.certifierId ? peopleById.get(plan.certifierId)! : null;
    const ackCoverageLine =
      plan.status === "certified" && plan.isCurrent
        ? `${ackCountByVersion.get(versionId) ?? 0} acknowledgement(s) recorded for this version.`
        : plan.status !== "draft"
          ? `This is a historical version; acknowledgement counts are tracked on the current version.`
          : "";

    const sections = assembled.sections.map((s) => ({ ...s }));
    const o8 = sections.find((s) => s.sectionKey === "O8")!;
    const s7 = sections.find((s) => s.sectionKey === "S7")!;

    o8.bodyMd = renderOwnerCertificationSection({
      status: plan.status,
      agentName: agent.name,
      versionNo: plan.versionNo,
      contentHash,
      certifierName: certifier?.name ?? null,
      certifierTitle: certifier?.title ?? null,
      certifiedAt: plan.certifiedAt,
      reviewDueAt: plan.reviewDueAt,
      statement: certifier ? certStatement(agent.name, certifier.name) : null,
      openExceptionCount: plan.certifiedAt ? openExceptionCountAtVersion(versionId, plan.certifiedAt) : 0,
      supersededAt: plan.supersededAt,
    });
    o8.bodyHash = sha256Hex(o8.bodyMd);
    o8.completeness = plan.status === "draft" ? "na" : "complete";

    s7.bodyMd = renderStaffAckSection({
      status: plan.status,
      versionNo: plan.versionNo,
      contentHash,
      ackStatement: STAFF_ACK_STATEMENT,
      ackCoverageLine,
      supersededAt: plan.supersededAt,
    });
    s7.bodyHash = sha256Hex(s7.bodyMd);
    s7.completeness = plan.status === "draft" ? "na" : "complete";

    for (const s of sections) {
      finalSections.push({
        id: newId(),
        versionId,
        orgId: ORG.id,
        sectionKey: s.sectionKey,
        audience: s.audience,
        ordinal: s.ordinal,
        title: s.title,
        bodyMd: s.bodyMd,
        bodyHash: s.bodyHash,
        isRequired: s.isRequired,
        completeness: s.completeness,
        lastEditedBy: plan.certifierId ?? agent.owner.id,
        lastEditedAt: plan.certifiedAt ?? plan.createdAt,
      });
    }
    for (const c of assembled.claims) {
      finalClaims.push({
        id: newId(),
        versionId,
        orgId: ORG.id,
        sectionKey: c.sectionKey,
        claimKey: c.claimKey,
        claimText: c.claimText,
        requiresEvidence: c.requiresEvidence,
        grounded: c.grounded,
        gapQuestion: c.gapQuestion,
        satisfied: c.satisfied,
        satisfiedAt: c.satisfied ? (plan.certifiedAt ?? plan.createdAt) : null,
      });
    }

    const prevVersionId = plan.versionNo > 1 ? versionIdByAgentVersion.get(`${agent.slug}:${plan.versionNo - 1}`) ?? null : null;
    const prevBuilt = prevVersionId ? builtVersions.find((b) => b.id === prevVersionId) : undefined;

    finalVersions.push({
      id: versionId,
      manualId: built.manualId,
      versionNo: plan.versionNo,
      status: plan.status,
      content: {
        agentId: agent.id,
        versionNo: plan.versionNo,
        sections: sections.filter((s) => s.sectionKey !== "O8" && s.sectionKey !== "S7"),
        claims: assembled.claims,
      },
      contentHash,
      prevVersionId,
      prevContentHash: prevBuilt?.contentHash ?? null,
      generatedBy: "hybrid",
      certifiedAt: plan.certifiedAt,
      certifiedByUserId: plan.certifierId,
      certificationStatement: certifier ? certStatement(agent.name, certifier.name) : null,
      certifierNameSnapshot: certifier?.name ?? null,
      certifierTitleSnapshot: certifier?.title ?? null,
      certifierEmailSnapshot: certifier?.email ?? null,
      certSignature: plan.status !== "draft" ? hmacSignHex(contentHash, SIGNING_KEY_ID) : null,
      signingKeyId: plan.status !== "draft" ? SIGNING_KEY_ID : null,
      effectiveFrom: plan.certifiedAt,
      reviewDueAt: plan.reviewDueAt,
      supersededAt: plan.supersededAt,
      createdAt: plan.createdAt,
    });
  }

  // ============================================================================
  // Attestations — one per certified version.
  // ============================================================================

  interface AttestationRow {
    id: string;
    versionId: string;
    subject: "certification";
    subjectId: string;
    statement: string;
    attestorUserId: string;
    attestorNameSnapshot: string;
    attestorTitleSnapshot: string | null;
    attestorEmailSnapshot: string;
    method: "session_reauth";
    verifiedAt: Date;
    payloadHash: string;
    signature: string;
  }
  const attestationRows: AttestationRow[] = [];
  for (const v of finalVersions) {
    if (v.status === "draft" || !v.certifiedByUserId || !v.certifiedAt) continue;
    const certifier = peopleById.get(v.certifiedByUserId)!;
    const payload = {
      versionId: v.id,
      subject: "certification",
      subjectId: v.id,
      statement: v.certificationStatement,
      attestorUserId: certifier.id,
      contentHash: v.contentHash,
      verifiedAt: v.certifiedAt.toISOString(),
    };
    const payloadHash = canonicalHash(payload);
    attestationRows.push({
      id: newId(),
      versionId: v.id,
      subject: "certification",
      subjectId: v.id,
      statement: v.certificationStatement!,
      attestorUserId: certifier.id,
      attestorNameSnapshot: certifier.name,
      attestorTitleSnapshot: certifier.title,
      attestorEmailSnapshot: certifier.email,
      method: "session_reauth",
      verifiedAt: v.certifiedAt,
      payloadHash,
      signature: hmacSignHex(payloadHash, SIGNING_KEY_ID),
    });
  }

  // ============================================================================
  // Ledger — hash-chained snapshots, oldest first.
  // ============================================================================

  const chain = new LedgerChain(ORG.id);
  type PendingEvent = { at: Date; build: () => void };
  const pending: PendingEvent[] = [];

  for (const agent of AGENT_PROFILES) {
    const createdAt = versionPlansFor(agent)[0].createdAt;
    pending.push({
      at: createdAt,
      build: () =>
        chain.append({
          eventType: "agent.created",
          subjectType: "agent",
          subjectId: agent.id,
          payload: { agentId: agent.id, name: agent.name, riskTier: scoreRisk(agent.riskFactors).tier, createdBy: agent.owner.id },
          actorUserId: agent.owner.id,
          createdAt,
        }),
    });
  }

  for (const v of finalVersions) {
    pending.push({
      at: v.createdAt,
      build: () =>
        chain.append({
          eventType: "version.created",
          subjectType: "manual_version",
          subjectId: v.id,
          payload: { versionId: v.id, manualId: v.manualId, versionNo: v.versionNo },
          actorUserId: v.certifiedByUserId ?? undefined,
          createdAt: v.createdAt,
        }),
    });
    if (v.certifiedAt && v.certifiedByUserId) {
      pending.push({
        at: v.certifiedAt,
        build: () =>
          chain.append({
            eventType: "version.certified",
            subjectType: "manual_version",
            subjectId: v.id,
            payload: { versionId: v.id, versionNo: v.versionNo, contentHash: v.contentHash, certifiedBy: v.certifiedByUserId },
            actorUserId: v.certifiedByUserId,
            createdAt: v.certifiedAt!,
          }),
      });
    }
    if (v.supersededAt) {
      pending.push({
        at: v.supersededAt,
        build: () =>
          chain.append({
            eventType: "version.superseded",
            subjectType: "manual_version",
            subjectId: v.id,
            payload: { versionId: v.id, versionNo: v.versionNo, supersededAt: v.supersededAt!.toISOString() },
            createdAt: v.supersededAt!,
          }),
      });
    }
  }

  for (const g of evidenceBoundGroups.values()) {
    pending.push({
      at: g.boundAt,
      build: () =>
        chain.append({
          eventType: "evidence.bound",
          subjectType: "evidence_item",
          subjectId: g.evidenceItemId,
          payload: { versionId: g.versionId, evidenceItemId: g.evidenceItemId, claimKeys: g.claimKeys },
          actorUserId: g.boundBy,
          createdAt: g.boundAt,
        }),
    });
  }

  for (const e of exceptions) {
    pending.push({
      at: e.createdAt,
      build: () =>
        chain.append({
          eventType: "exception.opened",
          subjectType: "exception",
          subjectId: e.id,
          payload: { exceptionId: e.id, agentId: e.agentId, controlRef: e.controlRef, riskRating: e.riskRating },
          actorUserId: e.requestedBy,
          createdAt: e.createdAt,
        }),
    });
    if (e.approvedAt && e.approvedBy) {
      pending.push({
        at: e.approvedAt,
        build: () =>
          chain.append({
            eventType: "exception.approved",
            subjectType: "exception",
            subjectId: e.id,
            payload: { exceptionId: e.id, approvedBy: e.approvedBy, expiresAt: e.expiresAt.toISOString() },
            actorUserId: e.approvedBy!,
            createdAt: e.approvedAt!,
          }),
      });
    }
    if (e.status === "expired") {
      pending.push({
        at: e.expiresAt,
        build: () =>
          chain.append({
            eventType: "exception.expired",
            subjectType: "exception",
            subjectId: e.id,
            payload: { exceptionId: e.id, expiresAt: e.expiresAt.toISOString() },
            createdAt: e.expiresAt,
          }),
      });
    }
  }

  for (const a of ackRows) {
    pending.push({
      at: a.acknowledgedAt,
      build: () =>
        chain.append({
          eventType: "acknowledgement.recorded",
          subjectType: "acknowledgement",
          subjectId: a.id,
          payload: { versionId: a.versionId, userId: a.userId, audience: a.audience },
          actorUserId: a.userId,
          createdAt: a.acknowledgedAt,
        }),
    });
  }

  // A handful of member.role_changed and bundle.generated events for texture.
  const roleChangeEvents: Array<{ at: Date; userId: string; from: string; to: string }> = [
    { at: monthsBeforeNow(13, 20), userId: TOM_OKAFOR.id, from: "invited", to: "viewer" },
    { at: monthsBeforeNow(11, 2), userId: ELAINE_CHO.id, from: "invited", to: "reviewer" },
    { at: monthsBeforeNow(9, 14), userId: PRIYA_SHAH.id, from: "editor", to: "editor" },
    { at: monthsBeforeNow(4, 6), userId: MARCUS_REYES.id, from: "editor", to: "admin" },
  ];
  for (const rc of roleChangeEvents) {
    pending.push({
      at: rc.at,
      build: () =>
        chain.append({
          eventType: "member.role_changed",
          subjectType: "membership",
          subjectId: rc.userId,
          payload: { userId: rc.userId, from: rc.from, to: rc.to },
          actorUserId: DANA_VANCE.id,
          createdAt: rc.at,
        }),
    });
  }

  const bundleEvents: Array<{ at: Date; versionId: string }> = [
    { at: monthsBeforeNow(1, 10), versionId: currentVersionByAgent.get("ledger-triage-bot")!.id },
    { at: monthsBeforeNow(1, 25), versionId: currentVersionByAgent.get("1099-reconciler")!.id },
    { at: daysFromNow(-15), versionId: currentVersionByAgent.get("client-email-drafter")!.id },
  ];
  for (const be of bundleEvents) {
    pending.push({
      at: be.at,
      build: () =>
        chain.append({
          eventType: "bundle.generated",
          subjectType: "manual_version",
          subjectId: be.versionId,
          payload: { versionId: be.versionId },
          actorUserId: MARCUS_REYES.id,
          createdAt: be.at,
        }),
    });
  }

  pending.sort((a, b) => a.at.getTime() - b.at.getTime());
  for (const p of pending) p.build();

  console.log(`Ledger chain built: ${chain.rows.length} snapshots.`);

  // ============================================================================
  // Audit events — ~600, including at least 5 pre-seeded denials.
  // ============================================================================

  interface AuditEventRow {
    id: string;
    orgId: string;
    requestId: string;
    actorUserId: string | null;
    actorRole: string | null;
    action: string;
    resourceType: string | null;
    resourceId: string | null;
    decision: "allow" | "deny";
    denyReason: string | null;
    policyRule: string | null;
    route: string | null;
    method: string | null;
    statusCode: number | null;
    latencyMs: number | null;
    createdAt: Date;
  }

  const auditEvents: AuditEventRow[] = [];

  const DENY_SCENARIOS: Array<{ action: string; policyRule: string; route: string; slug: AgentSlug }> = [
    { action: "version.certify", policyRule: "certify.requires_role:owner|admin", route: "certify", slug: "ledger-triage-bot" },
    { action: "version.certify", policyRule: "certify.requires_role:owner|admin", route: "certify", slug: "1099-reconciler" },
    { action: "exception.approve", policyRule: "exception.approve.requires_role:owner|admin", route: "exceptions", slug: "payroll-anomaly-watcher" },
    { action: "evidence.bind", policyRule: "evidence.bind.requires_role:owner|admin|editor", route: "evidence", slug: "client-email-drafter" },
    { action: "version.certify", policyRule: "certify.requires_role:owner|admin", route: "certify", slug: "payroll-anomaly-watcher" },
  ];
  for (const d of DENY_SCENARIOS) {
    const v = currentVersionByAgent.get(d.slug)!;
    const at = daysFromNow(-intBetween(rng, 1, 20));
    auditEvents.push({
      id: newId(),
      orgId: ORG.id,
      requestId: newId(),
      actorUserId: TOM_OKAFOR.id,
      actorRole: "viewer",
      action: d.action,
      resourceType: "manual_version",
      resourceId: v.id,
      decision: "deny",
      denyReason: `Actor role 'viewer' does not satisfy policy ${d.policyRule}`,
      policyRule: d.policyRule,
      route: `/app/${ORG_SLUG}/agents/${d.slug}/${d.route}`,
      method: "POST",
      statusCode: 403,
      latencyMs: intBetween(rng, 20, 90),
      createdAt: at,
    });
  }

  const ACTION_POOL: Array<{ action: string; resourceType: string; method: string; route: string; statusCode: number }> = [
    { action: "session.login", resourceType: "user", method: "POST", route: "/api/auth/callback", statusCode: 200 },
    { action: "manual.view", resourceType: "manual_version", method: "GET", route: "/agents", statusCode: 200 },
    { action: "section.view", resourceType: "version_section", method: "GET", route: "/agents", statusCode: 200 },
    { action: "section.edit", resourceType: "version_section", method: "PATCH", route: "/agents", statusCode: 200 },
    { action: "claim.answer_gap", resourceType: "claim", method: "PATCH", route: "/gaps", statusCode: 200 },
    { action: "evidence.upload", resourceType: "evidence_item", method: "POST", route: "/evidence", statusCode: 201 },
    { action: "evidence.bind", resourceType: "evidence_binding", method: "POST", route: "/evidence", statusCode: 201 },
    { action: "acknowledgement.record", resourceType: "acknowledgement", method: "POST", route: "/acknowledge", statusCode: 201 },
    { action: "exception.request", resourceType: "exception", method: "POST", route: "/exceptions", statusCode: 201 },
    { action: "kb.view", resourceType: "kb_article", method: "GET", route: "/kb", statusCode: 200 },
    { action: "audit.search", resourceType: "audit_event", method: "GET", route: "/audit", statusCode: 200 },
    { action: "bundle.generate", resourceType: "verification_bundle", method: "POST", route: "/bundle", statusCode: 201 },
  ];
  const CERTIFY_ALLOW = { action: "version.certify", resourceType: "manual_version", method: "POST", route: "certify", statusCode: 200 };

  const actorPool: SeedPerson[] = [DANA_VANCE, MARCUS_REYES, PRIYA_SHAH, ELAINE_CHO, TOM_OKAFOR];
  const roleByPerson: Record<string, string> = {
    [DANA_VANCE.id]: "owner",
    [MARCUS_REYES.id]: "admin",
    [PRIYA_SHAH.id]: "editor",
    [ELAINE_CHO.id]: "reviewer",
    [TOM_OKAFOR.id]: "viewer",
  };

  const TOTAL_AUDIT_TARGET = 600;
  const remaining = TOTAL_AUDIT_TARGET - auditEvents.length;
  for (let i = 0; i < remaining; i++) {
    // Recency-weighted: pick a day within the last ~14 months, biased toward more recent activity.
    // daysAgo is drawn directly (never negative) so every generated event lands at or before NOW.
    const daysAgo = Math.floor(Math.pow(rng(), 1.6) * 420) + intBetween(rng, 0, 3);
    const at = daysFromNow(-daysAgo);

    const actor = pick(rng, actorPool);
    const role = roleByPerson[actor.id];
    const agent = pick(rng, AGENT_PROFILES);
    const useCertify = role === "owner" || role === "admin" ? rng() < 0.05 : false;
    const template = useCertify ? CERTIFY_ALLOW : pick(rng, ACTION_POOL);

    auditEvents.push({
      id: newId(),
      orgId: ORG.id,
      requestId: newId(),
      actorUserId: actor.id,
      actorRole: role,
      action: template.action,
      resourceType: template.resourceType,
      resourceId: manualIdByAgent.get(agent.slug) ?? null,
      decision: "allow",
      denyReason: null,
      policyRule: null,
      route: `/app/${ORG_SLUG}/agents/${agent.slug}/${template.route}`.replace(/\/$/, ""),
      method: template.method,
      statusCode: template.statusCode,
      latencyMs: intBetween(rng, 15, 480),
      createdAt: at,
    });
  }

  console.log(`Audit events built: ${auditEvents.length} (${auditEvents.filter((e) => e.decision === "deny").length} denials).`);

  // ============================================================================
  // Insert everything inside one transaction.
  // ============================================================================

  await db.transaction(async (tx) => {
    await tx.insert(schema.orgs).values({
      id: ORG.id,
      name: ORG.name,
      slug: ORG.slug,
      kind: "sandbox",
      plan: "sandbox",
      recordLimit: 999,
      reviewerSeatLimit: 10,
      isReadOnly: true,
      watermarkExports: false,
      bundlesEnabled: false,
      signingKeyId: SIGNING_KEY_ID,
      createdAt: monthsBeforeNow(14, 12),
      createdBy: DANA_VANCE.id,
    });

    await insertChunked(
      tx,
      schema.users,
      ALL_PEOPLE.map((p) => ({
        id: p.id,
        email: p.email,
        name: p.name,
        title: p.title,
        emailVerified: p.hasMembership ? monthsBeforeNow(14, 10) : null,
        lastLoginAt: p.hasMembership ? daysFromNow(-intBetween(rng, 0, 20)) : null,
        createdAt: monthsBeforeNow(14, 12),
      }))
    );

    await insertChunked(
      tx,
      schema.memberships,
      CORE_PEOPLE.map((p) => ({
        id: newId(),
        orgId: ORG.id,
        userId: p.id,
        role: p.role,
        status: "active" as const,
        invitedBy: p.id === DANA_VANCE.id ? null : DANA_VANCE.id,
        acceptedAt: monthsBeforeNow(14, 12),
        createdAt: monthsBeforeNow(14, 12),
      }))
    );

    await insertChunked(
      tx,
      schema.agents,
      AGENT_PROFILES.map((agent) => {
        const score = scoreRisk(agent.riskFactors);
        const current = currentVersionByAgent.get(agent.slug)!;
        return {
          id: agent.id,
          orgId: ORG.id,
          name: agent.name,
          slug: agent.slug,
          purpose: agent.purpose,
          vendor: agent.vendor,
          modelFamily: agent.modelFamily,
          deploymentSurface: agent.deploymentSurface,
          businessFunction: agent.businessFunction,
          ownerUserId: agent.owner.id,
          backupOwnerUserId: agent.backupOwner.id,
          autonomyLevel: agent.autonomyLevel,
          dataClasses: agent.dataClasses,
          systemsTouched: agent.systemsTouched,
          reversibility: agent.riskFactors.reversibility,
          externalExposure: agent.riskFactors.externalExposure,
          financialImpact: agent.riskFactors.financialImpact,
          riskScore: score.total,
          riskTier: score.tier,
          status: agent.status,
          goLiveOn: agent.goLiveOn.toISOString().slice(0, 10),
          createdBy: agent.owner.id,
          createdAt: current.plan.createdAt,
          updatedAt: current.plan.certifiedAt ?? current.plan.createdAt,
        };
      })
    );

    await insertChunked(
      tx,
      schema.manuals,
      AGENT_PROFILES.map((agent) => ({
        id: manualIdByAgent.get(agent.slug)!,
        orgId: ORG.id,
        agentId: agent.id,
        currentVersionId: currentVersionByAgent.get(agent.slug)!.id,
        createdAt: versionPlansFor(agent)[0].createdAt,
      }))
    );

    await insertChunked(
      tx,
      schema.manualVersions,
      finalVersions.map((v) => ({
        id: v.id,
        manualId: v.manualId,
        orgId: ORG.id,
        versionNo: v.versionNo,
        status: v.status,
        content: v.content,
        contentHash: v.contentHash,
        prevVersionId: v.prevVersionId,
        prevContentHash: v.prevContentHash,
        generatedBy: v.generatedBy,
        modelId: "claude-opus-5",
        certifiedAt: v.certifiedAt,
        certifiedByUserId: v.certifiedByUserId,
        certificationStatement: v.certificationStatement,
        certifierNameSnapshot: v.certifierNameSnapshot,
        certifierTitleSnapshot: v.certifierTitleSnapshot,
        certifierEmailSnapshot: v.certifierEmailSnapshot,
        certSignature: v.certSignature,
        signingKeyId: v.signingKeyId,
        effectiveFrom: v.effectiveFrom,
        reviewDueAt: v.reviewDueAt,
        supersededAt: v.supersededAt,
        createdBy: v.certifiedByUserId ?? DANA_VANCE.id,
        createdAt: v.createdAt,
      }))
    );

    await insertChunked(tx, schema.versionSections, finalSections);
    await insertChunked(tx, schema.claims, finalClaims);

    await insertChunked(
      tx,
      schema.evidenceItems,
      Array.from(evidenceByKey.values()).map((item) => ({
        id: item.id,
        orgId: ORG.id,
        title: item.title,
        kind: item.kind,
        blobKey: `seed/${ORG_SLUG}/evidence/${item.key}`,
        fileName: item.fileName,
        mime: item.mime,
        sizeBytes: item.sizeBytes,
        sha256: item.sha256,
        capturedAt: item.capturedAt,
        capturedBy: MARCUS_REYES.id,
        sourceSystem: item.sourceSystem ?? null,
        redactionStatus: "none" as const,
        notes: item.notes ?? null,
        createdAt: item.capturedAt,
      }))
    );

    await insertChunked(
      tx,
      schema.evidenceBindings,
      evidenceBindingRows.map((b) => ({
        id: b.id,
        orgId: ORG.id,
        versionId: b.versionId,
        sectionKey: b.sectionKey,
        claimKey: b.claimKey,
        evidenceItemId: b.evidenceItemId,
        evidenceSha256AtBind: b.evidenceSha256AtBind,
        bindingNote: b.bindingNote,
        bindingHash: b.bindingHash,
        boundBy: b.boundBy,
        boundAt: b.boundAt,
      }))
    );

    await insertChunked(
      tx,
      schema.exceptions,
      exceptions.map((e) => ({
        id: e.id,
        orgId: ORG.id,
        agentId: e.agentId,
        versionId: e.versionId,
        title: e.title,
        description: e.description,
        controlRef: e.controlRef,
        riskRating: e.riskRating,
        compensatingControl: e.compensatingControl,
        requestedBy: e.requestedBy,
        approvedBy: e.approvedBy,
        approvedAt: e.approvedAt,
        expiresAt: e.expiresAt.toISOString().slice(0, 10),
        status: e.status,
        closureNote: e.closureNote,
        closedAt: e.closedAt,
        createdAt: e.createdAt,
      }))
    );

    await insertChunked(
      tx,
      schema.acknowledgements,
      ackRows.map((a) => ({
        id: a.id,
        orgId: ORG.id,
        versionId: a.versionId,
        userId: a.userId,
        audience: a.audience,
        statementText: a.statementText,
        acknowledgedAt: a.acknowledgedAt,
        ackHash: a.ackHash,
        ackSignature: a.ackSignature,
        signingKeyId: SIGNING_KEY_ID,
      }))
    );

    await insertChunked(
      tx,
      schema.attestations,
      attestationRows.map((a) => ({
        id: a.id,
        orgId: ORG.id,
        versionId: a.versionId,
        subject: a.subject,
        subjectId: a.subjectId,
        statement: a.statement,
        attestorUserId: a.attestorUserId,
        attestorNameSnapshot: a.attestorNameSnapshot,
        attestorTitleSnapshot: a.attestorTitleSnapshot,
        attestorEmailSnapshot: a.attestorEmailSnapshot,
        method: a.method,
        verifiedAt: a.verifiedAt,
        payloadHash: a.payloadHash,
        signature: a.signature,
        signingKeyId: SIGNING_KEY_ID,
      }))
    );

    await insertChunked(
      tx,
      schema.snapshots,
      chain.rows.map((r) => ({
        id: r.id,
        orgId: r.orgId,
        seq: r.seq,
        eventType: r.eventType,
        subjectType: r.subjectType,
        subjectId: r.subjectId,
        payload: r.payload,
        payloadHash: r.payloadHash,
        prevHash: r.prevHash,
        chainHash: r.chainHash,
        signature: r.signature,
        signingKeyId: r.signingKeyId,
        actorUserId: r.actorUserId,
        requestId: r.requestId,
        createdAt: r.createdAt,
      }))
    );

    await tx.insert(schema.orgLedgerHeads).values({
      orgId: ORG.id,
      lastSeq: chain.lastSeq,
      lastChainHash: chain.lastChainHash,
    });

    await insertChunked(
      tx,
      schema.auditEvents,
      auditEvents.map((e) => ({
        id: e.id,
        orgId: e.orgId,
        requestId: e.requestId,
        actorUserId: e.actorUserId,
        actorRole: e.actorRole,
        action: e.action,
        resourceType: e.resourceType,
        resourceId: e.resourceId,
        decision: e.decision,
        denyReason: e.denyReason,
        policyRule: e.policyRule,
        route: e.route,
        method: e.method,
        statusCode: e.statusCode,
        latencyMs: e.latencyMs,
        createdAt: e.createdAt,
      }))
    );

    await insertChunked(
      tx,
      schema.kbArticles,
      KB_ARTICLES.map((a) => ({
        id: newId(),
        orgId: null,
        slug: a.slug,
        title: a.title,
        category: a.category,
        bodyMd: a.bodyMd,
        appliesToRiskTiers: a.appliesToRiskTiers,
        source: "glovebox" as const,
        version: 1,
        updatedBy: null,
        updatedAt: monthsBeforeNow(1, 0),
      }))
    );
  });

  // ============================================================================
  // Summary
  // ============================================================================

  console.log("\n=== Seed complete: Harbor & Vance CPAs ===");
  console.log(`org:                  1 (${ORG.slug})`);
  console.log(`users:                ${ALL_PEOPLE.length} (${CORE_PEOPLE.length} with membership)`);
  console.log(`memberships:          ${CORE_PEOPLE.length}`);
  console.log(`agents:               ${AGENT_PROFILES.length}`);
  console.log(`manuals:              ${AGENT_PROFILES.length}`);
  console.log(`manual_versions:      ${finalVersions.length}`);
  console.log(`version_sections:     ${finalSections.length}`);
  console.log(`claims:               ${finalClaims.length}`);
  console.log(`evidence_items:       ${evidenceByKey.size}`);
  console.log(`evidence_bindings:    ${evidenceBindingRows.length}`);
  console.log(`exceptions:           ${exceptions.length} (open=${exceptions.filter((e) => e.status === "open").length}, approved=${exceptions.filter((e) => e.status === "approved").length}, expired=${exceptions.filter((e) => e.status === "expired").length})`);
  console.log(`acknowledgements:     ${ackRows.length}`);
  console.log(`attestations:         ${attestationRows.length}`);
  console.log(`snapshots:            ${chain.rows.length} (head seq=${chain.lastSeq})`);
  console.log(`audit_events:         ${auditEvents.length} (denials=${auditEvents.filter((e) => e.decision === "deny").length})`);
  console.log(`kb_articles:          ${KB_ARTICLES.length}`);
  console.log(`\nDemo visitor seat: ${TOM_OKAFOR.email} (id ${TOM_OKAFOR.id})`);
  console.log("Done.");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTx = PgTransaction<any, any, any>;

async function insertChunked<T extends object>(
  tx: AnyTx,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  table: any,
  rows: T[],
  chunkSize = 250
): Promise<void> {
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    if (chunk.length === 0) continue;
    await tx.insert(table).values(chunk);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
