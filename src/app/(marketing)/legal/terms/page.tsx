import type { Metadata } from "next";
import { LegalDoc } from "@/components/marketing/legal-doc";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms that govern use of Glovebox by accounting firms and their authorized users.",
};

export default function TermsPage() {
  return (
    <LegalDoc title="Terms of service" effective="August 13, 2026">
      <div>
        <p>
          These Terms of Service (&ldquo;Terms&rdquo;) govern access to and use of Glovebox
          (&ldquo;Glovebox,&rdquo; &ldquo;we,&rdquo; &ldquo;us&rdquo;) by your organization
          (&ldquo;Customer,&rdquo; &ldquo;you&rdquo;) and its authorized users. By creating an
          account, accepting a pilot engagement, or otherwise using the service, you agree to these
          Terms on behalf of the organization you represent.
        </p>
      </div>

      <div>
        <h2>1. The service</h2>
        <p>
          Glovebox generates, stores, and helps certify per-agent operating manuals for AI agents
          your organization runs, binds supporting evidence to claims within those manuals by hash,
          maintains a cryptographically chained audit ledger of consequential actions, and produces
          verification bundles that can be checked offline. The specific features available to you
          depend on your plan, described at <code>/pricing</code>.
        </p>
      </div>

      <div>
        <h2>2. Eligibility and accounts</h2>
        <p>
          The service is intended for business use by accounting, tax, and bookkeeping practices and
          similar professional-services organizations, and by individuals evaluating it on such an
          organization&rsquo;s behalf. You must provide accurate account information, keep
          credentials confidential, and are responsible for activity under your organization&rsquo;s
          account, including actions taken by users you invite and roles you grant them.
        </p>
      </div>

      <div>
        <h2>3. Your data and content</h2>
        <p>
          You retain all rights to the intake responses, agent descriptions, evidence files, and any
          other content you submit (&ldquo;Customer Data&rdquo;). You grant us a limited license to
          process Customer Data solely to provide the service, including sending it to subprocessors
          listed at <code>/trust/subprocessors</code> for that purpose. You represent that you have
          the right to submit whatever you submit, and that doing so does not violate a third
          party&rsquo;s rights or an obligation of confidentiality you owe to a client.
        </p>
        <p>
          You are responsible for what you upload as evidence. The service scans intake text fields
          for a defined set of literal sensitive values before submission and blocks them; it does
          not scan uploaded files, and you should not upload files containing client data you are
          not permitted to share with us.
        </p>
      </div>

      <div>
        <h2>4. Certification is a human act</h2>
        <p>
          Certifying a manual version requires a named individual with Owner or Admin authority,
          step-up re-authentication, and an explicit signed statement. Glovebox records that act; it
          does not certify anything itself, does not represent that a certified manual is accurate
          beyond what the certifying individual attests to, and is not a substitute for your
          organization&rsquo;s own professional and legal judgment about its AI governance
          obligations.
        </p>
      </div>

      <div>
        <h2>5. Fees, plans, and data on downgrade</h2>
        <p>
          Fees are described at <code>/pricing</code> and billed in advance for subscription plans,
          or as a one-time fee for the Pilot engagement. Plan limits govern what new records you can
          create going forward; they never cause existing certified versions, evidence, or ledger
          entries to be deleted, hidden, or degraded. If you downgrade or your subscription lapses,
          your existing data remains intact and exportable, though creation of new records may be
          restricted until you resubscribe.
        </p>
      </div>

      <div>
        <h2>6. Acceptable use</h2>
        <p>You agree not to: attempt to bypass role or step-up authentication controls; submit content you do not have the right to submit; use the service to generate manuals for agents you do not operate in order to misrepresent another party&rsquo;s practices; attempt to forge, tamper with, or misrepresent a verification bundle or its hash chain; or interfere with the service&rsquo;s operation or security.</p>
      </div>

      <div>
        <h2>7. Confidentiality</h2>
        <p>
          Each party will protect the other&rsquo;s confidential information with the same degree of
          care it uses for its own confidential information of similar nature, and not less than
          reasonable care, and will use it only to perform under these Terms.
        </p>
      </div>

      <div>
        <h2>8. Disclaimers</h2>
        <p>
          The service is provided &ldquo;as is.&rdquo; We do not warrant that generated content is
          complete, accurate, or sufficient to satisfy any specific regulatory, professional, or
          contractual obligation your organization has. You remain responsible for reviewing,
          editing, and certifying manuals with appropriate professional judgment before relying on
          them.
        </p>
      </div>

      <div>
        <h2>9. Limitation of liability</h2>
        <p>
          To the maximum extent permitted by law, neither party will be liable for indirect,
          incidental, special, or consequential damages, and each party&rsquo;s total liability
          arising out of these Terms will not exceed the fees paid by Customer to Glovebox in the
          twelve months preceding the claim.
        </p>
      </div>

      <div>
        <h2>10. Termination and export</h2>
        <p>
          Either party may terminate for convenience with 30 days&rsquo; written notice, or
          immediately for material breach not cured within 15 days of notice. Before termination
          takes effect, you may export a verification bundle for every certified agent — your
          ability to prove what you certified does not depend on continuing to pay us.
        </p>
      </div>

      <div>
        <h2>11. Changes to these terms</h2>
        <p>
          We may update these Terms from time to time. Material changes will be notified to active
          customers by email before taking effect. Continued use after an update constitutes
          acceptance.
        </p>
      </div>

      <div>
        <h2>12. Governing law</h2>
        <p>These Terms are governed by the laws of the State of Delaware, USA, without regard to conflict-of-laws principles.</p>
      </div>

      <div>
        <h2>13. Contact</h2>
        <p>
          Questions about these Terms: <a href="mailto:legal@glovebox.ai">legal@glovebox.ai</a>.
        </p>
      </div>
    </LegalDoc>
  );
}
