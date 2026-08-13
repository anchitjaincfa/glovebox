/**
 * Read-side joins for the manual reader (M4): SECTION_SPEC (the contract)
 * joined against a version's actual `version_sections` + `claims` rows.
 * Every page under manuals/[versionId]/{owner,staff,it,gaps,diff} builds on
 * this instead of re-deriving the join. Defensive by construction — a
 * missing section row (generation still running, or never run) yields a
 * SectionView with `exists: false` rather than throwing.
 */

import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { claims as claimsTable, versionSections } from "@/db/schema";
import {
  SECTION_SPEC,
  sectionsForAudience,
  isSectionRequiredAtTier,
  type SectionAudience,
  type SectionSpec,
} from "@/lib/manual-sections-spec";
import { stripHumanEditedMarker } from "@/lib/manual-render";

export interface ClaimView {
  key: string;
  text: string;
  requiresEvidence: boolean;
  grounded: boolean;
  satisfied: boolean;
  gapQuestion: string | null;
}

export interface SectionView {
  spec: SectionSpec;
  exists: boolean;
  bodyMd: string;
  humanEdited: boolean;
  humanEditedAtIso: string | null;
  lastEditedAt: Date | null;
  completeness: "complete" | "gap" | "na";
  isRequired: boolean;
  claims: ClaimView[];
}

async function loadSections(orgId: string, versionId: string, specs: SectionSpec[], tier: 1 | 2 | 3): Promise<SectionView[]> {
  const [rows, claimRows] = await Promise.all([
    db.select().from(versionSections).where(and(eq(versionSections.versionId, versionId), eq(versionSections.orgId, orgId))),
    db.select().from(claimsTable).where(and(eq(claimsTable.versionId, versionId), eq(claimsTable.orgId, orgId))),
  ]);
  const rowByKey = new Map(rows.map((r) => [r.sectionKey, r]));
  const claimsBySection = new Map<string, typeof claimRows>();
  for (const c of claimRows) {
    const arr = claimsBySection.get(c.sectionKey) ?? [];
    arr.push(c);
    claimsBySection.set(c.sectionKey, arr);
  }

  return [...specs]
    .sort((a, b) => a.ordinal - b.ordinal)
    .map((spec) => {
      const row = rowByKey.get(spec.key);
      const { body, editedAtIso } = row ? stripHumanEditedMarker(row.bodyMd) : { body: "", editedAtIso: null };
      const claimsForSection = claimsBySection.get(spec.key) ?? [];
      return {
        spec,
        exists: !!row,
        bodyMd: body,
        humanEdited: !!editedAtIso,
        humanEditedAtIso: editedAtIso,
        lastEditedAt: row?.lastEditedAt ?? null,
        completeness: row?.completeness ?? "gap",
        isRequired: row?.isRequired ?? isSectionRequiredAtTier(spec, tier),
        claims: spec.claims.map((cs) => {
          const c = claimsForSection.find((x) => x.claimKey === cs.key);
          return {
            key: cs.key,
            text: cs.text,
            requiresEvidence: cs.requiresEvidenceTiers.includes(tier),
            grounded: c?.grounded ?? false,
            satisfied: c?.satisfied ?? false,
            gapQuestion: c?.gapQuestion ?? null,
          };
        }),
      };
    });
}

export function loadAudienceSections(orgId: string, versionId: string, audience: SectionAudience, tier: 1 | 2 | 3): Promise<SectionView[]> {
  return loadSections(orgId, versionId, sectionsForAudience(audience), tier);
}

export function loadAllSections(orgId: string, versionId: string, tier: 1 | 2 | 3): Promise<SectionView[]> {
  return loadSections(orgId, versionId, SECTION_SPEC, tier);
}

/** Every ungrounded claim across the whole manual, section/claim spec attached, for the /gaps page. */
export async function loadOpenGaps(orgId: string, versionId: string, tier: 1 | 2 | 3) {
  const sections = await loadAllSections(orgId, versionId, tier);
  return sections
    .map((s) => ({ section: s, claims: s.claims.filter((c) => !c.grounded) }))
    .filter((g) => g.claims.length > 0);
}
