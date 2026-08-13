/**
 * Deterministic rendering — the code side of "deterministic facts are
 * injected by code after generation and never model-authored" (plan §7).
 *
 * Three things happen here, all on the model's output, never the reverse:
 *   1. O1 and O4 get a code-rendered "recorded facts" block appended to
 *      whatever prose the model wrote, and their identity/accountability
 *      claims are re-grounded from the database, not the model's say-so.
 *   2. O3 (risk tier and rationale) has its body_md replaced outright with
 *      a rendered score breakdown from scoreRisk() — arithmetic is exactly
 *      the kind of thing this product promises never runs through the
 *      model.
 *   3. O8 and S7 are rendered end to end — they never reach the model at
 *      all (see GENERATABLE_SECTIONS in system-prompt.ts).
 */

import { format } from "date-fns";
import type { RiskScoreBreakdown } from "@/lib/risk-tier";

export interface AgentFacts {
  name: string;
  vendor: string | null;
  modelFamily: string | null;
  businessFunction: string | null;
  deploymentSurface: string | null;
  goLiveOn: string | null; // yyyy-mm-dd
}

export interface PersonFacts {
  name: string | null;
  email: string | null;
}

function fmtDate(iso: string | null): string | null {
  if (!iso) return null;
  try {
    return format(new Date(`${iso}T00:00:00Z`), "MMMM d, yyyy");
  } catch {
    return iso;
  }
}

function humanize(value: string | null): string | null {
  if (!value) return null;
  return value.replace(/_/g, " ");
}

/** Appended to the model's O1 body_md. Also drives the vendor_named/golive_dated claim overrides in the route handler. */
export function renderIdentityFactsBlock(agent: AgentFacts): string {
  const rows: Array<[string, string]> = [
    ["Vendor", agent.vendor ?? "Not yet recorded"],
    ["Model / product", agent.modelFamily ?? "Not yet recorded"],
    ["Business function", humanize(agent.businessFunction) ?? "Not yet recorded"],
    ["Deployment surface", humanize(agent.deploymentSurface) ?? "Not yet recorded"],
    ["Go-live date", fmtDate(agent.goLiveOn) ?? "Not yet recorded"],
  ];
  const table = rows.map(([k, v]) => `| ${k} | ${v} |`).join("\n");
  return `\n\n---\n\n**Recorded facts (system of record — not model-authored)**\n\n| Field | Value |\n| --- | --- |\n${table}`;
}

/** Appended to the model's O4 body_md. Also drives the owner_named/escalation_chain_named claim overrides. */
export function renderAccountabilityFactsBlock(params: {
  owner: PersonFacts | null;
  backupOwner: PersonFacts | null;
  escalationChain: string | null;
  reviewCadenceDays: 90 | 180 | 365;
}): string {
  const ownerLabel = params.owner ? params.owner.name ?? params.owner.email ?? "Named, no display name on file" : "Not yet named";
  const backupLabel = params.backupOwner
    ? params.backupOwner.name ?? params.backupOwner.email ?? "Named, no display name on file"
    : "Not yet named";
  const rows: Array<[string, string]> = [
    ["Agent owner", ownerLabel],
    ["Backup owner", backupLabel],
    ["Escalation chain", params.escalationChain ?? "Not yet recorded"],
    ["Review cadence", `Every ${params.reviewCadenceDays} days (set by risk tier)`],
  ];
  const table = rows.map(([k, v]) => `| ${k} | ${v} |`).join("\n");
  return `\n\n---\n\n**Recorded facts (system of record — not model-authored)**\n\n| Field | Value |\n| --- | --- |\n${table}`;
}

/** Full replacement for O3's body_md. Risk tiering never runs through the model — this is arithmetic, not prose. */
export function renderRiskTierSection(breakdown: RiskScoreBreakdown): string {
  const factorRow = (label: string, value: string, points: number) => `| ${label} | ${humanize(value)} | +${points} |`;
  return `This agent is **Tier ${breakdown.tier}**, computed deterministically from five scored factors — never estimated by the model that drafted this manual.

| Factor | Value | Score |
| --- | --- | --- |
${factorRow("Data sensitivity", breakdown.dataSensitivity.value, breakdown.dataSensitivity.points)}
${factorRow("Autonomy", breakdown.autonomy.value, breakdown.autonomy.points)}
${factorRow("Reversibility", breakdown.reversibility.value, breakdown.reversibility.points)}
${factorRow("External exposure", breakdown.externalExposure.value, breakdown.externalExposure.points)}
${factorRow("Financial impact", breakdown.financialImpact.value, breakdown.financialImpact.points)}
| **Total** | | **${breakdown.total}** |

Tier 1 applies at a total of 18 or more, Tier 2 from 9 to 17, Tier 3 at 8 or below.

At Tier ${breakdown.tier}, this agent is reviewed every **${breakdown.reviewCadenceDays} days**, and the evidence-bound claims listed throughout this manual's IT/Security and Owner sections must stay bound to current evidence for the manual to remain certifiable.`;
}

/** Full render of O8 — the certification and attestation record. Rendered at draft time shows the pre-certification state; M5's certification flow is responsible for re-rendering it once a certifier signs. */
export function renderO8(params: { versionNo: number; modelId: string; generatedAt: Date; reviewCadenceDays: 90 | 180 | 365 }): string {
  return `This version (v${params.versionNo}) has **not yet been certified**.

Certification requires an Owner or Admin to complete a server-side precondition checklist, pass step-up re-authentication (a fresh emailed code), type their full legal name, and sign an explicit certification statement. Once certified, this section will show:

- The certifying signer's name, title, and email at the time of signing
- The exact timestamp of certification
- The content hash frozen at that moment, and the cryptographic signature over it
- Any open exceptions covering ungrounded claims
- Acknowledgement coverage across the firm
- The next review date, computed as ${params.reviewCadenceDays} days from certification per this agent's risk tier

**Draft record:** generated by AI (${params.modelId}) on ${format(params.generatedAt, "MMMM d, yyyy 'at' h:mm a 'UTC'")}.`;
}

/** Full render of S7 — the staff acknowledgement statement, the signing surface for the Staff/Preparer view. */
export function renderS7(params: { agentName: string; versionNo: number }): string {
  return `By acknowledging this manual (v${params.versionNo}) for **${params.agentName}**, you confirm that you have read and understood the Staff/Preparer instructions above — when to use this agent, when not to, how to use it correctly, what to check before accepting its output, the red lines and stop conditions, and how to escalate an incident — and that you agree to follow them.

This version has not yet been certified. Acknowledgement requests are sent to staff after an Owner or Admin certifies this manual. Once you acknowledge, your name, timestamp, and a signature over this exact statement are appended to this organization's tamper-evident ledger.`;
}
