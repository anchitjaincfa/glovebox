import Link from "next/link";
import type { Metadata } from "next";
import { TrustDocShell } from "@/components/marketing/trust-doc-shell";

export const metadata: Metadata = {
  title: "Incident response",
  description:
    "How Glovebox detects, contains, and discloses a security incident affecting customer data — stated in advance, not written after the fact.",
};

export default function IncidentResponsePage() {
  return (
    <TrustDocShell
      eyebrow="Trust center"
      title="Incident response"
      description="This is Glovebox's own procedure as a vendor — how we handle an incident affecting your data. It is separate from the per-agent incident-response section (T8) that appears inside every IT manual we generate for your agents."
      updated="the current build"
    >
      <div>
        <h2>What counts as a security incident</h2>
        <p>
          Unauthorized access to customer data, loss of the signing key used for the audit chain,
          exposure of evidence files outside their intended access controls, or any confirmed
          compromise of the systems that hold your data.
        </p>
      </div>

      <div>
        <h2>Detection</h2>
        <p>
          Every consequential action in the product — certification, evidence binding, role changes,
          failed authentication attempts, exception approvals — is written to an append-only audit
          log with a request ID attached. That log is the first place we look, and it is also what
          you see when the denial-and-explain flow shows you the policy rule that fired.
        </p>
      </div>

      <div>
        <h2>Containment</h2>
        <p>
          Depending on the nature of the incident: revoke and rotate affected credentials, revoke
          active sessions for affected accounts, rotate the signing key (existing signed events keep
          the key id they were signed under, so historical verification is unaffected), and disable
          the affected code path or integration.
        </p>
      </div>

      <div>
        <h2>Notification</h2>
        <p>
          We notify affected firms without undue delay once an incident involving their data is
          confirmed, and in any case aim to do so within 72 hours of that confirmation. Notification
          includes what we know at the time, what we do not yet know, what we have done to contain
          it, and what you should do, if anything. We do not wait for a complete investigation before
          telling you something is wrong.
        </p>
      </div>

      <div>
        <h2>Severity and escalation</h2>
        <p>
          Any suspected incident is escalated immediately to whoever holds the signing key and
          production access — at this stage of the company, that is a small, named group, not a
          rotating on-call queue, which means there is nowhere for an incident to sit unassigned.
        </p>
      </div>

      <div>
        <h2>Post-incident</h2>
        <p>
          After containment and notification, we document what happened, why, and what changed to
          prevent recurrence, and share that summary with affected customers on request.
        </p>
      </div>

      <div>
        <h2>Reporting a concern</h2>
        <p>
          If you believe you have found a security issue, email{" "}
          <a href="mailto:security@glovebox.ai">security@glovebox.ai</a>. We will acknowledge receipt
          and take it seriously regardless of how it was found.
        </p>
      </div>

      <div>
        <h2>See also</h2>
        <p>
          <Link href="/trust/architecture">Architecture &amp; chain of custody</Link> for how the
          signing key relates to the audit chain, and{" "}
          <Link href="/trust/security-questionnaire">the security questionnaire</Link> for how this
          fits into a broader IT review.
        </p>
      </div>
    </TrustDocShell>
  );
}
