/**
 * Canonical JSON serialization — RFC 8785-style: recursive key sort, no
 * insignificant whitespace, UTF-8. This is the ONE implementation used by
 * both the server and the standalone verify.mjs shipped in every bundle.
 * The same bytes must hash the same way in both places — that is the whole
 * point of a verifiable chain. Do not reimplement this anywhere else.
 *
 * verify.mjs (src/lib/verify/verify.mjs.template) inlines a copy of this
 * exact algorithm in plain Node.js with zero dependencies — if you change
 * the algorithm here, update that copy too, or bundles signed under the
 * old algorithm will fail to verify.
 */

export function canonicalize(value: unknown): string {
  return stringify(value);
}

function stringify(value: unknown): string {
  if (value === null || value === undefined) return "null";

  const t = typeof value;

  if (t === "number") {
    if (!Number.isFinite(value as number)) {
      throw new Error("canonicalize: cannot serialize non-finite number");
    }
    return JSON.stringify(value);
  }

  if (t === "boolean" || t === "string") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return "[" + value.map((v) => stringify(v)).join(",") + "]";
  }

  if (t === "object") {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    const parts = keys
      .filter((k) => obj[k] !== undefined)
      .map((k) => JSON.stringify(k) + ":" + stringify(obj[k]));
    return "{" + parts.join(",") + "}";
  }

  throw new Error(`canonicalize: unsupported type ${t}`);
}
