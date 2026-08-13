import type { Metadata } from "next";
import { LegalDoc } from "@/components/marketing/legal-doc";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Glovebox collects, uses, and protects personal and firm data.",
};

export default function PrivacyPage() {
  return (
    <LegalDoc title="Privacy policy" effective="August 13, 2026">
      <div>
        <p>
          This policy describes how Glovebox handles personal data belonging to the people who use
          the service on behalf of a customer organization, and firm data submitted to describe and
          document AI agents. For terms governing use of the service generally, see{" "}
          <a href="/legal/terms">Terms of service</a>.
        </p>
      </div>

      <div>
        <h2>1. What we collect</h2>
        <ul>
          <li><strong>Account data:</strong> name, work email, organization, and role.</li>
          <li><strong>Authentication data:</strong> magic-link sign-in events and step-up re-authentication codes and their outcomes.</li>
          <li><strong>Content you submit:</strong> intake responses describing agents, evidence files you upload, comments, and exception requests.</li>
          <li><strong>Usage and audit data:</strong> every consequential action taken in the product, with a timestamp, the acting identity, and a request ID.</li>
          <li><strong>Technical data:</strong> IP address and basic device/browser information collected for security and abuse prevention.</li>
        </ul>
      </div>

      <div>
        <h2>2. How we use it</h2>
        <ul>
          <li>To provide the service: generate manuals, bind evidence, run certification and step-up authentication, maintain the audit ledger, and produce verification bundles.</li>
          <li>To operate the business: billing, support, and responding to your requests.</li>
          <li>To secure the service: detecting and responding to unauthorized access or misuse.</li>
          <li>To communicate with you: acknowledgement requests, review-due reminders, and service or security notices.</li>
        </ul>
        <p>We do not sell personal data, and we do not use Customer Data to train models.</p>
      </div>

      <div>
        <h2>3. Who we share it with</h2>
        <p>
          Only the subprocessors named at <a href="/trust/subprocessors">/trust/subprocessors</a> —
          Anthropic (draft generation), Neon (database), Vercel (hosting and file storage), and
          Resend (transactional email) — each processing only what its function requires, and any
          party you explicitly direct us to share a verification bundle with (for example, a client
          or a peer reviewer). We disclose data if required by law, and will notify you first unless
          legally prohibited from doing so.
        </p>
      </div>

      <div>
        <h2>4. Retention</h2>
        <p>
          Account data is retained while your account is active. Certified manual content, evidence
          bindings, attestations, and ledger events are retained for the life of the account by
          design — they are meant to be an immutable historical record, not data we can quietly
          prune. On account closure, we retain a minimal record as required for legal and accounting
          purposes and delete the rest on request.
        </p>
      </div>

      <div>
        <h2>5. Your rights</h2>
        <p>
          Depending on where you are located, you may have rights to access, correct, export, or
          request deletion of your personal data. Account-level personal data (your name, email,
          role) can be corrected or deleted on request. Certified content and ledger entries that
          exist as an evidentiary record of a certification your organization made are retained per
          Section 4 even if you personally leave the organization, because the certification belongs
          to the organization, not to you individually. Contact{" "}
          <a href="mailto:privacy@glovebox.ai">privacy@glovebox.ai</a> to exercise these rights.
        </p>
      </div>

      <div>
        <h2>6. Security</h2>
        <p>
          TLS in transit; encryption at rest via our managed database and storage providers; private,
          signed-URL access to evidence files; role-based access control; and step-up
          re-authentication for certification. Full detail at{" "}
          <a href="/security">the trust center</a>.
        </p>
      </div>

      <div>
        <h2>7. International data transfer</h2>
        <p>
          Our infrastructure is US-hosted for this deployment. If you access the service from outside
          the US, your data will be transferred to and processed in the US.
        </p>
      </div>

      <div>
        <h2>8. Children</h2>
        <p>The service is not directed at children and is not intended for use by anyone under 18.</p>
      </div>

      <div>
        <h2>9. Changes to this policy</h2>
        <p>
          We may update this policy from time to time. Material changes will be notified to active
          customers by email before taking effect.
        </p>
      </div>

      <div>
        <h2>10. Contact</h2>
        <p>
          Questions about this policy or a request concerning your personal data:{" "}
          <a href="mailto:privacy@glovebox.ai">privacy@glovebox.ai</a>.
        </p>
      </div>
    </LegalDoc>
  );
}
