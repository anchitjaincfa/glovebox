"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Link2Off } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface BindingSummary {
  id: string;
  title: string;
  sha256: string;
}

export interface LibraryItem {
  id: string;
  title: string;
  kind: string;
}

export function BindClaimRow({
  orgSlug,
  versionId,
  sectionKey,
  claimKey,
  claimText,
  requiresEvidence,
  grounded,
  satisfied,
  bindings,
  library,
  canBind,
}: {
  orgSlug: string;
  versionId: string;
  sectionKey: string;
  claimKey: string;
  claimText: string;
  requiresEvidence: boolean;
  grounded: boolean;
  satisfied: boolean;
  bindings: BindingSummary[];
  library: LibraryItem[];
  canBind: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [selected, setSelected] = useState<string>("");

  function bind() {
    if (!selected) {
      toast.error("Choose an evidence item first.");
      return;
    }
    startTransition(async () => {
      const res = await fetch(`/api/evidence/${selected}/bind`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orgSlug, versionId, sectionKey, claimKey }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Could not bind evidence.");
        return;
      }
      toast.success("Evidence bound.");
      setSelected("");
      router.refresh();
    });
  }

  function unbind(bindingId: string) {
    startTransition(async () => {
      const res = await fetch(`/api/evidence/${bindings.find((b) => b.id === bindingId)?.id ?? ""}/bind`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orgSlug, bindingId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Could not unbind evidence.");
        return;
      }
      toast.success("Evidence unbound.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="max-w-md">
        <p className="text-sm">{claimText}</p>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {!grounded ? <Badge variant="destructive">gap — ungrounded</Badge> : null}
          {requiresEvidence ? <Badge variant={satisfied ? "secondary" : "outline"}>{satisfied ? "evidence bound" : "requires evidence"}</Badge> : null}
        </div>
      </div>

      <div className="flex min-w-0 flex-col items-start gap-2 sm:items-end">
        {bindings.map((b) => (
          <div key={b.id} className="flex items-center gap-2 text-xs">
            <Check className="size-3.5 text-primary" />
            <span className="max-w-48 truncate" title={b.title}>
              {b.title}
            </span>
            <span className="font-mono text-muted-foreground">{b.sha256.slice(0, 10)}…</span>
            {canBind ? (
              <Button size="icon" variant="ghost" className="size-6" disabled={isPending} onClick={() => unbind(b.id)} title="Unbind">
                <Link2Off className="size-3.5" />
              </Button>
            ) : null}
          </div>
        ))}

        {canBind ? (
          <div className="flex items-center gap-2">
            <Select value={selected} onValueChange={setSelected}>
              <SelectTrigger className="h-8 w-56 text-xs">
                <SelectValue placeholder="Bind evidence item…" />
              </SelectTrigger>
              <SelectContent>
                {library.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" variant="outline" disabled={isPending || !selected} onClick={bind}>
              Bind
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
