"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ExceptionActions({
  orgSlug,
  exceptionId,
  status,
  canApprove,
  canClose,
}: {
  orgSlug: string;
  exceptionId: string;
  status: string;
  canApprove: boolean;
  canClose: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busyAction, setBusyAction] = useState<"approve" | "close" | null>(null);

  function run(action: "approve" | "close") {
    setBusyAction(action);
    startTransition(async () => {
      const body: Record<string, unknown> = { orgSlug, action };
      if (action === "close") body.closureNote = window.prompt("Closure note (optional):") ?? undefined;
      const res = await fetch(`/api/exceptions/${exceptionId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? `Could not ${action} exception.`);
        setBusyAction(null);
        return;
      }
      toast.success(action === "approve" ? "Exception approved." : "Exception closed.");
      router.refresh();
    });
  }

  return (
    <div className="flex justify-end gap-2">
      {canApprove && status === "open" ? (
        <Button size="sm" variant="outline" disabled={isPending} onClick={() => run("approve")}>
          {isPending && busyAction === "approve" ? "Approving…" : "Approve"}
        </Button>
      ) : null}
      {canClose && status !== "closed" ? (
        <Button size="sm" variant="ghost" disabled={isPending} onClick={() => run("close")}>
          {isPending && busyAction === "close" ? "Closing…" : "Close"}
        </Button>
      ) : null}
    </div>
  );
}
