"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ReviewAudienceScope } from "@/lib/review";
import { assignReviewerAction } from "../actions";

const SCOPES: ReviewAudienceScope[] = ["all", "owner", "staff", "it"];

export function AssignReviewerForm({
  orgSlug,
  versionId,
  members,
}: {
  orgSlug: string;
  versionId: string;
  members: Array<{ id: string; name: string | null; email: string; role: string }>;
}) {
  const router = useRouter();
  const [reviewerId, setReviewerId] = useState(members[0]?.id ?? "");
  const [scope, setScope] = useState<ReviewAudienceScope>("all");
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!reviewerId) {
      toast.error("Choose a reviewer.");
      return;
    }
    startTransition(async () => {
      const res = await assignReviewerAction(orgSlug, versionId, reviewerId, scope);
      if (!res.ok) {
        toast.error(res.error ?? "Could not assign reviewer.");
        return;
      }
      toast.success("Reviewer assigned.");
      router.refresh();
    });
  }

  if (members.length === 0) return <p className="text-sm text-muted-foreground">No other active members to assign.</p>;

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">Reviewer</span>
        <Select value={reviewerId} onValueChange={setReviewerId}>
          <SelectTrigger className="w-56">
            <SelectValue placeholder="Select a member" />
          </SelectTrigger>
          <SelectContent>
            {members.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name ?? m.email} ({m.role})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-xs text-muted-foreground">Scope</span>
        <Select value={scope} onValueChange={(v) => setScope(v as ReviewAudienceScope)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SCOPES.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button onClick={submit} disabled={pending}>
        {pending ? "Assigning…" : "Assign reviewer"}
      </Button>
    </div>
  );
}
