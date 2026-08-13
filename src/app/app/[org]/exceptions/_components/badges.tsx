import { formatDistanceToNow, isPast } from "date-fns";
import { Badge } from "@/components/ui/badge";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  open: "outline",
  approved: "default",
  expired: "destructive",
  closed: "secondary",
};

export function ExceptionStatusBadge({ status }: { status: string }) {
  return <Badge variant={STATUS_VARIANT[status] ?? "outline"}>{status}</Badge>;
}

const RISK_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  low: "secondary",
  medium: "outline",
  high: "destructive",
};

export function RiskRatingBadge({ rating }: { rating: string }) {
  return <Badge variant={RISK_VARIANT[rating] ?? "outline"}>{rating}</Badge>;
}

/** yyyy-mm-dd date string -> a countdown, red once past due. */
export function ExpiryLabel({ expiresAt, status }: { expiresAt: string; status: string }) {
  const date = new Date(`${expiresAt}T00:00:00Z`);
  const overdue = isPast(date) && (status === "open" || status === "approved");
  return (
    <span className={overdue ? "text-destructive" : "text-muted-foreground"}>
      {expiresAt} ({formatDistanceToNow(date, { addSuffix: true })})
    </span>
  );
}
