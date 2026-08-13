import type { Metadata } from "next";
import { TrustDocShell } from "@/components/marketing/trust-doc-shell";

export const metadata: Metadata = {
  title: "Architecture & chain of custody",
  description:
    "How canonicalization, hashing, and signing work in Glovebox — and an honest statement that the chain is tamper-evident under our own key custody, not third-party notarization.",
};

export default function ArchitecturePage() {
  return (
    <TrustDocShell
      eyebrow="Trust center"
      title="Architecture & chain of custody"
      description="What actually produces the hash you see next to a certified manual, and — just as important — what that hash does and does not prove."
      updated="the current build"
    >
      <div>
        <h2>The honest claim, stated first</h2>
        <p>
          The chain is tamper-evident under Glovebox&rsquo;s own signing-key custody. It is not
          anchored to a public, third-party transparency log. If Glovebox&rsquo;s signing key were
          compromised, a sufficiently privileged attacker could, in principle, produce a
          self-consistent forged chain. Public transparency-log anchoring — publishing chain heads
          somewhere neither Glovebox nor the customer controls — is a planned future step, not a
          shipped one. We would rather say that plainly than let &ldquo;hash-chained ledger&rdquo;
          imply a stronger guarantee than the system currently provides.
        </p>
      </div>

      <div>
        <h2>What tamper-evident means here</h2>
        <p>
          Within that scope, the guarantee is real: certified content, evidence bindings,
          attestations, and every consequential action are cryptographically linked so that altering
          any past record — quietly, after the fact — either breaks the chain in a way{" "}
          <code>verify.mjs</code> detects, or requires re-signing every event after it with the same
          private key. Nothing about the manual text itself, the evidence hashes, or the audit trail
          can be edited in the database without that edit being detectable by anyone holding the
          bundle.
        </p>
      </div>

      <div>
        <h2>The mechanics</h2>
        <p>Every hash in the system is built from the same small set of primitives, used identically by the server and by the standalone verifier so the same bytes always produce the same hash in both places:</p>
        <pre className="overflow-x-auto rounded-lg border border-border bg-muted/50 p-3 font-mono text-xs text-muted-foreground">
{`canonicalize(obj)      // recursive key sort, no whitespace, UTF-8
content_hash           = sha256hex(canonicalize(versionContent))
payload_hash           = sha256hex(canonicalize(eventPayload))
chain_hash             = sha256hex(prev_hash + "|" + seq + "|" + event_type + "|" + payload_hash)
genesis prev_hash      = "0" × 64
binding_hash           = sha256hex(evidence_sha256 + "|" + version_id + "|" + section_key + "|" + claim_key)
signature              = hmac_sha256_hex(signing_key, chain_hash)`}
        </pre>
        <p>
          Canonicalization guarantees that the same logical content always serializes to the same
          bytes before hashing, regardless of key order or whitespace — otherwise two people
          computing a hash of &ldquo;the same&rdquo; object could get different answers for
          uninteresting reasons. <code>chain_hash</code> incorporates the previous event&rsquo;s
          hash, so every event is bound to everything that came before it, back to a fixed genesis
          value. <code>binding_hash</code> ties one uploaded file&rsquo;s SHA-256 to the exact
          version, section, and claim it was submitted as evidence for, so evidence cannot silently
          migrate to support a different claim than the one it was bound to.
        </p>
      </div>

      <div>
        <h2>What gets chained</h2>
        <p>
          Certifications, evidence bindings, exception approvals, acknowledgements, and every other
          consequential action append a signed, chained event. Those event tables have no update or
          delete code path — the only way to change the record is to add a new event, never to
          rewrite an old one. A certified manual version is immutable; editing it forks a new draft
          with an explicit link back to the version it came from, so the history is additive, never
          overwritten.
        </p>
      </div>

      <div>
        <h2>How you check it yourself</h2>
        <p>
          Every verification bundle ships with <code>verify.mjs</code> — zero dependencies, no
          network access required, and it recomputes every hash in the bundle from the raw content
          and evidence bytes rather than trusting any value stored inside the bundle itself. It
          prints a pass/fail table. You do not need a Glovebox account, and you do not need to trust
          us while you run it — you need the bundle and a JavaScript runtime.
        </p>
      </div>
    </TrustDocShell>
  );
}
