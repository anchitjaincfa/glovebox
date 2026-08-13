"use client";

/**
 * Client-side driver for POST /api/manuals/[agentId]/generate. Fetch + a
 * manually-read ReadableStream rather than EventSource, because the route
 * needs a POST body path (well, no body — but EventSource can only GET) and
 * SSE-over-fetch keeps the wire format identical whether the route fails
 * before the model call or streams the whole generation.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

type Status = "idle" | "running" | "done" | "refused" | "error";

interface SectionPreview {
  key: string;
  audience: string;
  bodyMd: string;
  claimCount: number;
}

interface DoneEvent {
  manualId: string;
  manualVersionId: string;
  versionNo: number;
  openGaps: number;
  blockingGaps: number;
  costCents: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  latencyMs: number;
}

const AUDIENCE_ORDER: Record<string, number> = { owner: 0, staff: 1, it: 2 };
const AUDIENCE_LABEL: Record<string, string> = { owner: "Owner / Partner", staff: "Staff / Preparer", it: "IT / Security" };

// 22 model-authored sections (24 total minus O8 and S7, which are rendered by the app).
const EXPECTED_SECTION_COUNT = 22;

export function GenerateRunner({ orgSlug, agentId, agentName }: { orgSlug: string; agentId: string; agentName: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("idle");
  const [sections, setSections] = useState<Record<string, SectionPreview>>({});
  const [outputTokens, setOutputTokens] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<DoneEvent | null>(null);
  const startedRef = useRef(false);

  const handleEvent = useCallback((event: Record<string, unknown>) => {
    switch (event.type) {
      case "section": {
        const key = typeof event.key === "string" ? event.key : "";
        if (!key) return;
        setSections((prev) => ({
          ...prev,
          [key]: {
            key,
            audience: typeof event.audience === "string" ? event.audience : "",
            bodyMd: typeof event.body_md === "string" ? event.body_md : "",
            claimCount: typeof event.claimCount === "number" ? event.claimCount : 0,
          },
        }));
        return;
      }
      case "progress": {
        setOutputTokens(typeof event.outputTokens === "number" ? event.outputTokens : 0);
        setElapsedMs(typeof event.elapsedMs === "number" ? event.elapsedMs : 0);
        return;
      }
      case "refusal": {
        setStatus("refused");
        setMessage(typeof event.message === "string" ? event.message : "Claude declined to draft this manual.");
        return;
      }
      case "error": {
        setStatus("error");
        setMessage(typeof event.message === "string" ? event.message : "Generation failed.");
        return;
      }
      case "done": {
        setStatus("done");
        setResult(event as unknown as DoneEvent);
        return;
      }
      default:
        return;
    }
  }, []);

  const start = useCallback(async () => {
    setStatus("running");
    setSections({});
    setOutputTokens(0);
    setElapsedMs(0);
    setMessage(null);
    setResult(null);

    try {
      const res = await fetch(`/api/manuals/${agentId}/generate`, { method: "POST" });
      if (!res.body) {
        setStatus("error");
        setMessage("No response body from the generation endpoint.");
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const rawFrame of frames) {
          const line = rawFrame.trim();
          if (!line.startsWith("data:")) continue;
          const jsonText = line.slice("data:".length).trim();
          if (!jsonText) continue;
          try {
            handleEvent(JSON.parse(jsonText) as Record<string, unknown>);
          } catch {
            // malformed frame — ignore, the stream keeps going
          }
        }
      }
    } catch (err) {
      setStatus((prev) => (prev === "done" || prev === "refused" ? prev : "error"));
      setMessage((prev) => prev ?? (err instanceof Error ? err.message : "Connection to the generation stream was lost."));
    }
  }, [agentId, handleEvent]);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    void start();
  }, [start]);

  useEffect(() => {
    if (status !== "done" || !result) return;
    const hasGaps = result.openGaps > 0 || result.blockingGaps > 0;
    const timer = setTimeout(() => {
      router.push(hasGaps ? `/app/${orgSlug}/manuals/${result.manualVersionId}/gaps` : `/app/${orgSlug}/manuals/${result.manualVersionId}`);
    }, 1400);
    return () => clearTimeout(timer);
  }, [status, result, orgSlug, router]);

  const orderedSections = Object.values(sections).sort((a, b) => {
    const ao = AUDIENCE_ORDER[a.audience] ?? 9;
    const bo = AUDIENCE_ORDER[b.audience] ?? 9;
    if (ao !== bo) return ao - bo;
    return a.key.localeCompare(b.key);
  });

  const progressPct = status === "done" ? 100 : Math.min(95, (orderedSections.length / EXPECTED_SECTION_COUNT) * 100);
  const costDisplay = result ? `$${(result.costCents / 100).toFixed(3)}` : null;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Generating manual for {agentName}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          One streamed call to claude-opus-5 drafts the {EXPECTED_SECTION_COUNT} authored sections. Two sections — the certification
          record and the staff acknowledgement — are rendered by the app, never by the model.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-sm font-medium">
            <span>Status</span>
            <StatusBadge status={status} />
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{outputTokens.toLocaleString()} output tokens</span>
            <span>{(elapsedMs / 1000).toFixed(1)}s elapsed</span>
          </div>
          <Progress value={progressPct} />
          {status === "done" && result && (
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-3 text-xs sm:grid-cols-4">
              <Stat label="Cost" value={costDisplay ?? "—"} />
              <Stat label="Input tokens" value={result.inputTokens.toLocaleString()} />
              <Stat label="Output tokens" value={result.outputTokens.toLocaleString()} />
              <Stat label="Open gaps" value={String(result.openGaps)} />
            </div>
          )}
        </CardContent>
      </Card>

      {(status === "refused" || status === "error") && message && (
        <Alert variant="destructive">
          <AlertTitle>{status === "refused" ? "Generation refused" : "Generation failed"}</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {status === "done" && result && (
        <Alert>
          <AlertTitle>Draft v{result.versionNo} created</AlertTitle>
          <AlertDescription>
            {result.blockingGaps > 0
              ? `${result.blockingGaps} claim${result.blockingGaps === 1 ? "" : "s"} needs bound evidence before this version can be certified. `
              : result.openGaps > 0
                ? `${result.openGaps} claim${result.openGaps === 1 ? "" : "s"} still needs grounding. `
                : "Every claim is grounded. "}
            Redirecting to {result.blockingGaps > 0 || result.openGaps > 0 ? "the gap review" : "the manual"}…
          </AlertDescription>
        </Alert>
      )}

      {(status === "refused" || status === "error") && (
        <Button onClick={() => void start()} variant="outline" className="w-fit">
          Try again
        </Button>
      )}

      <div className="grid gap-3">
        {orderedSections.map((s) => (
          <Card key={s.key}>
            <CardHeader className="py-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <span className="text-xs font-normal text-muted-foreground">{AUDIENCE_LABEL[s.audience] ?? s.audience}</span>
                <span>{s.key}</span>
                {s.claimCount > 0 && (
                  <span className="ml-auto text-xs font-normal text-muted-foreground">
                    {s.claimCount} claim{s.claimCount === 1 ? "" : "s"}
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="max-h-40 overflow-y-auto whitespace-pre-wrap text-xs text-muted-foreground">{s.bodyMd}</CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-muted-foreground">{label}</div>
      <div className="font-medium text-foreground">{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: Status }) {
  const map: Record<Status, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    idle: { label: "Idle", variant: "outline" },
    running: { label: "Generating…", variant: "secondary" },
    done: { label: "Done", variant: "default" },
    refused: { label: "Refused", variant: "destructive" },
    error: { label: "Error", variant: "destructive" },
  };
  const { label, variant } = map[status];
  return <Badge variant={variant}>{label}</Badge>;
}
