import { Badge } from "@/components/ui/badge";

export function RiskTierBadge({ tier }: { tier: number }) {
  const variant = tier === 1 ? "destructive" : tier === 2 ? "default" : "secondary";
  return (
    <Badge variant={variant} title={`Risk tier ${tier} of 3 — computed from the five scored factors`}>
      Tier {tier}
    </Badge>
  );
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "secondary",
  certified: "default",
  suspended: "destructive",
  retired: "outline",
};

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  certified: "Certified",
  suspended: "Suspended",
  retired: "Retired",
};

export function AgentStatusBadge({ status }: { status: string }) {
  return <Badge variant={STATUS_VARIANT[status] ?? "outline"}>{STATUS_LABEL[status] ?? status}</Badge>;
}
