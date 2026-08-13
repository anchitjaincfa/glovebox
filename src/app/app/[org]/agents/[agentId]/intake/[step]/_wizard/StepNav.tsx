"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export function StepNav({
  orgSlug,
  agentId,
  step,
  pending,
  serverError,
  saved,
}: {
  orgSlug: string;
  agentId: string;
  step: number;
  pending: boolean;
  serverError?: string | null;
  saved: boolean;
}) {
  const isLast = step >= 6;
  const isFirst = step <= 1;

  return (
    <div className="mt-6 grid gap-3">
      {serverError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{serverError}</div>
      )}
      <div className="flex items-center justify-between">
        <div>
          {!isFirst && (
            <Button type="button" variant="outline" asChild>
              <Link href={`/app/${orgSlug}/agents/${agentId}/intake/${step - 1}`}>Back</Link>
            </Button>
          )}
        </div>
        <div className="flex items-center gap-3">
          {saved && !pending && <span className="text-xs text-muted-foreground">Saved</span>}
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : isLast ? "Save" : "Save & continue"}
          </Button>
        </div>
      </div>
    </div>
  );
}
