import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export interface AuditFilterValues {
  decision?: string;
  action?: string;
  actor?: string;
  from?: string;
  to?: string;
}

/**
 * A plain server-rendered GET form — no client JS required to filter the
 * audit trail. Submitting re-navigates to /audit with the same query-string
 * shape the page component reads. The decision control is a native <select>
 * (not the shadcn Select) precisely so it participates in a native form
 * submit without a client component.
 */
export function AuditFilters({ orgSlug, values }: { orgSlug: string; values: AuditFilterValues }) {
  return (
    <form
      action={`/app/${orgSlug}/audit`}
      method="get"
      className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-3"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="decision" className="text-xs font-medium text-muted-foreground">
          Decision
        </label>
        <select
          id="decision"
          name="decision"
          defaultValue={values.decision ?? "all"}
          className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
        >
          <option value="all">All</option>
          <option value="allow">Allowed</option>
          <option value="deny">Denied</option>
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="action" className="text-xs font-medium text-muted-foreground">
          Action contains
        </label>
        <Input id="action" name="action" defaultValue={values.action ?? ""} placeholder="e.g. certify" className="w-40" />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="actor" className="text-xs font-medium text-muted-foreground">
          Actor name / email
        </label>
        <Input id="actor" name="actor" defaultValue={values.actor ?? ""} placeholder="e.g. dana@harborvance" className="w-48" />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="from" className="text-xs font-medium text-muted-foreground">
          From
        </label>
        <Input id="from" name="from" type="date" defaultValue={values.from ?? ""} className="w-36" />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="to" className="text-xs font-medium text-muted-foreground">
          To
        </label>
        <Input id="to" name="to" type="date" defaultValue={values.to ?? ""} className="w-36" />
      </div>

      <div className="flex gap-2">
        <Button type="submit" size="sm">
          Filter
        </Button>
        <Button asChild variant="ghost" size="sm">
          <a href={`/app/${orgSlug}/audit`}>Clear</a>
        </Button>
      </div>
    </form>
  );
}
