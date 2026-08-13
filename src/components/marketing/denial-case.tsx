import { ShieldAlert, FileWarning, ListChecks } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function DenialCase() {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="grid gap-0 sm:grid-cols-[1.1fr_1fr]">
        <div className="flex flex-col justify-center gap-4 p-6 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <ShieldAlert className="size-4" />
            What happens when someone without authority tries to certify
          </div>
          <p className="text-pretty text-foreground">
            In the seeded demo, you sign in as Tom Okafor — a Viewer, the lowest-privileged seat at
            Harbor &amp; Vance CPAs. Try to certify a manual from that seat and the server refuses:
            a real <code className="rounded bg-muted px-1 py-0.5 text-sm">403</code>, a real request
            ID, and a page that shows the exact policy rule that produced the denial.
          </p>
          <p className="text-sm text-muted-foreground">
            Only Owner and Admin can certify, and only after step-up re-authentication. That refusal
            is not a UI guardrail — it is enforced server-side and it is itself an audited event, in
            the org&rsquo;s own ledger, with the acting identity attached.
          </p>
          <div>
            <Button asChild size="sm">
              <Link href="/demo">Try the denial in the live demo</Link>
            </Button>
          </div>
        </div>
        <div className="flex flex-col justify-center gap-3 border-t border-border bg-muted/40 p-6 font-mono text-xs sm:border-t-0 sm:border-l sm:p-8">
          <div className="flex items-center gap-2 text-muted-foreground">
            <FileWarning className="size-3.5" />
            POST /app/harbor-vance/.../certify
          </div>
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-destructive">
            403 Forbidden
            <div className="mt-1 text-destructive/80">
              role &quot;viewer&quot; cannot certify — requires owner or admin
            </div>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <ListChecks className="size-3.5" />
            logged to audit_events, request_id attached
          </div>
          <div className="text-muted-foreground/70">
            → /audit/request/[id] shows the policy rule that fired
          </div>
        </div>
      </div>
    </div>
  );
}
