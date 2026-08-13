"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AcknowledgeForm({ orgSlug, versionId }: { orgSlug: string; versionId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function sign() {
    startTransition(async () => {
      const res = await fetch(`/api/versions/${versionId}/acknowledge`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orgSlug, audience: "staff" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Could not record acknowledgement.");
        return;
      }
      toast.success("Acknowledged — appended to the ledger.");
      router.refresh();
    });
  }

  return (
    <Button onClick={sign} disabled={isPending} className="w-fit">
      <PenLine className="size-4" />
      {isPending ? "Signing…" : "I acknowledge and agree"}
    </Button>
  );
}
