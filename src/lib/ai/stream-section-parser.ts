/**
 * Best-effort incremental extraction of complete `sections[]` elements out
 * of a partially-streamed JSON document, so the UI can show sections
 * filling in live rather than waiting for the whole structured-output
 * payload to finish. This is a live-preview aid only — the authoritative
 * parse always happens once on the complete final text (see the route
 * handler), so a mis-scan here can never corrupt what gets persisted.
 *
 * Approach: scan raw accumulated text for `"sections":[` (or with the
 * whitespace structured outputs actually emits), then walk a brace/string
 * aware state machine over the array body, yielding substrings for each
 * top-level element that has closed since the last call.
 */

export interface SectionScanState {
  /** Index into the raw text where the sections array body starts (just after '['). */
  arrayBodyStart: number | null;
  /** How many top-level elements have already been yielded. */
  emittedCount: number;
}

export function newSectionScanState(): SectionScanState {
  return { arrayBodyStart: null, emittedCount: 0 };
}

const SECTIONS_KEY_RE = /"sections"\s*:\s*\[/;

/**
 * Scans `text` (the full accumulated stream so far) and returns any newly
 * complete top-level objects in the `sections` array as raw JSON strings,
 * along with the updated state. Never throws — a malformed substring is
 * simply skipped (it will be picked up whole once more text has arrived,
 * or otherwise ignored — this path only feeds a live preview).
 */
export function scanForCompleteSections(text: string, state: SectionScanState): { objects: string[]; state: SectionScanState } {
  let arrayBodyStart = state.arrayBodyStart;
  if (arrayBodyStart === null) {
    const m = SECTIONS_KEY_RE.exec(text);
    if (!m) return { objects: [], state };
    arrayBodyStart = m.index + m[0].length;
  }

  const objects: string[] = [];
  let i = arrayBodyStart;
  let elementIndex = 0;
  const n = text.length;

  while (i < n) {
    // skip whitespace and commas between elements
    while (i < n && /[\s,]/.test(text[i]!)) i++;
    if (i >= n) break;
    if (text[i] === "]") break; // array closed — nothing more to scan
    if (text[i] !== "{") break; // not a well-formed element start yet (partial token) — stop scanning

    const start = i;
    let depth = 0;
    let inString = false;
    let escaped = false;
    let closed = false;
    for (; i < n; i++) {
      const ch = text[i]!;
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
        continue;
      }
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          i++; // consume the closing brace
          closed = true;
          break;
        }
      }
    }

    if (!closed) break; // element not fully streamed yet — stop, wait for more text

    if (elementIndex >= state.emittedCount) {
      objects.push(text.slice(start, i));
    }
    elementIndex++;
  }

  return { objects, state: { arrayBodyStart, emittedCount: Math.max(state.emittedCount, elementIndex) } };
}
