/**
 * The exact source text of verify.mjs, shipped inside every verification
 * bundle. Zero dependencies, zero network access — only Node's built-in
 * `fs`, `path`, and `crypto` modules. Run it as `node verify.mjs` from
 * inside the unzipped bundle directory.
 *
 * The canonicalization algorithm below (`canonicalize`) is a hand-inlined
 * copy of src/lib/crypto/canonical.ts's algorithm — recursive key sort, no
 * insignificant whitespace, UTF-8 — because this script cannot import from
 * the app. If canonical.ts's algorithm ever changes, this copy MUST change
 * with it byte-for-byte, or bundles will fail to self-verify.
 *
 * IMPORTANT for maintainers: this string is plain JavaScript, deliberately
 * written with no backticks and no `${...}` sequences of its own, so it can
 * live inside a TypeScript template literal without escaping games.
 */

export const VERIFY_MJS_SOURCE = `#!/usr/bin/env node
'use strict';

/*
 * Glovebox verification bundle checker.
 * Zero dependencies. Zero network access. Run: node verify.mjs
 *
 * What this proves, and what it does not:
 *  - It proves every file in this bundle has the exact bytes recorded in
 *    manifest.json at export time (nothing was swapped after export).
 *  - It proves manual.json's content, canonicalized the same way the
 *    server does, hashes to the content hash that was signed at
 *    certification.
 *  - It proves every ledger entry in chain.json is internally consistent
 *    (its chain_hash really does derive from its own prev_hash, seq,
 *    event_type, and payload).
 *  - It CANNOT independently verify the HMAC signatures on those ledger
 *    entries — that requires Glovebox's private signing key, which never
 *    leaves Glovebox's servers. The chain is tamper-evident under
 *    Glovebox's own key custody, not third-party notarization. Signature
 *    lines below are reported as "present, not offline-verifiable" — that
 *    is intentional, not a bug in this script.
 */

import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const CWD = process.cwd();

function readJson(name) {
  const p = path.join(CWD, name);
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch (err) {
    return null;
  }
}

function sha256HexOfFile(name) {
  const p = path.join(CWD, name);
  if (!existsSync(p)) return null;
  const bytes = readFileSync(p);
  return createHash('sha256').update(bytes).digest('hex');
}

function sha256Hex(str) {
  return createHash('sha256').update(str, 'utf8').digest('hex');
}

/* ---------- canonicalize(): byte-for-byte port of src/lib/crypto/canonical.ts ---------- */

function canonicalize(value) {
  return stringify(value);
}

function stringify(value) {
  if (value === null || value === undefined) return 'null';

  const t = typeof value;

  if (t === 'number') {
    if (!Number.isFinite(value)) throw new Error('canonicalize: cannot serialize non-finite number');
    return JSON.stringify(value);
  }

  if (t === 'boolean' || t === 'string') {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return '[' + value.map((v) => stringify(v)).join(',') + ']';
  }

  if (t === 'object') {
    const keys = Object.keys(value).sort();
    const parts = keys.filter((k) => value[k] !== undefined).map((k) => JSON.stringify(k) + ':' + stringify(value[k]));
    return '{' + parts.join(',') + '}';
  }

  throw new Error('canonicalize: unsupported type ' + t);
}

function canonicalHash(value) {
  return sha256Hex(canonicalize(value));
}

/* chain_hash = sha256hex(prev_hash | seq | event_type | payload_hash) — locked spec */
function chainHashOf(prevHash, seq, eventType, payloadHash) {
  return sha256Hex(prevHash + '|' + seq + '|' + eventType + '|' + payloadHash);
}

/* ---------- reporting ---------- */

const rows = [];
let failures = 0;

function report(status, label, detail) {
  rows.push({ status, label, detail: detail || '' });
  if (status === 'FAIL') failures += 1;
}

function pad(str, len) {
  str = String(str);
  return str.length >= len ? str : str + ' '.repeat(len - str.length);
}

console.log('Glovebox bundle verification');
console.log('cwd: ' + CWD);
console.log('');

/* 1. manifest.json */
const manifest = readJson('manifest.json');
if (!manifest) {
  console.error('FAIL  manifest.json is missing or is not valid JSON. Cannot verify this bundle.');
  process.exit(1);
}
report('PASS', 'manifest.json', 'parsed ' + (Array.isArray(manifest.files) ? manifest.files.length : 0) + ' file entries');

/* 2. every listed file's sha256 matches the manifest */
const files = Array.isArray(manifest.files) ? manifest.files : [];
for (const entry of files) {
  const actual = sha256HexOfFile(entry.name);
  if (actual === null) {
    report('FAIL', entry.name, 'file listed in manifest.json is missing from the bundle');
    continue;
  }
  if (actual !== entry.sha256) {
    report('FAIL', entry.name, 'sha256 mismatch — expected ' + entry.sha256 + ', got ' + actual);
    continue;
  }
  if (entry.placeholder) {
    report(
      'WARN',
      entry.name,
      'sha256 matches the manifest, but this is a labeled PLACEHOLDER file — the original evidence bytes ' +
        '(sha256 ' + (entry.evidenceSha256 || 'unknown') + ') were not available at export time and are not verified by this bundle.'
    );
  } else {
    report('PASS', entry.name, 'sha256 matches manifest');
  }
}

/* 2b. flag any file physically present in the bundle directory that the manifest never mentions */
try {
  const manifestNames = new Set(files.map((f) => f.name).concat(['manifest.json']));
  const walk = (dir, prefix) => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      const rel = prefix ? prefix + '/' + entry : entry;
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full, rel);
      } else if (!manifestNames.has(rel)) {
        report('WARN', rel, 'present in the bundle but not listed in manifest.json — not covered by this verification');
      }
    }
  };
  walk(CWD, '');
} catch (err) {
  // best-effort only
}

/* 3. manual.json canonical content hash */
const manualJsonRaw = existsSync(path.join(CWD, 'manual.json')) ? readFileSync(path.join(CWD, 'manual.json'), 'utf8') : null;
if (manualJsonRaw === null) {
  report('FAIL', 'manual.json content hash', 'manual.json is missing');
} else if (!manifest.contentHash) {
  report('WARN', 'manual.json content hash', 'this version has no frozen content hash yet (not certified) — nothing to check against');
} else {
  try {
    const parsed = JSON.parse(manualJsonRaw);
    const recomputed = canonicalHash(parsed);
    if (recomputed === manifest.contentHash) {
      report('PASS', 'manual.json content hash', 'canonical hash matches manifest.contentHash (' + recomputed.slice(0, 16) + '…)');
    } else {
      report('FAIL', 'manual.json content hash', 'expected ' + manifest.contentHash + ', recomputed ' + recomputed);
    }
  } catch (err) {
    report('FAIL', 'manual.json content hash', 'manual.json did not parse as JSON: ' + err.message);
  }
}

/* 4. chain.json — recompute payload_hash and chain_hash per ledger entry */
const chain = readJson('chain.json');
if (!chain) {
  report('WARN', 'chain.json', 'missing or not valid JSON — ledger entries were not checked');
} else {
  const entries = Array.isArray(chain.entries) ? chain.entries : [];
  if (entries.length === 0) {
    report('WARN', 'chain.json entries', 'no ledger entries recorded for this version/manual');
  }
  for (const e of entries) {
    const label = 'chain seq ' + e.seq + ' (' + e.eventType + ')';
    let recomputedPayloadHash;
    try {
      recomputedPayloadHash = canonicalHash(e.payload);
    } catch (err) {
      report('FAIL', label, 'payload failed to canonicalize: ' + err.message);
      continue;
    }
    if (recomputedPayloadHash !== e.payloadHash) {
      report('FAIL', label, 'payload_hash mismatch — the recorded payload does not match its own hash');
      continue;
    }
    const recomputedChainHash = chainHashOf(e.prevHash, e.seq, e.eventType, recomputedPayloadHash);
    if (recomputedChainHash !== e.chainHash) {
      report('FAIL', label, 'chain_hash does not recompute from (prev_hash, seq, event_type, payload_hash)');
      continue;
    }
    report('PASS', label, 'payload_hash and chain_hash both recompute correctly');
    report(
      'INFO',
      label + ' signature',
      'signature present (key ' + e.signingKeyId + ') — not independently verifiable offline; ' +
        'this script has no access to Glovebox\\'s private signing key by design'
    );
  }

  if (manifest.chainHeadSeq != null) {
    report('INFO', 'chain head at export', 'org ledger was at seq ' + manifest.chainHeadSeq + ', hash ' + (manifest.chainHeadHash || '').slice(0, 16) + '… — this bundle includes only the entries for this version/manual, not the full organization ledger');
  }
}

/* ---------- print table ---------- */

console.log('');
console.log(pad('STATUS', 6) + '  ' + pad('ITEM', 42) + '  DETAIL');
console.log('-'.repeat(100));
for (const r of rows) {
  console.log(pad(r.status, 6) + '  ' + pad(r.label, 42) + '  ' + r.detail);
}
console.log('');
console.log(rows.length + ' checks run, ' + failures + ' failed.');

if (failures > 0) {
  console.log('');
  console.log('RESULT: FAIL — this bundle did not verify cleanly. Do not treat it as authentic.');
  process.exitCode = 1;
} else {
  console.log('');
  console.log('RESULT: PASS — every hash in this bundle recomputes correctly from its raw content.');
  process.exitCode = 0;
}
`;
