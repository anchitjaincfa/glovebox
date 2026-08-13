/**
 * Section-by-section diff between two manual versions. Word-level diff is a
 * small hand-rolled LCS (no dependency, per the module's build constraints).
 * Powers /diff/[fromVersionId] and computes, per audience, whether ANY
 * section or claim in that audience changed — the signal a re-certification
 * flow would use to decide who needs to re-acknowledge (M4 exposes the
 * flag; wiring the actual re-acknowledgement request is M5's job).
 */

import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { claims as claimsTable, versionSections } from "@/db/schema";
import { SECTION_SPEC, type SectionAudience } from "@/lib/manual-sections-spec";
import { stripHumanEditedMarker } from "@/lib/manual-render";

// ─────────────────────────── word-level diff ───────────────────────────

export type DiffOpType = "equal" | "insert" | "delete";

export interface DiffOp {
  type: DiffOpType;
  text: string;
}

function tokenize(text: string): string[] {
  return text.split(/(\s+)/).filter((t) => t.length > 0);
}

/** Small LCS-based word diff. O(n*m) tokens — fine at manual-section sizes (a few hundred words). */
export function diffWords(oldText: string, newText: string): DiffOp[] {
  const a = tokenize(oldText);
  const b = tokenize(newText);
  const n = a.length;
  const m = b.length;

  // Guard against pathological inputs blowing up the DP table.
  if (n * m > 4_000_000) {
    return oldText === newText ? [{ type: "equal", text: oldText }] : [{ type: "delete", text: oldText }, { type: "insert", text: newText }];
  }

  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ type: "equal", text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: "delete", text: a[i] });
      i++;
    } else {
      ops.push({ type: "insert", text: b[j] });
      j++;
    }
  }
  while (i < n) ops.push({ type: "delete", text: a[i++] });
  while (j < m) ops.push({ type: "insert", text: b[j++] });

  // Merge adjacent same-type ops into single tokens for cleaner rendering.
  const merged: DiffOp[] = [];
  for (const op of ops) {
    const last = merged[merged.length - 1];
    if (last && last.type === op.type) last.text += op.text;
    else merged.push({ ...op });
  }
  return merged;
}

// ─────────────────────────── version diff ───────────────────────────

export interface ClaimDiff {
  key: string;
  text: string;
  status: "unchanged" | "added" | "removed" | "grounded" | "ungrounded";
}

export interface SectionDiff {
  key: string;
  title: string;
  audience: SectionAudience;
  oldExists: boolean;
  newExists: boolean;
  ops: DiffOp[];
  bodyChanged: boolean;
  claimDiffs: ClaimDiff[];
  changed: boolean;
}

export interface VersionDiffResult {
  fromVersionId: string;
  toVersionId: string;
  sections: SectionDiff[];
  materialChangeByAudience: Record<SectionAudience, boolean>;
}

async function loadRaw(orgId: string, versionId: string) {
  const [sections, claimRows] = await Promise.all([
    db.select().from(versionSections).where(and(eq(versionSections.versionId, versionId), eq(versionSections.orgId, orgId))),
    db.select().from(claimsTable).where(and(eq(claimsTable.versionId, versionId), eq(claimsTable.orgId, orgId))),
  ]);
  return {
    sectionByKey: new Map(sections.map((s) => [s.sectionKey, s])),
    claimsByKey: new Map(claimRows.map((c) => [`${c.sectionKey}.${c.claimKey}`, c])),
  };
}

export async function computeVersionDiff(orgId: string, fromVersionId: string, toVersionId: string): Promise<VersionDiffResult> {
  const [from, to] = await Promise.all([loadRaw(orgId, fromVersionId), loadRaw(orgId, toVersionId)]);

  const materialChangeByAudience: Record<SectionAudience, boolean> = { owner: false, staff: false, it: false };
  const sections: SectionDiff[] = [];

  for (const spec of SECTION_SPEC) {
    const oldRow = from.sectionByKey.get(spec.key);
    const newRow = to.sectionByKey.get(spec.key);
    const oldBody = oldRow ? stripHumanEditedMarker(oldRow.bodyMd).body : "";
    const newBody = newRow ? stripHumanEditedMarker(newRow.bodyMd).body : "";
    const ops = diffWords(oldBody, newBody);
    const bodyChanged = ops.some((o) => o.type !== "equal");

    const claimDiffs: ClaimDiff[] = spec.claims.map((cs) => {
      const oldClaim = from.claimsByKey.get(`${spec.key}.${cs.key}`);
      const newClaim = to.claimsByKey.get(`${spec.key}.${cs.key}`);
      if (!oldClaim && newClaim) return { key: cs.key, text: cs.text, status: "added" };
      if (oldClaim && !newClaim) return { key: cs.key, text: cs.text, status: "removed" };
      if (oldClaim && newClaim && oldClaim.grounded !== newClaim.grounded) {
        return { key: cs.key, text: cs.text, status: newClaim.grounded ? "grounded" : "ungrounded" };
      }
      return { key: cs.key, text: cs.text, status: "unchanged" };
    });

    const claimsChanged = claimDiffs.some((c) => c.status !== "unchanged");
    const existenceChanged = !!oldRow !== !!newRow;
    const changed = bodyChanged || claimsChanged || existenceChanged;

    if (changed) materialChangeByAudience[spec.audience] = true;

    sections.push({
      key: spec.key,
      title: spec.title,
      audience: spec.audience,
      oldExists: !!oldRow,
      newExists: !!newRow,
      ops,
      bodyChanged,
      claimDiffs,
      changed,
    });
  }

  return { fromVersionId, toVersionId, sections: sections.sort((a, b) => a.key.localeCompare(b.key)), materialChangeByAudience };
}
