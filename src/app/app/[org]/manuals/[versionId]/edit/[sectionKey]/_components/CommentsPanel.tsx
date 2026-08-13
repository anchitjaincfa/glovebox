"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { addCommentAction, resolveCommentAction } from "../actions";

export interface CommentItem {
  id: string;
  body: string;
  authorName: string | null;
  authorEmail: string;
  createdAt: string; // ISO
  resolvedAt: string | null; // ISO
}

export function CommentsPanel({
  orgSlug,
  versionId,
  sectionKey,
  comments,
  canComment,
}: {
  orgSlug: string;
  versionId: string;
  sectionKey: string;
  comments: CommentItem[];
  canComment: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!draft.trim()) {
      toast.error("Write a comment first.");
      return;
    }
    startTransition(async () => {
      const res = await addCommentAction(orgSlug, versionId, sectionKey, draft);
      if (!res.ok) {
        toast.error(res.error ?? "Could not post comment.");
        return;
      }
      setDraft("");
      router.refresh();
    });
  }

  function resolve(id: string) {
    startTransition(async () => {
      const res = await resolveCommentAction(orgSlug, versionId, id);
      if (!res.ok) {
        toast.error(res.error ?? "Could not resolve comment.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {comments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No comments on this section yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {comments.map((c) => (
            <div key={c.id} className="rounded-md border p-3 text-sm">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-medium">{c.authorName ?? c.authorEmail}</span>
                <span className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}</span>
              </div>
              <p className="whitespace-pre-wrap text-muted-foreground">{c.body}</p>
              <div className="mt-2 flex items-center gap-2">
                {c.resolvedAt ? (
                  <Badge variant="secondary">Resolved</Badge>
                ) : canComment ? (
                  <Button size="sm" variant="ghost" onClick={() => resolve(c.id)} disabled={pending}>
                    Mark resolved
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {canComment ? (
        <div className="flex flex-col gap-2 border-t pt-3">
          <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a comment on this section…" rows={2} />
          <Button size="sm" onClick={submit} disabled={pending} className="w-fit">
            {pending ? "Posting…" : "Comment"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
