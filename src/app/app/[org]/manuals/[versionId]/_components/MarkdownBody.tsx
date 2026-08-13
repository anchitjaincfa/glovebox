/**
 * A deliberately small markdown -> JSX renderer. The manual's body_md never
 * needs more than paragraphs, bold/inline-code, bullet/numbered lists, and
 * the pipe tables the deterministic render-templates (O1/O3/O4/O8) emit —
 * anything installed beyond what's already in package.json is out of
 * scope, so this is hand-rolled rather than pulling in a markdown library.
 */

import { Fragment } from "react";

function renderInline(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter((p) => p.length > 0);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={`${keyPrefix}-${i}`} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <Fragment key={`${keyPrefix}-${i}`}>{part}</Fragment>;
  });
}

function isTableBlock(lines: string[]): boolean {
  return lines.length >= 2 && lines.every((l) => l.trim().startsWith("|")) && /^\|?[\s:|-]+\|?$/.test(lines[1].trim());
}

function splitRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((c) => c.trim());
}

function renderTable(lines: string[], key: string) {
  const header = splitRow(lines[0]);
  const dataRows = lines.slice(2).map(splitRow);
  return (
    <div key={key} className="my-2 overflow-x-auto rounded-md border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50">
          <tr>
            {header.map((h, i) => (
              <th key={i} className="px-3 py-1.5 text-left font-medium">
                {renderInline(h, `${key}-h${i}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dataRows.map((row, ri) => (
            <tr key={ri} className="border-t">
              {row.map((cell, ci) => (
                <td key={ci} className="px-3 py-1.5 align-top">
                  {renderInline(cell, `${key}-r${ri}c${ci}`)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MarkdownBody({ md, className }: { md: string; className?: string }) {
  const trimmed = md.trim();
  if (!trimmed) {
    return <p className={`text-sm italic text-muted-foreground ${className ?? ""}`}>No content yet.</p>;
  }

  const blocks = trimmed.split(/\n{2,}/);

  return (
    <div className={`flex flex-col gap-2.5 text-sm leading-relaxed ${className ?? ""}`}>
      {blocks.map((block, bi) => {
        const lines = block.split("\n").filter((l) => l.length > 0);
        const key = `b${bi}`;

        if (lines.length === 1 && /^#{1,6}\s+/.test(lines[0])) {
          const m = lines[0].match(/^(#{1,6})\s+(.*)$/)!;
          const level = m[1].length;
          const text = m[2];
          const cls = level <= 2 ? "text-base font-semibold" : "text-sm font-semibold";
          return (
            <div key={key} className={cls}>
              {renderInline(text, key)}
            </div>
          );
        }

        if (isTableBlock(lines)) {
          return renderTable(lines, key);
        }

        if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
          return (
            <ul key={key} className="ml-4 list-disc space-y-1">
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.trim().replace(/^[-*]\s+/, ""), `${key}-${li}`)}</li>
              ))}
            </ul>
          );
        }

        if (lines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
          return (
            <ol key={key} className="ml-4 list-decimal space-y-1">
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.trim().replace(/^\d+\.\s+/, ""), `${key}-${li}`)}</li>
              ))}
            </ol>
          );
        }

        if (lines.every((l) => l.trim() === "---")) {
          return <hr key={key} className="border-border" />;
        }

        return (
          <p key={key}>
            {lines.map((l, li) => (
              <Fragment key={li}>
                {li > 0 ? <br /> : null}
                {renderInline(l, `${key}-${li}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
