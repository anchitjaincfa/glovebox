import { formatDistanceToNow } from "date-fns";
import { Badge } from "@/components/ui/badge";

export function CompletenessBadge({ completeness }: { completeness: "complete" | "gap" | "na" }) {
  if (completeness === "na") return <Badge variant="secondary">N/A</Badge>;
  if (completeness === "complete") return <Badge variant="default">Complete</Badge>;
  return <Badge variant="destructive">Gap</Badge>;
}

export function ClaimBadge({ grounded, requiresEvidence, satisfied }: { grounded: boolean; requiresEvidence: boolean; satisfied: boolean }) {
  if (!grounded) return <Badge variant="destructive">Gap</Badge>;
  if (requiresEvidence && !satisfied) return <Badge variant="outline">Grounded — evidence needed</Badge>;
  return <Badge variant="default">Grounded</Badge>;
}

export function VersionStatusBadge({ status }: { status: string }) {
  const variant = status === "certified" ? "default" : status === "in_review" ? "secondary" : status === "superseded" ? "outline" : status === "withdrawn" ? "destructive" : "secondary";
  return <Badge variant={variant}>{status.replace(/_/g, " ")}</Badge>;
}

export function HumanEditedBadge({ editedAtIso }: { editedAtIso: string | null }) {
  if (!editedAtIso) return null;
  let label = "edited by a human";
  try {
    label = `edited by a human ${formatDistanceToNow(new Date(editedAtIso), { addSuffix: true })}`;
  } catch {
    // keep the fallback label
  }
  return (
    <Badge variant="outline" title={editedAtIso} className="font-normal">
      {label}
    </Badge>
  );
}
