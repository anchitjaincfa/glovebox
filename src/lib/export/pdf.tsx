/**
 * @react-pdf/renderer document templates — one per audience (owner / staff /
 * it). These are the human-readable artifacts inside a verification bundle
 * and the single-audience downloads from /api/versions/[id]/pdf.
 *
 * Rendered from the LIVE version_sections + claims rows (not the frozen
 * `manual_versions.content` blob), so a certified version's PDF shows the
 * final certifier-signed O8/S7 text. `manual.json` in the bundle is a
 * separate, byte-exact `canonicalize(version.content)` artifact used for
 * hash verification — see bundle.ts. The two are allowed to diverge in
 * presentation; only manual.json's hash has to match `contentHash`.
 */

import "server-only";
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { format } from "date-fns";
import type React from "react";

export type ManualAudience = "owner" | "staff" | "it";

export interface ManualPdfClaim {
  claimKey: string;
  claimText: string;
  requiresEvidence: boolean;
  grounded: boolean;
  satisfied: boolean;
  gapQuestion: string | null;
  evidenceTitles: string[];
}

export interface ManualPdfSection {
  key: string;
  title: string;
  bodyMd: string;
  completeness: "complete" | "gap" | "na";
  claims: ManualPdfClaim[];
}

export interface ManualPdfWatermark {
  label: string;
  sublabel?: string;
}

export interface ManualPdfInput {
  orgName: string;
  agentName: string;
  agentPurpose: string | null;
  tier: 1 | 2 | 3;
  versionNo: number;
  status: string;
  contentHash: string | null;
  certifiedAt: Date | null;
  certifierName: string | null;
  reviewDueAt: Date | null;
  generatedAt: Date;
  sections: ManualPdfSection[];
  watermark: ManualPdfWatermark | null;
}

const AUDIENCE_LABEL: Record<ManualAudience, string> = {
  owner: "Owner / Partner",
  staff: "Staff / Preparer",
  it: "IT / Security",
};

const AUDIENCE_SUBTITLE: Record<ManualAudience, string> = {
  owner: "The accountable record",
  staff: "The operating instructions",
  it: "The technical record",
};

// ─────────────────────────────── styles ───────────────────────────────

const styles = StyleSheet.create({
  page: { paddingTop: 48, paddingBottom: 56, paddingHorizontal: 48, fontSize: 10, fontFamily: "Helvetica", color: "#1c1c1c" },
  watermark: {
    position: "absolute",
    top: 360,
    left: -140,
    width: 900,
    textAlign: "center",
    fontSize: 62,
    fontFamily: "Helvetica-Bold",
    color: "#dc2626",
    opacity: 0.16,
    transform: "rotate(-30deg)",
  },
  watermarkSub: {
    position: "absolute",
    top: 430,
    left: -140,
    width: 900,
    textAlign: "center",
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    color: "#dc2626",
    opacity: 0.2,
    transform: "rotate(-30deg)",
  },
  coverTitle: { fontSize: 22, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  coverSubtitle: { fontSize: 13, color: "#555555", marginBottom: 18 },
  coverMetaRow: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 0.5, borderBottomColor: "#d0d0d0", paddingVertical: 4 },
  coverMetaLabel: { color: "#666666" },
  coverMetaValue: { fontFamily: "Helvetica-Bold" },
  sectionHeading: { fontSize: 13, fontFamily: "Helvetica-Bold", marginTop: 18, marginBottom: 6, paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: "#1c1c1c" },
  gapBadge: { fontSize: 8, color: "#b91c1c", fontFamily: "Helvetica-Bold" },
  paragraph: { marginBottom: 6, lineHeight: 1.45 },
  bulletRow: { flexDirection: "row", marginBottom: 3 },
  bulletMark: { width: 10 },
  bulletText: { flex: 1, lineHeight: 1.4 },
  hr: { borderBottomWidth: 0.5, borderBottomColor: "#cccccc", marginVertical: 8 },
  mdHeading: { fontFamily: "Helvetica-Bold", fontSize: 11, marginTop: 6, marginBottom: 3 },
  table: { marginVertical: 4, borderWidth: 0.5, borderColor: "#cccccc" },
  tableRow: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#cccccc" },
  tableRowLast: { flexDirection: "row" },
  tableCellHeader: { flex: 1, padding: 4, fontFamily: "Helvetica-Bold", fontSize: 9, backgroundColor: "#f2f2f2", borderRightWidth: 0.5, borderRightColor: "#cccccc" },
  tableCell: { flex: 1, padding: 4, fontSize: 9, borderRightWidth: 0.5, borderRightColor: "#cccccc" },
  claimsHeading: { fontSize: 9.5, fontFamily: "Helvetica-Bold", marginTop: 8, marginBottom: 3, color: "#333333" },
  claimTable: { marginBottom: 8, borderWidth: 0.5, borderColor: "#d8d8d8" },
  claimHeadRow: { flexDirection: "row", backgroundColor: "#f6f6f6", borderBottomWidth: 0.5, borderBottomColor: "#d8d8d8" },
  claimRow: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#eeeeee" },
  claimColText: { flexBasis: "50%", flexGrow: 0, padding: 4, fontSize: 8.5 },
  claimColStatus: { flexBasis: "18%", flexGrow: 0, padding: 4, fontSize: 8.5 },
  claimColEvidence: { flexBasis: "32%", flexGrow: 0, padding: 4, fontSize: 8.5 },
  footer: { position: "absolute", bottom: 24, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: "#888888" },
});

