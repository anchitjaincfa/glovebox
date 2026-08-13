import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { claims as claimsTable, versionSections } from "@/db/schema";

/**
 * THE single place that assembles a manual version's canonical content for
 * anything hash-critical (certification, the exported manual.json / bundle,
 * or any future re-verification). Always reads live from version_sections +
 * claims — NEVER from manual_versions.content, which is only a point-in-time
 * snapshot written at generation/fork time and goes stale the moment a
 * section is edited (src/lib/manual-edit.ts updates version_sections and
 * claims directly, not the content blob).
 *
 * A Codex review of this codebase (2026-08-13) flagged that certify.ts and
 * bundle.ts were both hashing/exporting the stale `content` column while
 * src/lib/export/pdf.tsx already rendered live section rows — so a
 * certified version's PDF could show text that didn't match its own
 * content hash. This function is the fix: certify.ts and bundle.ts now both
 * call it instead of reading `version.content`.
 */
export interface AssembledSection {
  sectionKey: string;
  audience: "owner" | "staff" | "it";
  ordinal: number;
  title: string;
  bodyMd: string;
  isRequired: boolean;
  claims: {
    claimKey: string;
    claimText: string;
    requiresEvidence: boolean;
    grounded: boolean;
    gapQuestion: string | null;
  }[];
}

export interface AssembledManualContent {
  sections: AssembledSection[];
  generatedAt: string;
}

export async function assembleVersionContent(orgId: string, versionId: string): Promise<AssembledManualContent> {
  const [sections, claimRows] = await Promise.all([
    db
      .select()
      .from(versionSections)
      .where(and(eq(versionSections.versionId, versionId), eq(versionSections.orgId, orgId)))
      .orderBy(asc(versionSections.ordinal)),
    db
      .select()
      .from(claimsTable)
      .where(and(eq(claimsTable.versionId, versionId), eq(claimsTable.orgId, orgId))),
  ]);

  const claimsBySection = new Map<string, AssembledSection["claims"]>();
  for (const c of claimRows) {
    const list = claimsBySection.get(c.sectionKey) ?? [];
    list.push({
      claimKey: c.claimKey,
      claimText: c.claimText,
      requiresEvidence: c.requiresEvidence,
      grounded: c.grounded,
      gapQuestion: c.gapQuestion,
    });
    claimsBySection.set(c.sectionKey, list);
  }

  return {
    sections: sections
      .slice()
      .sort((a, b) => a.ordinal - b.ordinal)
      .map((s) => ({
        sectionKey: s.sectionKey,
        audience: s.audience,
        ordinal: s.ordinal,
        title: s.title,
        bodyMd: s.bodyMd,
        isRequired: s.isRequired,
        claims: claimsBySection.get(s.sectionKey) ?? [],
      })),
    generatedAt: new Date().toISOString(),
  };
}
