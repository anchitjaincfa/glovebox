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

const RISK_OPTIONS = ["low", "medium", "high"];

export function FileExceptionForm({ orgSlug, agents }: { orgSlug: string; agents: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [agentId, setAgentId] = useState(agents[0]?.id ?? "");
  const [risk, setRisk] = useState("medium");
  const formRef = useRef<HTMLFormElement>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!agentId) {
      toast.error("Create an agent first.");
      return;
    }
    const fd = new FormData(e.currentTarget);
    const payload = {
      orgSlug,
      agentId,
      title: String(fd.get("title") ?? ""),
      controlRef: String(fd.get("controlRef") ?? ""),
      description: String(fd.get("description") ?? "") || undefined,
      compensatingControl: String(fd.get("compensatingControl") ?? "") || undefined,
      riskRating: risk,
      expiresAt: String(fd.get("expiresAt") ?? ""),
    };

    startTransition(async () => {
      const res = await fetch("/api/exceptions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Could not file exception.");
        return;
      }
      toast.success("Exception filed — open, awaiting approval.");
      formRef.current?.reset();
      setRisk("medium");
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">File an exception</CardTitle>
        <CardDescription>
          Control ref convention: <code className="rounded bg-muted px-1 py-0.5">SectionKey.claimKey</code> (e.g.{" "}
          <code className="rounded bg-muted px-1 py-0.5">T3.dpa_in_force</code>), or a bare section key to waive an
          entire section.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ex-agent">Agent</Label>
            <Select value={agentId} onValueChange={setAgentId}>
              <SelectTrigger id="ex-agent" className="w-full">
                <SelectValue placeholder="Select an agent" />
              </SelectTrigger>
              <SelectContent>
                {agents.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ex-controlref">Control ref</Label>
            <Input id="ex-controlref" name="controlRef" required placeholder="T7.pretest_documented" />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="ex-title">Title</Label>
            <Input id="ex-title" name="title" required placeholder="Pre-deployment testing not yet run" />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="ex-desc">Description (optional)</Label>
            <Textarea id="ex-desc" name="description" rows={2} />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="ex-comp">Compensating control (optional)</Label>
            <Textarea id="ex-comp" name="compensatingControl" rows={2} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ex-risk">Risk rating</Label>
            <Select value={risk} onValueChange={setRisk}>
              <SelectTrigger id="ex-risk" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RISK_OPTIONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ex-expires">Expires</Label>
            <Input id="ex-expires" name="expiresAt" type="date" required />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={isPending || !agentId}>
              {isPending ? "Filing…" : "File exception"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
