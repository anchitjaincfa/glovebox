"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { retireAgentAction } from "../actions";

export function RetireAgentButton({ orgSlug, agentId }: { orgSlug: string; agentId: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted-foreground">
        Retiring marks this agent as no longer in use. Its manual and evidence stay intact for the record.
      </p>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        className="w-fit"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Retire this agent? This can be seen in the audit trail and does not delete anything.")) return;
          setError(null);
          startTransition(async () => {
            const result = await retireAgentAction(orgSlug, agentId);
            if (!result.ok) {
              setError(result.error ?? "Could not retire this agent.");
              return;
            }
            router.refresh();
          });
        }}
      >
        {pending ? "Retiring…" : "Retire agent"}
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
