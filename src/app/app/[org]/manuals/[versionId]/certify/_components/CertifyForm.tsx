"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

interface PreconditionItem {
  key: string;
  category: string;
  label: string;
  passed: boolean;
  detail: string;
}

export function CertifyForm({
  orgSlug,
  versionId,
  agentName,
  userName,
  initialItems,
  initialOk,
}: {
  orgSlug: string;
  versionId: string;
  agentName: string;
  userName: string;
  initialItems: PreconditionItem[];
  initialOk: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [ok, setOk] = useState(initialOk);
  const [refreshing, startRefresh] = useTransition();
  const [issuing, startIssue] = useTransition();
  const [submitting, startSubmit] = useTransition();
  const [codeRequested, setCodeRequested] = useState(false);
  const [typedFullName, setTypedFullName] = useState("");
  const [stepUpCode, setStepUpCode] = useState("");

  function refreshChecklist() {
    startRefresh(async () => {
      const res = await fetch(`/api/versions/${versionId}/certify?orgSlug=${encodeURIComponent(orgSlug)}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.found) {
        setItems(data.items);
        setOk(data.ok);
      } else {
        toast.error(data.error ?? "Could not refresh checklist.");
      }
    });
  }

  function requestCode() {
    startIssue(async () => {
      const res = await fetch("/api/step-up", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "issue", orgSlug, purpose: "certify" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Could not send a step-up code.");
        return;
      }
      setCodeRequested(true);
      toast.success("Step-up code sent — check your email (or the server console in dev).");
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    startSubmit(async () => {
      const res = await fetch(`/api/versions/${versionId}/certify`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ orgSlug, typedFullName, stepUpCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error ?? "Certification failed.");
        if (data.items) {
          setItems(data.items);
          setOk(false);
        }
        return;
      }
      toast.success("Certified. This version is now frozen and appended to the ledger.");
      router.refresh();
    });
  }

  const failing = items.filter((i) => !i.passed);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Precondition checklist</CardTitle>
            <CardDescription>Every item below must pass, or be waived by an approved unexpired exception.</CardDescription>
          </div>
          <Button size="sm" variant="ghost" onClick={refreshChecklist} disabled={refreshing}>
            <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing is required at this agent&apos;s tier — ready to certify.</p>
          ) : (
            items.map((item) => (
              <div key={item.key} className="flex items-start gap-2 text-sm">
                {item.passed ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                ) : (
                  <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                )}
                <div>
                  <span className={item.passed ? "" : "font-medium"}>{item.label}</span>
                  <p className="text-xs text-muted-foreground">{item.detail}</p>
                </div>
              </div>
            ))
          )}
          {failing.length > 0 ? (
            <p className="pt-2 text-xs text-destructive">
              {failing.length} item{failing.length === 1 ? "" : "s"} blocking certification.
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Certification statement</CardTitle>
          <CardDescription>You will sign this exact text.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="rounded-md border bg-muted/40 p-3 text-sm italic text-muted-foreground">
            &ldquo;I, {typedFullName || "[your typed full name]"}, certify that I have reviewed manual version for
            &ldquo;{agentName}&rdquo; in full — the Owner, Staff, and IT/Security sections — and that, to the best of
            my knowledge, it accurately describes how this agent is used, governed, and controlled at this firm. I
            understand that every claim in this manual is either grounded in the intake record, bound to evidence by
            hash, or covered by an approved, time-boxed exception, and that this certification, my identity, and the
            exact content I am certifying are permanently appended to this organization&apos;s tamper-evident
            ledger.&rdquo;
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Step-up re-authentication</CardTitle>
          <CardDescription>A fresh 6-digit code, valid for 10 minutes, plus your typed full legal name.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cert-name">Type your full legal name</Label>
              <Input
                id="cert-name"
                value={typedFullName}
                onChange={(e) => setTypedFullName(e.target.value)}
                placeholder={userName || "Full name"}
                required
              />
              <p className="text-xs text-muted-foreground">Must exactly match the name on your account profile{userName ? ` (“${userName}”)` : ""}.</p>
            </div>

            <Separator />

            <div className="flex flex-wrap items-end gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cert-code">Step-up code</Label>
                <Input
                  id="cert-code"
                  value={stepUpCode}
                  onChange={(e) => setStepUpCode(e.target.value)}
                  placeholder="6-digit code"
                  inputMode="numeric"
                  maxLength={8}
                  required
                />
              </div>
              <Button type="button" variant="outline" onClick={requestCode} disabled={issuing}>
                {issuing ? "Sending…" : codeRequested ? "Resend code" : "Send code"}
              </Button>
            </div>

            <Button type="submit" disabled={submitting || !ok || !typedFullName || !stepUpCode} className="w-fit">
              {submitting ? "Certifying…" : "Certify this version"}
            </Button>
            {!ok ? <p className="text-xs text-destructive">Resolve every blocking checklist item before certifying.</p> : null}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
