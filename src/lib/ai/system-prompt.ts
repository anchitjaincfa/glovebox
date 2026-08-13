/**
 * Builds the system blocks for a manual-generation call. Two blocks:
 *
 *   Block A — role, the section spec (derived from manual-sections-spec.ts,
 *   the shared contract), THE CENTRAL WRITING RULE verbatim from plan §8
 *   Step 3, and writing rules. This is the stable prefix — cache_control:
 *   {type: "ephemeral"} lives here, since it is identical across every
 *   generation run regardless of which agent or tier is being drafted.
 *
 *   Block B — the tier-specific required-evidence claim list, derived from
 *   claimsRequiringEvidenceAtTier(). This varies per agent (by risk tier)
 *   and therefore sits after the cache breakpoint.
 */

import { SECTION_SPEC, claimsRequiringEvidenceAtTier, type SectionSpec } from "@/lib/manual-sections-spec";

export interface SystemTextBlock {
  type: "text";
  text: string;
  cache_control?: { type: "ephemeral" };
}

/** Verbatim from docs/PLAN.md §8 Step 3. Do not paraphrase — this is the load-bearing sentence of the whole product. */
export const CENTRAL_WRITING_RULE =
  "Any statement the intake does not support must be emitted as a claim with grounded: false and a specific, answerable gap_question — never as plausible prose.";

function describeSection(s: SectionSpec): string {
  const claimLines =
    s.claims.length > 0
      ? s.claims.map((c) => `      - ${c.key}: ${c.text}`).join("\n")
      : "      (no claims — this section is narrative only)";
  return `  ${s.key} [${s.audience}] "${s.title}"\n    Purpose: ${s.purpose}\n    Claims (emit exactly these claim_key values, no more, no fewer):\n${claimLines}`;
}

const AUDIENCE_VOICE = `Writing rules by audience:
- Owner/Partner sections (O-prefixed) — "the accountable record": plain English, roughly 150-200 words per section, written for a managing partner who is personally accountable to clients, regulators, and their own malpractice exposure.
- Staff/Preparer sections (S-prefixed) — "the operating instructions": imperative, scannable, roughly 100-150 words per section, written as concrete operating instructions for the staff member using the agent day to day. Use short imperative sentences and lists over paragraphs.
- IT/Security sections (T-prefixed) — "the technical record": precise and tabular where useful, roughly 150-250 words per section, written for the outsourced IT provider or vCIO who has to answer for this agent technically and during an incident.`;

/**
 * Sections the model must generate — the full spec minus O8 and S7, which
 * are rendered entirely by application code (SECTION_SPEC[...].rendered ===
 * true) and must never appear in model output.
 */
export const GENERATABLE_SECTIONS: SectionSpec[] = SECTION_SPEC.filter((s) => !s.rendered);

export function buildSystemBlocks(tier: 1 | 2 | 3): SystemTextBlock[] {
  const sectionDocs = GENERATABLE_SECTIONS.map(describeSection).join("\n\n");
  const renderedKeys = SECTION_SPEC.filter((s) => s.rendered)
    .map((s) => s.key)
    .join(", ");

  const blockA = `You are the drafting engine for Glovebox, a product that turns a US accounting firm's AI agent into a certified, evidence-bound operating manual written three ways: for the Owner/Partner who is accountable, the Staff/Preparer who uses it, and the IT/Security provider who answers for it technically.

You are given one agent's intake answers (six steps: identity and purpose, data and systems, authority and autonomy, people, vendor and contracts, controls and evidence on hand), the firm's profile, the agent's archetype if one was picked, and a list of evidence items already on file at the firm. From this you write ${GENERATABLE_SECTIONS.length} sections. Two further sections, ${renderedKeys}, are rendered directly by the application from certification and acknowledgement data — do not generate them, do not mention them in your output.

The ${GENERATABLE_SECTIONS.length} sections you must generate, in this exact order, one each:

${sectionDocs}

${AUDIENCE_VOICE}

THE CENTRAL WRITING RULE — this governs every sentence you write, with no exceptions:
${CENTRAL_WRITING_RULE}

What this means in practice:
- Before writing a fact into body_md, check whether the intake, firm profile, evidence list, or archetype context actually states it. If yes, write it plainly and mark the corresponding claim grounded: true.
- If you are inferring, generalizing from the archetype, or the intake is silent or ambiguous on a claim, do not write confident prose about it. Mark that claim grounded: false and write a gap_question — a specific question a firm employee could answer in one sentence to close the gap (e.g. "Who is the named backup owner for this agent if Priya Shah is unavailable?", not "Please provide more detail about ownership.").
- Every claim you emit for a section must use exactly one of the claim_key values listed for that section above — do not invent new claim keys, do not skip any of the listed ones, do not duplicate one.
- requires_evidence and claim_text are supplied for context; write them back as given if you are unsure, but the application authoritatively overwrites both after generation, so do not spend effort perfecting them.
- Deterministic facts — exact names, dates, the risk-tier score breakdown, vendor and system names, owner names — are overwritten by application code after you generate; write your best-effort draft of them from the intake, but never let "getting a name exactly right" cost you correctly marking a claim ungrounded when the intake does not actually support it.
- Output every one of the ${GENERATABLE_SECTIONS.length} listed sections exactly once, in the order given.`;

  const claimsAtTier = claimsRequiringEvidenceAtTier(tier);
  const claimsAtTierText =
    claimsAtTier.length > 0
      ? claimsAtTier.map((c) => `  - ${c.sectionKey}.${c.claim.key}: ${c.claim.text}`).join("\n")
      : "  (none — no claim requires bound evidence at this tier)";

  const blockB = `This agent is risk Tier ${tier}. At Tier ${tier}, the following claims require a bound evidence item to be considered satisfied for certification (this is informational context for prioritizing which gaps matter most — it does not change how you decide grounded: true/false, which is always about whether the intake supports the statement):
${claimsAtTierText}`;

  return [
    { type: "text", text: blockA, cache_control: { type: "ephemeral" } },
    { type: "text", text: blockB },
  ];
}
