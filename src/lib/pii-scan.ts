/**
 * Deterministic, code-only PII pre-screen. Plan §8 Step 1: "A code-only
 * pre-send scan (SSN, EIN/TIN, bank account/routing, Luhn card) blocks
 * submission if literal sensitive values were typed, naming the field."
 *
 * This NEVER calls a model. Pure regex + checksum arithmetic. It exists to
 * stop a preparer from typing an actual client SSN into a free-text intake
 * field — not to be a general DLP engine.
 */

export type PiiPattern = "ssn" | "ein_tin" | "aba_routing" | "bank_account" | "credit_card";

export interface PiiMatch {
  pattern: PiiPattern;
  label: string;
  /** masked preview, never the raw matched value */
  masked: string;
}

export interface PiiFinding {
  field: string;
  pattern: PiiPattern;
  label: string;
  masked: string;
}

export interface PiiScanResult {
  blocked: boolean;
  findings: PiiFinding[];
}

const PATTERN_LABELS: Record<PiiPattern, string> = {
  ssn: "a Social Security Number",
  ein_tin: "an EIN/TIN",
  aba_routing: "a bank routing number",
  bank_account: "a bank account number",
  credit_card: "a credit card number",
};

function maskDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length <= 4) return "*".repeat(Math.max(0, digits.length - 0));
  return "*".repeat(digits.length - 4) + digits.slice(-4);
}

/** Luhn checksum — true if the digit string is a valid card number candidate. */
function luhnValid(digitsOnly: string): boolean {
  if (digitsOnly.length < 13 || digitsOnly.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = digitsOnly.length - 1; i >= 0; i--) {
    let n = parseInt(digitsOnly[i], 10);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

/** ABA routing number checksum — weighted mod-10 test. */
function abaRoutingValid(nineDigits: string): boolean {
  if (!/^\d{9}$/.test(nineDigits)) return false;
  const d = nineDigits.split("").map((c) => parseInt(c, 10));
  const sum = 3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + 1 * (d[2] + d[5] + d[8]);
  return sum % 10 === 0;
}

/**
 * Scan a single block of free text and return every distinct PII pattern
 * it appears to contain. Order of checks matters only for which label wins
 * when spans overlap (e.g. a 9-digit run could be an EIN or a routing
 * number) — we report every pattern that independently matches.
 */
export function scanTextForPii(text: string): PiiMatch[] {
  if (!text) return [];
  const matches: PiiMatch[] = [];
  const seen = new Set<PiiPattern>();

  const add = (pattern: PiiPattern, raw: string) => {
    if (seen.has(pattern)) return; // one finding per pattern per field is enough to block+name it
    seen.add(pattern);
    matches.push({ pattern, label: PATTERN_LABELS[pattern], masked: maskDigits(raw) });
  };

  // SSN: nnn-nn-nnnn (dashes optional/spaced), excludes obviously-invalid area numbers.
  const ssnRe = /\b(?!000|666|9\d{2})\d{3}[-\s]?(?!00)\d{2}[-\s]?(?!0000)\d{4}\b/g;
  for (const m of text.matchAll(ssnRe)) add("ssn", m[0]);

  // EIN/TIN: nn-nnnnnnn
  const einRe = /\b\d{2}-\d{7}\b/g;
  for (const m of text.matchAll(einRe)) add("ein_tin", m[0]);

  // ABA routing number: labeled context OR a bare checksum-valid 9-digit run.
  const routingLabeledRe = /\b(?:routing|aba)\s*(?:number|no\.?|#)?\s*[:#-]?\s*(\d{9})\b/gi;
  for (const m of text.matchAll(routingLabeledRe)) {
    if (abaRoutingValid(m[1])) add("aba_routing", m[1]);
  }
  const bareNineDigitRe = /\b\d{9}\b/g;
  for (const m of text.matchAll(bareNineDigitRe)) {
    if (abaRoutingValid(m[0])) add("aba_routing", m[0]);
  }

  // Bank account number: labeled context + a 6-17 digit run (no universal checksum exists).
  const acctLabeledRe = /\b(?:account|acct)\s*(?:number|no\.?|#)?\s*[:#-]?\s*(\d{6,17})\b/gi;
  for (const m of text.matchAll(acctLabeledRe)) add("bank_account", m[1]);

  // Credit card: 13-19 digit runs (allowing space/dash separators), Luhn-valid.
  const cardCandidateRe = /\b(?:\d[ -]?){13,19}\b/g;
  for (const m of text.matchAll(cardCandidateRe)) {
    const digits = m[0].replace(/\D/g, "");
    if (luhnValid(digits)) add("credit_card", m[0]);
  }

  return matches;
}

/**
 * Scan a set of named fields (e.g. every free-text field on the intake
 * "Authority and autonomy" step) and return a single blocking decision
 * with the specific field(s) and pattern(s) responsible.
 */
export function scanFieldsForPii(fields: Record<string, string | null | undefined>): PiiScanResult {
  const findings: PiiFinding[] = [];
  for (const [field, value] of Object.entries(fields)) {
    if (!value) continue;
    for (const m of scanTextForPii(value)) {
      findings.push({ field, pattern: m.pattern, label: m.label, masked: m.masked });
    }
  }
  return { blocked: findings.length > 0, findings };
}

/**
 * Recursively flattens every string leaf of an arbitrary JSON-shaped value
 * into a dotted-path field map and scans all of it. This is the FINAL gate
 * — the last thing checked before any payload is sent to the model — and is
 * deliberately independent of any earlier, narrower scan (e.g. the intake
 * wizard's step-3-only client check). A Codex review (2026-08-13) found the
 * per-step scan didn't cover every intake step, agent fields, or evidence
 * titles, and nothing re-scanned the assembled payload before the model
 * call — so a value typed anywhere else could reach Anthropic unchecked.
 * src/app/api/manuals/[id]/generate/route.ts calls this on the full
 * request payload right before the model call.
 */
export function scanValueForPii(value: unknown, pathPrefix = ""): PiiScanResult {
  const fields: Record<string, string> = {};
  flattenStrings(value, pathPrefix, fields);
  return scanFieldsForPii(fields);
}

function flattenStrings(value: unknown, path: string, out: Record<string, string>): void {
  if (value == null) return;
  if (typeof value === "string") {
    if (value) out[path || "value"] = value;
    return;
  }
  if (typeof value === "number" || typeof value === "boolean") return;
  if (Array.isArray(value)) {
    value.forEach((v, i) => flattenStrings(v, path ? `${path}[${i}]` : `[${i}]`, out));
    return;
  }
  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      flattenStrings(v, path ? `${path}.${k}` : k, out);
    }
  }
}
