"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { step6Schema, type Step6Data } from "@/lib/intake-schema";
import { saveIntakeStepAction } from "@/app/app/[org]/agents/actions";
import { FieldWrap } from "./FormField";
import { StepNav } from "./StepNav";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

const BOOLEAN_FIELDS: Array<{ key: keyof Step6Data; label: string }> = [
  { key: "wispLinked", label: "This agent is linked to the firm's written information security plan (WISP)" },
  { key: "loggingInPlace", label: "Logging is already in place for this agent" },
  { key: "accessControlsInPlace", label: "Access controls are already in place for this agent" },
  { key: "pretestingDone", label: "Pre-deployment testing has already been done" },
  { key: "manualFallbackDocumented", label: "A manual fallback procedure is already documented" },
];

export function Step6Form({
  orgSlug,
  agentId,
  defaultValues,
}: {
  orgSlug: string;
  agentId: string;
  defaultValues?: Partial<Step6Data>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const form = useForm<Step6Data>({
    resolver: zodResolver(step6Schema),
    defaultValues: {
      wispLinked: defaultValues?.wispLinked ?? false,
      loggingInPlace: defaultValues?.loggingInPlace ?? false,
      accessControlsInPlace: defaultValues?.accessControlsInPlace ?? false,
      pretestingDone: defaultValues?.pretestingDone ?? false,
      killSwitchOwnerName: defaultValues?.killSwitchOwnerName ?? "",
      manualFallbackDocumented: defaultValues?.manualFallbackDocumented ?? false,
      evidenceOnHandNotes: defaultValues?.evidenceOnHandNotes ?? "",
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    setSaved(false);
    setServerError(null);
    startTransition(async () => {
      const result = await saveIntakeStepAction(orgSlug, agentId, 6, values);
      if (!result.ok) {
        setServerError(result.error ?? "Could not save.");
        if (result.fieldErrors) {
          for (const [field, message] of Object.entries(result.fieldErrors)) {
            form.setError(field as keyof Step6Data, { type: "server", message });
          }
        }
        return;
      }
      setSaved(true);
      router.push(`/app/${orgSlug}/agents/${agentId}`);
    });
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <div className="grid gap-3">
        {BOOLEAN_FIELDS.map((f) => (
          <div key={f.key} className="flex items-center gap-2">
            <Checkbox
              id={f.key}
              checked={form.watch(f.key) as boolean}
              onCheckedChange={(v) => form.setValue(f.key, v === true, { shouldValidate: true })}
            />
            <Label htmlFor={f.key} className="cursor-pointer font-normal">
              {f.label}
            </Label>
          </div>
        ))}
      </div>

      <FieldWrap label="Who can pull the kill switch on this agent" htmlFor="killSwitchOwnerName" error={form.formState.errors.killSwitchOwnerName?.message}>
        <Input id="killSwitchOwnerName" {...form.register("killSwitchOwnerName")} />
      </FieldWrap>

      <FieldWrap
        label="Evidence already on hand"
        htmlFor="evidenceOnHandNotes"
        error={form.formState.errors.evidenceOnHandNotes?.message}
        hint="Optional — list anything you can already upload as evidence (DPA, screenshots, policy docs, test results)"
      >
        <Textarea id="evidenceOnHandNotes" rows={3} {...form.register("evidenceOnHandNotes")} />
      </FieldWrap>

      <StepNav orgSlug={orgSlug} agentId={agentId} step={6} pending={pending} serverError={serverError} saved={saved} />
    </form>
  );
}