// ─────────────────────────── markdown → pdf nodes ───────────────────────────
// A small, deliberately narrow markdown subset — exactly what
// src/lib/ai/render-templates.ts and the model's body_md ever produce:
// **bold**, "---" rules, "- " bullets, and "| a | b |" tables with a
// "| --- | --- |" separator row. Anything else falls through as a plain
// paragraph, which is always safe.

type MdBlock =
  | { type: "hr" }
  | { type: "bullets"; items: string[] }
  | { type: "table"; rows: string[][] }
  | { type: "para"; text: string };

function isTableRow(line: string): boolean {
  return /^\s*\|.*\|\s*$/.test(line);
}
/** "| --- | :--- | ---: |" style separator rows — one or more pipe-delimited dash/colon groups. */
function isTableSeparatorRow(line: string): boolean {
  return /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(line);
}
function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((c) => c.trim());
}

function parseMarkdown(md: string): MdBlock[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const blocks: MdBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    if (line.trim() === "---") {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    if (isTableRow(line)) {
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i]!)) {
        const raw = lines[i]!;
        if (!isTableSeparatorRow(raw)) {
          rows.push(splitTableRow(raw));
        }
        i += 1;
      }
      if (rows.length > 0) blocks.push({ type: "table", rows });
      continue;
    }

    if (/^[-*]\s+/.test(line.trim())) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]!.trim())) {
        items.push(lines[i]!.trim().replace(/^[-*]\s+/, ""));
        i += 1;
      }
      blocks.push({ type: "bullets", items });
      continue;
    }

    // paragraph — accumulate until a blank line or a line starting a new block type
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() !== "" &&
      lines[i]!.trim() !== "---" &&
      !isTableRow(lines[i]!) &&
      !/^[-*]\s+/.test(lines[i]!.trim())
    ) {
      paraLines.push(lines[i]!.trim());
      i += 1;
    }
    blocks.push({ type: "para", text: paraLines.join(" ") });
  }
  return blocks;
}

/** Splits "some **bold** text" into alternating plain/bold Text spans. */
function renderInline(text: string, keyPrefix: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter((p) => p.length > 0);
  return parts.map((part, idx) => {
    const boldMatch = /^\*\*([^*]+)\*\*$/.exec(part);
    if (boldMatch) {
      return (
        <Text key={`${keyPrefix}-${idx}`} style={{ fontFamily: "Helvetica-Bold" }}>
          {boldMatch[1]}
        </Text>
      );
    }
    return <Text key={`${keyPrefix}-${idx}`}>{part}</Text>;
  });
}

