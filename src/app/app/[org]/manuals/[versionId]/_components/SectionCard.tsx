import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MarkdownBody } from "./MarkdownBody";
import { CompletenessBadge, ClaimBadge, HumanEditedBadge } from "./badges";
import type { SectionView } from "@/lib/manual-view";

export function SectionCard({
  orgSlug,
  versionId,
  section,
  canEdit,
}: {
  orgSlug: string;
  versionId: string;
  section: SectionView;
  canEdit: boolean;
}) {
  const { spec } = section;

  return (
    <Card id={spec.key}>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div>
          <CardTitle className="text-base">
            {spec.key} — {spec.title}
          </CardTitle>
          <CardDescription>{spec.purpose}</CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!section.isRequired ? <span className="text-xs text-muted-foreground">not required at this tier</span> : null}
          <HumanEditedBadge editedAtIso={section.humanEditedAtIso} />
          <CompletenessBadge completeness={section.completeness} />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!section.exists ? (
          <p className="rounded-md border border-dashed p-4 text-sm italic text-muted-foreground">
            Not yet generated — this section will appear once the manual is generated (or regenerated).
          </p>
        ) : (
          <MarkdownBody md={section.bodyMd} />
        )}

        {section.claims.length > 0 ? (
          <div className="flex flex-col gap-1.5 border-t pt-3">
            {section.claims.map((c) => (
              <div key={c.key} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className={c.grounded ? "text-foreground" : "font-medium text-destructive"}>{c.text}</span>
                <div className="flex items-center gap-2">
                  <ClaimBadge grounded={c.grounded} requiresEvidence={c.requiresEvidence} satisfied={c.satisfied} />
                  {c.requiresEvidence ? (
                    <Link href={`/app/${orgSlug}/manuals/${versionId}/evidence`} className="text-xs text-primary hover:underline">
                      view evidence
                    </Link>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {canEdit && section.exists ? (
          <div className="border-t pt-3">
            <Button asChild size="sm" variant="outline">
              <Link href={`/app/${orgSlug}/manuals/${versionId}/edit/${spec.key}`}>Edit section</Link>
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
