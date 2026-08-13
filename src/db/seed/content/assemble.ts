/**
 * Joins hand-authored section content (content/*.ts) against SECTION_SPEC —
 * the single contract for keys/titles/audience/ordinal/evidence rules — to
 * produce insertable version_sections + claims rows. O8 and S7 are never
 * hand-authored: they are rendered from certification/acknowledgement facts
 * the caller supplies once those facts exist (matches plan §7: "rendered,
 * not generated").
 */

import { SECTION_SPEC, isSectionRequiredAtTier, type SectionSpec } from "@/lib/manual-sections-spec";
import { sha256Hex } from "@/lib/crypto/hash";
import type { ManualContent } from "./types";

export interface AssembledSection {
  sectionKey: string;
  audience: "owner" | "staff" | "it";
  ordinal: number;
  title: string;
  bodyMd: string;
  bodyHash: string;
  isRequired: boolean;
  completeness: "complete" | "gap" | "na";
}

export interface AssembledClaim {
  sectionKey: string;
  claimKey: string;
  claimText: string;
  requiresEvidence: boolean;
  grounded: boolean;
  gapQuestion: string | null;
  satisfied: boolean;
}

export interface AssembledManual {
  sections: AssembledSection[];
  claims: AssembledClaim[];
}

const RENDERED_KEYS = new Set(["O8", "S7"]);

export function assembleManual(content: ManualContent, tier: 1 | 2 | 3): AssembledManual {
  const sections: AssembledSection[] = [];
  const claims: AssembledClaim[] = [];

  for (const spec of SECTION_SPEC as SectionSpec[]) {
    const isRequired = isSectionRequiredAtTier(spec, tier);

    if (RENDERED_KEYS.has(spec.key)) {
      // Placeholder — overwritten by renderCertificationSection / renderAcknowledgementSection
      // once certification / acknowledgement facts exist.
      sections.push({
        sectionKey: spec.key,
        audience: spec.audience,
        ordinal: spec.ordinal,
        title: spec.title,
        bodyMd: "",
        bodyHash: sha256Hex(""),
        isRequired,
        completeness: "na",
      });
      continue;
    }

    const c = content[spec.key];
    if (!c) throw new Error(`assembleManual: missing hand-authored content for section ${spec.key}`);

    const specClaimKeys = new Set(spec.claims.map((cl) => cl.key));
    const givenClaimKeys = new Set(c.claims.map((cl) => cl.key));
    for (const k of specClaimKeys) {
      if (!givenClaimKeys.has(k)) throw new Error(`assembleManual: section ${spec.key} missing claim ${k}`);
    }
    for (const k of givenClaimKeys) {
      if (!specClaimKeys.has(k)) throw new Error(`assembleManual: section ${spec.key} has unknown claim ${k}`);
    }

    let anyGap = false;
    for (const claimSpec of spec.claims) {
      const given = c.claims.find((cl) => cl.key === claimSpec.key)!;
      const requiresEvidence = claimSpec.requiresEvidenceTiers.includes(tier);
      if (!given.grounded) anyGap = true;
      claims.push({
        sectionKey: spec.key,
        claimKey: claimSpec.key,
        claimText: given.text,
        requiresEvidence,
        grounded: given.grounded,
        gapQuestion: given.grounded ? null : given.gapQuestion ?? `What supports "${given.text}"?`,
        // satisfied tracks "no longer blocking" — true once grounded (evidence binding, if
        // required, is layered on top by the caller after evidence_items exist).
        satisfied: given.grounded,
      });
    }

    sections.push({
      sectionKey: spec.key,
      audience: spec.audience,
      ordinal: spec.ordinal,
      title: spec.title,
      bodyMd: c.body,
      bodyHash: sha256Hex(c.body),
      isRequired,
      completeness: spec.claims.length === 0 ? "complete" : anyGap ? "gap" : "complete",
    });
  }

  return { sections, claims };
}

/** Shrinks hand-authored content into a plausible "earlier draft" for superseded historical versions. */
export function deriveEarlierContent(content: ManualContent, keepFraction: number): ManualContent {
  const out: ManualContent = {};
  for (const [key, sec] of Object.entries(content)) {
    const sentences = sec.body.split(/(?<=[.!?])\s+/).filter(Boolean);
    const keep = Math.max(1, Math.round(sentences.length * keepFraction));
    out[key] = { body: sentences.slice(0, keep).join(" "), claims: sec.claims };
  }
  return out;
}
