"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { saveSectionAction } from "../actions";

export function SectionEditorForm({
  orgSlug,
  versionId,
  sectionKey,
  initialBody,
  isCertified,
}: {
  orgSlug: string;
  versionId: string;
  sectionKey: string;
  initialBody: string;
  isCertified: boolean;
}) {
  const router = useRouter();
  const [body, setBody] = useState(initialBody);
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      const res = await saveSectionAction(orgSlug, versionId, sectionKey, body);
      if (!res.ok) {
        toast.error(res.error ?? "Could not save.");
        return;
      }
      if (res.forked && res.targetVersionId) {
        toast.success("Saved — the certified version forked to a new draft. Redirecting…");
        router.push(`/app/${orgSlug}/manuals/${res.targetVersionId}/edit/${sectionKey}`);
      } else {
        toast.success("Section saved.");
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {isCertified ? (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">
          This version is certified and immutable. Saving will create a new draft version and take you there — the certified version stays
          exactly as it was signed.
        </p>
      ) : null}
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={18} className="font-mono text-sm" />
      <div className="flex items-center gap-2">
        <Button onClick={save} disabled={pending}>
          {pending ? "Saving…" : isCertified ? "Save (forks a new version)" : "Save"}
        </Button>
        <span className="text-xs text-muted-foreground">Markdown — bold, lists, and tables are supported.</span>
      </div>
    </div>
  );
}
