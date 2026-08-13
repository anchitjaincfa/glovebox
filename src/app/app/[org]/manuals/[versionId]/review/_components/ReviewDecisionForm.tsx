"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { decideReviewAction } from "../actions";

export function ReviewDecisionForm({ orgSlug, versionId, assignmentId }: { orgSlug: string; versionId: string; assignmentId: string }) {
  const router = useRouter();
  const [comment, setComment] = useState("");
  const [pending, startTransition] = useTransition();

  function decide(decision: "approved" | "changes_requested") {
    startTransition(async () => {
      const res = await decideReviewAction(orgSlug, versionId, assignmentId, decision, comment);
      if (!res.ok) {
        toast.error(res.error ?? "Could not record decision.");
        return;
      }
      toast.success(decision === "approved" ? "Approved." : "Changes requested.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Optional comment…" rows={2} />
      <div className="flex gap-2">
        <Button size="sm" onClick={() => decide("approved")} disabled={pending}>
          Approve
        </Button>
        <Button size="sm" variant="outline" onClick={() => decide("changes_requested")} disabled={pending}>
          Request changes
        </Button>
      </div>
    </div>
  );
}