function renderMarkdownBody(bodyMd: string, keyPrefix: string): React.ReactNode {
  const blocks = parseMarkdown(bodyMd);
  return blocks.map((block, bi) => {
    const key = `${keyPrefix}-b${bi}`;
    if (block.type === "hr") return <View key={key} style={styles.hr} />;
    if (block.type === "bullets") {
      return (
        <View key={key}>
          {block.items.map((item, ii) => (
            <View key={`${key}-${ii}`} style={styles.bulletRow}>
              <Text style={styles.bulletMark}>{"•"}</Text>
              <Text style={styles.bulletText}>{renderInline(item, `${key}-${ii}`)}</Text>
            </View>
          ))}
        </View>
      );
    }
    if (block.type === "table") {
      const [header, ...rest] = block.rows;
      return (
        <View key={key} style={styles.table}>
          {header ? (
            <View style={styles.tableRow}>
              {header.map((c, ci) => (
                <Text key={`${key}-h${ci}`} style={styles.tableCellHeader}>
                  {c}
                </Text>
              ))}
            </View>
          ) : null}
          {rest.map((row, ri) => (
            <View key={`${key}-r${ri}`} style={ri === rest.length - 1 ? styles.tableRowLast : styles.tableRow}>
              {row.map((c, ci) => (
                <Text key={`${key}-r${ri}-c${ci}`} style={styles.tableCell}>
                  {c}
                </Text>
              ))}
            </View>
          ))}
        </View>
      );
    }
    // paragraph — treat a lone bold-only line as a mini heading for readability
    const boldOnly = /^\*\*[^*]+\*\*$/.test(block.text.trim());
    return (
      <Text key={key} style={boldOnly ? styles.mdHeading : styles.paragraph}>
        {renderInline(block.text, key)}
      </Text>
    );
  });
}

// ─────────────────────────────── claims table ───────────────────────────────

