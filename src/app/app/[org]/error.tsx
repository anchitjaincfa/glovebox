"use client";

/**
 * Error boundary for everything under /app/[org]/** (M10). Same request-id
 * correlation approach as the root error.tsx — see that file's header
 * comment for why the id is fetched client-side rather than read directly
 * off headers(). Distinct from the root boundary only in its recovery
 * links, which point back into the authenticated app instead of the
 * marketing site.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function OrgError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [requestId, setRequestId] = useState<string>("unknown");

  useEffect(() => {
    console.error("[glovebox] unhandled error in /app/[org] segment", error);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    fetch(window.location.href, { method: "GET", cache: "no-store", signal: controller.signal })
      .then((res) => {
        const id = res.headers.get("x-glovebox-request-id");
        if (id) setRequestId(id);
      })
      .catch(() => {
        // No-op: request id stays "unknown".
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      controller.abort();
      clearTimeout(timeout);
    };
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-lg flex-col items-center justify-center gap-6 px-4 py-16">
      <Alert variant="destructive" className="w-full">
        <AlertTriangle />
        <AlertTitle>Something went wrong</AlertTitle>
        <AlertDescription>
          <p>
            An unexpected error stopped this page from loading. Nothing was lost — nothing consequential in
            Glovebox happens without a logged, allowed action.
          </p>
          <p className="mt-3">
            Request ID: <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{requestId}</code>
            {error.digest ? (
              <>
                {" "}
                &middot; Error digest: <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{error.digest}</code>
              </>
            ) : null}
          </p>
          <p className="mt-1 text-xs">
            Include this ID if you report the problem — it lets us find the exact request in the audit log, and
            for a denial, the exact policy rule that produced it.
          </p>
        </AlertDescription>
      </Alert>
      <div className="flex gap-3">
        <Button onClick={() => reset()}>Try again</Button>
        <Button variant="outline" asChild>
          <Link href="/app">Back to my organizations</Link>
        </Button>
      </div>
    </div>
  );
}
