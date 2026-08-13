import type { Metadata } from "next";
import { TrustDocShell } from "@/components/marketing/trust-doc-shell";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: "Subprocessors",
  description:
    "The complete list of subprocessors Glovebox uses to run the service — Anthropic, Neon, Vercel, and Resend — stated plainly.",
};

const SUBPROCESSORS = [
  {
    name: "Anthropic",
    purpose: "Draft generation",
    detail:
      "Drafts the three manual audiences from your intake using the Claude API. Data submitted via the API is not used to train Anthropic's models by default.",
    data: "Intake responses, prior section content on edit",
  },
  {
    name: "Neon",
    purpose: "Database",
    detail: "Managed Postgres. Holds every table in the schema — agents, manuals, evidence records, the ledger, audit events.",
    data: "All application data",
  },
  {
    name: "Vercel",
    purpose: "Hosting, file storage, scheduled jobs",
    detail: "Runs the application, stores uploaded evidence files privately via Vercel Blob, and runs scheduled review-reminder jobs.",
    data: "Application traffic, evidence files (encrypted at rest, private, short-lived signed reads only)",
  },
  {
    name: "Resend",
    purpose: "Transactional email",
    detail: "Sends magic-link sign-in emails, step-up re-authentication codes, and acknowledgement requests.",
    data: "Work email addresses, transactional message content",
  },
];

export default function SubprocessorsPage() {
  return (
    <TrustDocShell
      eyebrow="Trust center"
      title="Subprocessors"
      description="Four vendors, named plainly, and what each one actually sees. We do not use undisclosed subprocessors — this list is the complete list."
      updated="the current build"
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vendor</TableHead>
              <TableHead>Purpose</TableHead>
              <TableHead>What it sees</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SUBPROCESSORS.map((s) => (
              <TableRow key={s.name}>
                <TableCell className="font-medium text-foreground">{s.name}</TableCell>
                <TableCell className="text-muted-foreground">{s.purpose}</TableCell>
                <TableCell className="text-muted-foreground">{s.data}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-4">
        {SUBPROCESSORS.map((s) => (
          <div key={s.name}>
            <h2>{s.name}</h2>
            <p>{s.detail}</p>
          </div>
        ))}
      </div>

      <div>
        <h2>Adding a subprocessor</h2>
        <p>
          If we ever add a subprocessor that touches customer data, this page is updated first, and
          the change is announced to active customers by email before it takes effect for their
          data.
        </p>
      </div>
    </TrustDocShell>
  );
}
