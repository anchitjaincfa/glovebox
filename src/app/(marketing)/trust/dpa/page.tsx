import Link from "next/link";
import type { Metadata } from "next";
import { TrustDocShell } from "@/components/marketing/trust-doc-shell";

export const metadata: Metadata = {
  title: "DPA summary",
  description:
    "A plain-English summary of the Data Processing Agreement covering how Glovebox processes accounting-firm data on your behalf.",
};

export default function DpaPage() {
  return (
    <TrustDocShell
      eyebrow="Trust center"
      title="DPA summary"
      description="A plain-English summary of the terms that govern Glovebox processing your firm's data. It is a summary, not the executed agreement — a full DPA is provided and countersigned as part of onboarding for Trial, Pilot, and paid plans."
      updated="the current build"
    >
      <div>
        <h2>Roles</h2>
        <p>
          Your firm is the data controller for any client or engagement information you choose to
          describe or upload. Glovebox is a data processor, acting only on your firm&rsquo;s
          instructions and only for the purpose of generating, storing, and verifying your agents&rsquo;
          manuals and the evidence bound to them.
        </p>
      </div>

      <div>
        <h2>What we actually process</h2>
        <p>The product is designed to need the shape of your data, not the data itself:</p>
        <ul>
          <li>Intake answers describing an agent — its purpose, systems, data classes it touches, owners, and vendors.</li>
          <li>Evidence files you choose to upload — policy documents, vendor DPAs, screenshots, test records.</li>
          <li>Account and membership data — names, work emails, roles, and step-up authentication events.</li>
          <li>Usage and audit metadata — every consequential action, timestamped and attributed.</li>
        </ul>
        <p>
          A code-only scan blocks intake submission if literal SSNs, EIN/TINs, bank account or
          routing numbers, or card numbers are typed into an intake field, and names the offending
          field. That control does not extend to arbitrary uploaded evidence files, so your firm
          remains responsible for what it chooses to attach as evidence.
        </p>
      </div>

      <div>
        <h2>Sub-processing</h2>
        <p>
          We use a short, named list of subprocessors to run the service — see the full{" "}
          <Link href="/trust/subprocessors">subprocessor list</Link>. We do not add a new
          subprocessor that handles customer data without updating that page.
        </p>
      </div>

      <div>
        <h2>Model training</h2>
        <p>
          Draft generation is performed by Anthropic&rsquo;s API. Data submitted to Anthropic through
          its API is not used to train Anthropic&rsquo;s models by default. We do not separately
          train or fine-tune a model on your firm&rsquo;s data.
        </p>
      </div>

      <div>
        <h2>Security measures</h2>
        <p>
          Data in transit is encrypted with TLS. Data at rest sits in a dedicated schema in our
          managed Postgres provider. File evidence is stored in private object storage with
          short-lived signed reads, never a public URL. Access is governed by the role table on the{" "}
          <Link href="/security">security overview</Link>, and certification specifically requires
          step-up re-authentication regardless of role.
        </p>
      </div>

      <div>
        <h2>Retention & deletion</h2>
        <p>
          Certified manual versions, evidence bindings, attestations, and audit events are retained
          for the life of your account because they are, by design, an immutable record — that is
          the point of the product. On account termination, your firm can export a full verification
          bundle for every certified agent before deletion. Deletion requests for account data are
          handled on request; contact us to initiate one.
        </p>
      </div>

      <div>
        <h2>Location</h2>
        <p>
          Infrastructure runs on Vercel and Neon Postgres, both US-hosted for this deployment. We do
          not currently offer regional data residency options.
        </p>
      </div>

      <div>
        <h2>Full agreement</h2>
        <p>
          This page is a summary for evaluation purposes. The binding Data Processing Agreement is
          provided in writing and countersigned before any Trial, Pilot, or paid engagement begins —
          ask for it at <a href="mailto:pilot@glovebox.ai">pilot@glovebox.ai</a>.
        </p>
      </div>
    </TrustDocShell>
  );
}
