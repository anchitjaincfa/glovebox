"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { SectionAudience } from "@/lib/manual-sections-spec";
import { answerGapAction } from "../actions";

export function GapItem({
  orgSlug,
  versionId,
  sectionKey,
  claimKey,
  claimText,
  gapQuestion,
  audience,
  requiresEvidence,
  exceptionsHref,
  canAnswer,
}: {
  orgSlug: string;
  versionId: string;
  sectionKey: string;
  claimKey: string;
  claimText: string;
  gapQuestion: string | null;
  audience: SectionAudience;
  requiresEvidence: boolean;
  exceptionsHref: string;
  canAnswer: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!answer.trim()) {
      toast.error("Write an answer first.");
      return;
    }
    startTransition(async () => {
      const res = await answerGapAction(orgSlug, versionId, sectionKey, claimKey, audience, answer);
      if (!res.ok) {
        toast.error(res.error ?? "Could not save that answer.");
        return;
      }
      toast.success(res.forked ? "Answered — this certified version forked to a new draft. Redirecting…" : "Gap answered.");
      setOpen(false);
      setAnswer("");
      if (res.forked && res.targetVersionId) {
        router.push(`/app/${orgSlug}/manuals/${res.targetVersionId}/gaps`);
      } else {
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-2 border-b py-3 last:border-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium">
            {sectionKey} — {claimText}
          </p>
          {gapQuestion ? <p className="text-xs text-muted-foreground">{gapQuestion}</p> : null}
          {requiresEvidence ? <p className="text-xs text-amber-600 dark:text-amber-500">Also requires bound evidence at this tier.</p> : null}
        </div>
        {canAnswer ? (
          <div className="flex shrink-0 gap-2">
            <Button size="sm" variant="outline" onClick={() => setOpen((v) => !v)}>
              {open ? "Cancel" : "Answer"}
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <a href={exceptionsHref}>File an exception</a>
            </Button>
          </div>
        ) : null}
      </div>
      {open ? (
        <div className="flex flex-col gap-2">
          <Textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Answer the gap question — this is appended to the section text and grounds the claim."
            rows={3}
          />
          <Button size="sm" onClick={submit} disabled={pending} className="w-fit">
            {pending ? "Saving…" : "Save answer"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
