/**
 * O8, rendered directly from the manual_versions row (never from body_md —
 * per module spec, the certification record's certifier name/title,
 * statement, timestamp, content hash, and review date are pulled straight
 * from the frozen columns, not parsed out of markdown).
 */

import Link from "next/link";
import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { manualVersions } from "@/db/schema";

export function CertificationRecordCard({
  orgSlug,
  version,
  canCertify,
}: {
  orgSlug: string;
  version: typeof manualVersions.$inferSelect;
  canCertify: boolean;
}) {
  const certifyHref = `/app/${orgSlug}/manuals/${version.id}/certify`;

  if (version.status !== "certified") {
    return (
      <Card id="O8">
        <CardHeader>
          <CardTitle className="text-base">O8 — Certification and attestation record</CardTitle>
          <CardDescription>Rendered from the version record, not model-authored.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p className="text-muted-foreground">
            This version (v{version.versionNo}) has <strong className="text-foreground">not yet been certified</strong>. Certification
            requires an Owner or Admin to pass a precondition checklist, step-up re-authentication, and a typed, signed statement.
          </p>
          {canCertify ? (
            <Button asChild size="sm" className="w-fit">
              <Link href={certifyHref}>Go to certification</Link>
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">Only Owner and Admin roles can certify.</p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card id="O8">
      <CardHeader>
        <CardTitle className="text-base">O8 — Certification and attestation record</CardTitle>
        <CardDescription>Frozen at certification — this record cannot be edited.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <Field label="Certified by" value={`${version.certifierNameSnapshot ?? "—"}${version.certifierTitleSnapshot ? ` — ${version.certifierTitleSnapshot}` : ""}`} />
        <Field label="Certifier email" value={version.certifierEmailSnapshot ?? "—"} />
        <Field label="Certified at" value={version.certifiedAt ? format(version.certifiedAt, "MMMM d, yyyy 'at' h:mm a") : "—"} />
        <Field label="Content hash" value={version.contentHash ?? "—"} mono />
        <Field label="Signature" value={version.certSignature ? `${version.certSignature.slice(0, 32)}…` : "—"} mono />
        <Field label="Next review due" value={version.reviewDueAt ? format(version.reviewDueAt, "MMMM d, yyyy") : "—"} />

        {version.certificationStatement ? (
          <div className="border-t pt-3">
            <p className="mb-1 text-xs font-medium text-muted-foreground">Signed statement</p>
            <p className="rounded-md border bg-muted/40 p-3 text-sm italic">&ldquo;{version.certificationStatement}&rdquo;</p>
          </div>
        ) : null}

        <Button asChild size="sm" variant="outline" className="w-fit">
          <Link href={`/app/${orgSlug}/manuals/${version.id}/acknowledge`}>Acknowledgement coverage</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-dashed pb-1.5 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={mono ? "break-all font-mono text-xs" : "text-right"}>{value}</span>
    </div>
  );
}
