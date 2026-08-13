"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, XCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface VerifyResult {
  valid: boolean;
  brokenAtSeq: number | null;
  reason: string | null;
  checked: number;
  headSeq: number;
  headChainHash: string;
}

export function VerifyChainButton({ orgSlug }: { orgSlug: string }) {
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/ledger/verify?orgSlug=${encodeURIComponent(orgSlug)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Verification failed to run.");
        setResult(null);
        return;
      }
      setResult(data as VerifyResult);
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button onClick={run} disabled={isPending} variant="outline">
        <ShieldCheck className="size-4" />
        {isPending ? "Verifying…" : "Verify chain"}
      </Button>

      {error ? (
        <Alert variant="destructive" className="max-w-sm">
          <AlertTitle>Could not verify</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {result ? (
        <Alert variant={result.valid ? "default" : "destructive"} className="max-w-sm">
          {result.valid ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
          <AlertTitle>{result.valid ? "Chain verified" : "Chain broken"}</AlertTitle>
          <AlertDescription>
            {result.valid
              ? `${result.checked} event(s) recomputed and matched, head at seq ${result.headSeq}.`
              : `Diverges at seq ${result.brokenAtSeq}: ${result.reason}`}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