function ClaimsTable({ claims, keyPrefix }: { claims: ManualPdfClaim[]; keyPrefix: string }) {
  if (claims.length === 0) return null;
  return (
    <View>
      <Text style={styles.claimsHeading}>Claims in this section</Text>
      <View style={styles.claimTable}>
        <View style={styles.claimHeadRow}>
          <Text style={[styles.claimColText, { fontFamily: "Helvetica-Bold" }]}>Claim</Text>
          <Text style={[styles.claimColStatus, { fontFamily: "Helvetica-Bold" }]}>Status</Text>
          <Text style={[styles.claimColEvidence, { fontFamily: "Helvetica-Bold" }]}>Evidence</Text>
        </View>
        {claims.map((c, ci) => {
          const status = !c.grounded
            ? "Gap — ungrounded"
            : c.requiresEvidence && !c.satisfied
              ? "Requires evidence — not bound"
              : c.requiresEvidence
                ? "Grounded — evidence bound"
                : "Grounded";
          const statusColor = !c.grounded || (c.requiresEvidence && !c.satisfied) ? "#b91c1c" : "#166534";
          return (
            <View key={`${keyPrefix}-${ci}`} style={styles.claimRow}>
              <Text style={styles.claimColText}>
                {c.claimText}
                {!c.grounded && c.gapQuestion ? `\nGap: ${c.gapQuestion}` : ""}
              </Text>
              <Text style={[styles.claimColStatus, { color: statusColor }]}>{status}</Text>
              <Text style={styles.claimColEvidence}>{c.evidenceTitles.length ? c.evidenceTitles.join("; ") : "—"}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ─────────────────────────────── document ───────────────────────────────

function Watermark({ watermark }: { watermark: ManualPdfWatermark | null }) {
  if (!watermark) return null;
  return (
    <>
      <Text style={styles.watermark} fixed>
        {watermark.label}
      </Text>
      {watermark.sublabel ? (
        <Text style={styles.watermarkSub} fixed>
          {watermark.sublabel}
        </Text>
      ) : null}
    </>
  );
}

function ManualDocument({ audience, input }: { audience: ManualAudience; input: ManualPdfInput }) {
  const statusLabel =
    input.status === "certified"
      ? "Certified"
      : input.status === "in_review"
        ? "In review"
        : input.status === "superseded"
          ? "Superseded"
          : input.status === "withdrawn"
            ? "Withdrawn"
            : "Draft";

  return (
    <Document
      title={`${input.agentName} — ${AUDIENCE_LABEL[audience]} manual`}
      author="Glovebox"
      subject={`Agent operating manual, v${input.versionNo}`}
    >
      <Page size="LETTER" style={styles.page} wrap>
        <Watermark watermark={input.watermark} />

        <Text style={styles.coverTitle}>{input.agentName}</Text>
        <Text style={styles.coverSubtitle}>
          {AUDIENCE_LABEL[audience]} manual — {AUDIENCE_SUBTITLE[audience]}
        </Text>

        <View style={styles.coverMetaRow}>
          <Text style={styles.coverMetaLabel}>Firm</Text>
          <Text style={styles.coverMetaValue}>{input.orgName}</Text>
        </View>
        <View style={styles.coverMetaRow}>
          <Text style={styles.coverMetaLabel}>Version</Text>
          <Text style={styles.coverMetaValue}>v{input.versionNo}</Text>
        </View>
        <View style={styles.coverMetaRow}>
          <Text style={styles.coverMetaLabel}>Status</Text>
          <Text style={styles.coverMetaValue}>{statusLabel}</Text>
        </View>
        <View style={styles.coverMetaRow}>
          <Text style={styles.coverMetaLabel}>Risk tier</Text>
          <Text style={styles.coverMetaValue}>Tier {input.tier}</Text>
        </View>
        {input.agentPurpose ? (
          <View style={styles.coverMetaRow}>
            <Text style={styles.coverMetaLabel}>Purpose</Text>
            <Text style={styles.coverMetaValue}>{input.agentPurpose}</Text>
          </View>
        ) : null}
        {input.certifiedAt ? (
          <View style={styles.coverMetaRow}>
            <Text style={styles.coverMetaLabel}>Certified</Text>
            <Text style={styles.coverMetaValue}>
              {format(input.certifiedAt, "MMMM d, yyyy")}{input.certifierName ? ` by ${input.certifierName}` : ""}
            </Text>
          </View>
        ) : null}
        {input.contentHash ? (
          <View style={styles.coverMetaRow}>
            <Text style={styles.coverMetaLabel}>Content hash</Text>
            <Text style={[styles.coverMetaValue, { fontFamily: "Helvetica" }]}>{input.contentHash}</Text>
          </View>
        ) : null}
        {input.reviewDueAt ? (
          <View style={styles.coverMetaRow}>
            <Text style={styles.coverMetaLabel}>Next review due</Text>
            <Text style={styles.coverMetaValue}>{format(input.reviewDueAt, "MMMM d, yyyy")}</Text>
          </View>
        ) : null}

        {input.sections.map((s) => (
          <View key={s.key} wrap={false} minPresenceAhead={40}>
            <Text style={styles.sectionHeading}>
              {s.key} — {s.title}
              {s.completeness === "gap" ? "  " : ""}
              {s.completeness === "gap" ? <Text style={styles.gapBadge}>[GAP — INCOMPLETE]</Text> : null}
            </Text>
            <View>{renderMarkdownBody(s.bodyMd, s.key)}</View>
            <ClaimsTable claims={s.claims} keyPrefix={s.key} />
          </View>
        ))}

        <View style={styles.footer} fixed>
          <Text>Glovebox — {input.orgName} — generated {format(input.generatedAt, "MMM d, yyyy h:mm a")}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export function OwnerManualDocument({ input }: { input: ManualPdfInput }) {
  return <ManualDocument audience="owner" input={input} />;
}
export function StaffManualDocument({ input }: { input: ManualPdfInput }) {
  return <ManualDocument audience="staff" input={input} />;
}
export function ItManualDocument({ input }: { input: ManualPdfInput }) {
  return <ManualDocument audience="it" input={input} />;
}

/** Renders one audience's manual to a PDF byte buffer. */
export async function renderManualPdf(audience: ManualAudience, input: ManualPdfInput): Promise<Buffer> {
  const doc =
    audience === "owner" ? <OwnerManualDocument input={input} /> : audience === "staff" ? <StaffManualDocument input={input} /> : <ItManualDocument input={input} />;
  return renderToBuffer(doc);
}
