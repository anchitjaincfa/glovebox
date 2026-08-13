/**
 * Knowledge-base data access + a tiny dependency-free markdown-lite
 * renderer for `kb_articles.body_md` (M7 owns this file). Articles are
 * global (org_id null, seeded by M8 — see src/db/seed/kb-articles.ts) with
 * room for firm-authored additions (org_id = the firm's org, source
 * "firm"). Every read here is defensive: an unmigrated/empty table renders
 * an empty list, never an error.
 */

import "server-only";
import { createElement, type ReactNode } from "react";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { kbArticles, kbCategory } from "@/db/schema";

export type KbCategoryValue = (typeof kbCategory.enumValues)[number];

export interface KbArticleRow {
  id: string;
  orgId: string | null;
  slug: string;
  title: string;
  category: KbCategoryValue;
  bodyMd: string;
  appliesToRiskTiers: number[];
  source: "glovebox" | "firm";
  version: number;
  updatedAt: Date;
}

export const KB_CATEGORIES: KbCategoryValue[] = [
  "policy",
  "data",
  "access",
  "vendor",
  "logging",
  "incident",
  "testing",
  "decommission",
];

export const KB_CATEGORY_LABEL: Record<KbCategoryValue, string> = {
  logging: "Logging & monitoring",
  access: "Identity & access",
  vendor: "Vendor & subprocessors",
  data: "Data handling",
  incident: "Incident response",
  testing: "Testing & validation",
  decommission: "Decommissioning",
  policy: "Policy & standing",
};

export function kbCategoryLabel(category: string): string {
  return KB_CATEGORY_LABEL[category as KbCategoryValue] ?? category;
}

/**
 * Every global article plus this org's own additions, sorted by category
 * then title. Never throws — an unmigrated or empty table returns [].
 */
export async function listKbArticles(orgId: string): Promise<KbArticleRow[]> {
  try {
    const rows = await db
      .select()
      .from(kbArticles)
      .where(or(isNull(kbArticles.orgId), eq(kbArticles.orgId, orgId)))
      .orderBy(asc(kbArticles.category), asc(kbArticles.title));
    return rows as KbArticleRow[];
  } catch (err) {
    console.error("[kb-content] failed to list kb_articles — rendering empty state", err);
    return [];
  }
}

export async function getKbArticleBySlug(orgId: string, slug: string): Promise<KbArticleRow | null> {
  try {
    const row = await db.query.kbArticles.findFirst({
      where: and(eq(kbArticles.slug, slug), or(isNull(kbArticles.orgId), eq(kbArticles.orgId, orgId))),
    });
    return (row as KbArticleRow) ?? null;
  } catch (err) {
    console.error("[kb-content] failed to load kb_articles by slug — treating as not found", err);
    return null;
  }
}

// ================= markdown-lite =================
// bodyMd is plain prose written by us (seed) or a firm editor — paragraphs
// separated by a blank line, optional "- "/"* " bullet blocks, and inline
// **bold** / `code` spans. No dependency pulled in for this; the grammar
// it needs to support is intentionally small.

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = re.exec(text))) {
    if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index));
    const token = match[0];
    if (token.startsWith("**")) {
      parts.push(
        createElement(
          "strong",
          { key: `${keyPrefix}-b-${i}`, className: "font-semibold text-foreground" },
          token.slice(2, -2)
        )
      );
    } else {
      parts.push(
        createElement(
          "code",
          { key: `${keyPrefix}-c-${i}`, className: "rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]" },
          token.slice(1, -1)
        )
      );
    }
    lastIndex = re.lastIndex;
    i += 1;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

/** Renders body_md as a list of <p>/<ul> React nodes — no dangerouslySetInnerHTML anywhere. */
export function renderMarkdownLite(md: string): ReactNode {
  const blocks = md
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const blockNodes = blocks.map((block, bi) => {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const isList = lines.length > 0 && lines.every((l) => /^[-*]\s+/.test(l));

    if (isList) {
      return createElement(
        "ul",
        { key: bi, className: "list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-foreground/90" },
        lines.map((l, li) => createElement("li", { key: li }, renderInline(l.replace(/^[-*]\s+/, ""), `${bi}-${li}`)))
      );
    }

    const joined = block.replace(/\s*\n\s*/g, " ");
    return createElement(
      "p",
      { key: bi, className: "text-sm leading-relaxed text-foreground/90" },
      renderInline(joined, `${bi}`)
    );
  });

  return createElement("div", { className: "flex flex-col gap-4" }, blockNodes);
}
