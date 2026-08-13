"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const KIND_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "screenshot", label: "Screenshot" },
  { value: "config_export", label: "Config export" },
  { value: "policy_doc", label: "Policy doc" },
  { value: "dpa", label: "DPA" },
  { value: "contract", label: "Contract" },
  { value: "log_extract", label: "Log extract" },
  { value: "questionnaire", label: "Questionnaire" },
  { value: "training_record", label: "Training record" },
  { value: "test_result", label: "Test result" },
  { value: "other", label: "Other" },
];

export function UploadEvidenceForm({ orgSlug }: { orgSlug: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [kind, setKind] = useState("other");
  const formRef = useRef<HTMLFormElement>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.set("orgSlug", orgSlug);
    fd.set("kind", kind);

    if (!(fd.get("file") instanceof File) || (fd.get("file") as File).size === 0) {
      toast.error("Choose a file to upload.");
      return;
    }

    startTransition(async () => {
      const res = await fetch("/api/evidence", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Upload failed.");
        return;
      }
      toast.success("Evidence uploaded.");
      formRef.current?.reset();
      setKind("other");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Upload evidence</CardTitle>
        <CardDescription>
          SHA-256 is computed server-side over the exact bytes received — the same hash that appears in every
          binding record and re-verifies in the exported bundle.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-title">Title</Label>
            <Input id="ev-title" name="title" required placeholder="Vendor DPA — Cadence Ledger AI" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-kind">Kind</Label>
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger id="ev-kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KIND_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="ev-file">File</Label>
            <Input id="ev-file" name="file" type="file" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-source">Source system (optional)</Label>
            <Input id="ev-source" name="sourceSystem" placeholder="Vendor admin console" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ev-notes">Notes (optional)</Label>
            <Textarea id="ev-notes" name="notes" rows={1} />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Uploading…" : "Upload"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
