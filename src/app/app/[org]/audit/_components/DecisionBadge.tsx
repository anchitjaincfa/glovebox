import { Badge } from "@/components/ui/badge";

/** Prominent allow/deny badge — the audit trail's single most important glyph. */
export function DecisionBadge({ decision, className }: { decision: "allow" | "deny"; className?: string }) {
  return (
    <Badge
      variant={decision === "deny" ? "destructive" : "default"}
      className={className}
      title={decision === "deny" ? "This action was denied by policy" : "This action was allowed by policy"}
    >
      {decision === "deny" ? "Denied" : "Allowed"}
    </Badge>
  );
}
