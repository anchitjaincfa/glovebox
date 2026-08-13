/**
 * S7 — the staff signing surface. Renders the statement text (body_md, code-
 * rendered by M3/M5, never model-authored) plus this user's own
 * acknowledgement status and a link into M5's /acknowledge page to sign.
 */

import Link from "next/link";
import { format } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MarkdownBody } from "./MarkdownBody";
import type { SectionView } from "@/lib/manual-view";

export function AcknowledgementCard({
  orgSlug,
  versionId,
  status,
  section,
  myAcknowledgement,
}: {
  orgSlug: string;
  versionId: string;
  status: string;
  section: SectionView;
  myAcknowledgement: { acknowledgedAt: Date } | null;
}) {
  return (
    <Card id="S7">
      <CardHeader>
        <CardTitle className="text-base">S7 — Your acknowledgement</CardTitle>
        <CardDescription>The signing surface for this manual&apos;s Staff/Preparer instructions.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {section.exists ? <MarkdownBody md={section.bodyMd} /> : <p className="text-sm text-muted-foreground">Not yet generated.</p>}

        {status !== "certified" ? (
          <p className="text-sm text-muted-foreground">This version has not been certified yet — there is nothing to sign.</p>
        ) : myAcknowledgement ? (
          <div className="flex items-center gap-2 border-t pt-3 text-sm">
            <Badge variant="default">Acknowledged</Badge>
            <span className="text-muted-foreground">on {format(myAcknowledgement.acknowledgedAt, "MMMM d, yyyy 'at' h:mm a")}</span>
          </div>
        ) : (
          <div className="border-t pt-3">
            <Button asChild size="sm" className="w-fit">
              <Link href={`/app/${orgSlug}/manuals/${versionId}/acknowledge`}>Read and sign</Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
