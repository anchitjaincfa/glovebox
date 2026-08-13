/**
 * Pure string helpers shared by the manual reader/editor (M4). No React, no
 * DB — safe to import from server-only lib code and from client components
 * alike.
 *
 * "edited by a human" marker: version_sections has no dedicated
 * boolean/timestamp column for this, so it's stored as an HTML-comment
 * prefix on body_md (invisible in rendered markdown, easy to detect and
 * strip). Anywhere body_md is displayed, strip it first and show a badge
 * instead — never let the raw comment leak into rendered output.
 */

const HUMAN_EDIT_MARKER_RE = /^<!--\s*human-edited:\s*([^>]+?)\s*-->\s*\n*/;

export interface StrippedBody {
  body: string;
  editedAtIso: string | null;
}

/** Removes a leading `<!-- human-edited: <iso> -->` marker, if present. */
export function stripHumanEditedMarker(bodyMd: string): StrippedBody {
  const m = bodyMd.match(HUMAN_EDIT_MARKER_RE);
  if (!m) return { body: bodyMd, editedAtIso: null };
  return { body: bodyMd.slice(m[0].length), editedAtIso: m[1] ?? null };
}

/** Strips any existing marker, then re-prefixes with a fresh one dated `when`. */
export function withHumanEditedMarker(bodyMd: string, when: Date = new Date()): string {
  const { body } = stripHumanEditedMarker(bodyMd);
  return `<!-- human-edited: ${when.toISOString()} -->\n\n${body}`;
}
