"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { step2Schema, type Step2Data } from "@/lib/intake-schema";
import { saveIntakeStepAction } from "@/app/app/[org]/agents/actions";
import { FieldWrap, arrayToText, textToArray } from "./FormField";
import { StepNav } from "./StepNav";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function Step2Form({
  orgSlug,
  agentId,
  defaultValues,
}: {
  orgSlug: string;
  agentId: string;
  defaultValues?: Partial<Step2Data>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const form = useForm<Step2Data>({
    resolver: zodResolver(step2Schema),
    defaultValues: {
      dataClasses: defaultValues?.dataClasses ?? [],
      systemsTouched: defaultValues?.systemsTouched ?? [],
      dataResidency: defaultValues?.dataResidency ?? "",
      retentionNotes: defaultValues?.retentionNotes ?? "",
      dataFlowNotes: defaultValues?.dataFlowNotes ?? "",
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    setSaved(false);
    setServerError(null);
    startTransition(async () => {
      const result = await saveIntakeStepAction(orgSlug, agentId, 2, values);
      if (!result.ok) {
        setServerError(result.error ?? "Could not save.");
        if (result.fieldErrors) {
          for (const [field, message] of Object.entries(result.fieldErrors)) {
            form.setError(field as keyof Step2Data, { type: "server", message });
          }
        }
        return;
      }
      setSaved(true);
      router.push(`/app/${orgSlug}/agents/${agentId}/intake/3`);
    });
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <FieldWrap
        label="Data classes this agent sees"
        htmlFor="dataClasses"
        error={form.formState.errors.dataClasses?.message}
        hint="Comma or newline separated — e.g. client PII, vendor TINs, bank transactions"
      >
        <Textarea
          id="dataClasses"
          rows={2}
          defaultValue={arrayToText(defaultValues?.dataClasses)}
          onChange={(e) => form.setValue("dataClasses", textToArray(e.target.value), { shouldValidate: true })}
        />
      </FieldWrap>

      <FieldWrap
        label="Systems it touches"
        htmlFor="systemsTouched"
        error={form.formState.errors.systemsTouched?.message}
        hint="Comma or newline separated — e.g. QuickBooks Online, Gusto, Outlook"
      >
        <Textarea
          id="systemsTouched"
          rows={2}
          defaultValue={arrayToText(defaultValues?.systemsTouched)}
          onChange={(e) => form.setValue("systemsTouched", textToArray(e.target.value), { shouldValidate: true })}
        />
      </FieldWrap>

      <FieldWrap label="Data residency" htmlFor="dataResidency" error={form.formState.errors.dataResidency?.message} hint="e.g. US-only, vendor default region, unknown">
        <Input id="dataResidency" {...form.register("dataResidency")} />
      </FieldWrap>

      <FieldWrap label="Retention" htmlFor="retentionNotes" error={form.formState.errors.retentionNotes?.message} hint="How long does the vendor retain this data?">
        <Textarea id="retentionNotes" rows={2} {...form.register("retentionNotes")} />
      </FieldWrap>

      <FieldWrap label="Data flow notes" htmlFor="dataFlowNotes" error={form.formState.errors.dataFlowNotes?.message} hint="Optional — anything about how data moves in and out of this agent">
        <Textarea id="dataFlowNotes" rows={2} {...form.register("dataFlowNotes")} />
      </FieldWrap>

      <StepNav orgSlug={orgSlug} agentId={agentId} step={2} pending={pending} serverError={serverError} saved={saved} />
    </form>
  );
}
