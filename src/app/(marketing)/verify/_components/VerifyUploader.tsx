"use client";

/**
 * Public, no-account bundle verifier. Drag-and-drop or file-picker upload
 * of a bundle .zip, POSTs to /api/verify, renders the pass/fail report.
 * This page is the point of the whole "verification that does not require
 * trusting us" story — it has to work standalone for a stranger who has
 * never heard of Glovebox before.
 */

import { useCallback, useRef, useState } from "react";
import { CheckCircle2, XCircle, AlertTriangle, Info, UploadCloud, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

type CheckStatus = "pass" | "fail" | "warn" | "info";

interface VerifyCheck {
  id: string;
  status: CheckStatus;
  label: string;
  detail: string;
}

interface VerifyReport {
  ok: boolean;
  checksRun: number;
  checksFailed: number;
  checks: VerifyCheck[];
}

const STATUS_META: Record<CheckStatus, { label: string; icon: React.ComponentType<{ className?: string }>; className: string }> = {
  pass: { label: "PASS", icon: CheckCircle2, className: "text-emerald-600 dark:text-emerald-400" },
  fail: { label: "FAIL", icon: XCircle, className: "text-red-600 dark:text-red-400" },
  warn: { label: "WARN", icon: AlertTriangle, className: "text-amber-600 dark:text-amber-400" },
  info: { label: "INFO", icon: Info, className: "text-muted-foreground" },
};

export function VerifyUploader() {
  const [dragActive, setDragActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [report, setReport] = useState<VerifyReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const runVerify = useCallback(async (file: File) => {
    setBusy(true);
    setError(null);
    setReport(null);
    setFileName(file.name);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/verify", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.message ?? data?.error ?? `Verification request failed (HTTP ${res.status}).`);
        return;
      }
      setReport(data as VerifyReport);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach the verification service.");
    } finally {
      setBusy(false);
    }
  }, []);

  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    void runVerify(file);
  }

  return (
    <div className="flex flex-col gap-6">
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors",
          dragActive ? "border-primary bg-primary/5" : "border-border bg-muted/30"
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <UploadCloud className="size-8 text-muted-foreground" />
        <div>
          <p className="text-sm font-medium">Drag a Glovebox bundle .zip here</p>
          <p className="text-xs text-muted-foreground">or click below to choose a file — nothing is stored after this request completes.</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
          {busy ? <Loader2 className="size-3.5 animate-spin" /> : null}
          Choose bundle.zip
        </Button>
        {fileName ? <p className="text-xs text-muted-foreground">{fileName}</p> : null}
      </div>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Could not verify this file</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {report ? (
        <div className="flex flex-col gap-4">
          <Alert variant={report.ok ? "default" : "destructive"}>
            <AlertTitle>{report.ok ? "PASS — this bundle verifies cleanly" : "FAIL — this bundle did not verify"}</AlertTitle>
            <AlertDescription>
              {report.checksRun} checks run, {report.checksFailed} failed.{" "}
              {report.ok
                ? "Every hash in this bundle recomputes correctly from its raw content."
                : "Do not treat this bundle as an unaltered, authentic Glovebox export."}
            </AlertDescription>
          </Alert>

          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">Status</TableHead>
                  <TableHead className="w-56">Item</TableHead>
                  <TableHead>Detail</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.checks.map((c, i) => {
                  const meta = STATUS_META[c.status];
                  const Icon = meta.icon;
                  return (
                    <TableRow key={`${c.id}-${i}`}>
                      <TableCell className={cn("font-mono text-xs font-semibold", meta.className)}>
                        <span className="inline-flex items-center gap-1.5">
                          <Icon className="size-3.5" />
                          {meta.label}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-normal text-xs font-medium">{c.label}</TableCell>
                      <TableCell className="whitespace-normal text-xs text-muted-foreground">{c.detail}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
