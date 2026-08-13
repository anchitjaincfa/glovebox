"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { step5Schema, type Step5Data } from "@/lib/intake-schema";
import { saveIntakeStepAction } from "@/app/app/[org]/agents/actions";
import { FieldWrap } from "./FormField";
import { StepNav } from "./StepNav";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

export function Step5Form({
  orgSlug,
  agentId,
  defaultValues,
}: {
  orgSlug: string;
  agentId: string;
  defaultValues?: Partial<Step5Data>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const form = useForm<Step5Data>({
    resolver: zodResolver(step5Schema),
    defaultValues: {
      vendorContact: defaultValues?.vendorContact ?? "",
      dpaInForce: defaultValues?.dpaInForce ?? false,
      dpaNotes: defaultValues?.dpaNotes ?? "",
      subprocessors: defaultValues?.subprocessors ?? "",
      trainingPosture: defaultValues?.trainingPosture ?? "",
      contractNotes: defaultValues?.contractNotes ?? "",
    },
  });

  const dpaInForce = form.watch("dpaInForce");

  const onSubmit = form.handleSubmit((values) => {
    setSaved(false);
    setServerError(null);
    startTransition(async () => {
      const result = await saveIntakeStepAction(orgSlug, agentId, 5, values);
      if (!result.ok) {
        setServerError(result.error ?? "Could not save.");
        if (result.fieldErrors) {
          for (const [field, message] of Object.entries(result.fieldErrors)) {
            form.setError(field as keyof Step5Data, { type: "server", message });
          }
        }
        return;
      }
      setSaved(true);
      router.push(`/app/${orgSlug}/agents/${agentId}/intake/6`);
    });
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <FieldWrap label="Vendor support contact" htmlFor="vendorContact" error={form.formState.errors.vendorContact?.message} hint="Name, email, or support portal">
        <Input id="vendorContact" {...form.register("vendorContact")} />
      </FieldWrap>

      <div className="flex items-center gap-2">
        <Checkbox
          id="dpaInForce"
          checked={dpaInForce}
          onCheckedChange={(v) => form.setValue("dpaInForce", v === true, { shouldValidate: true })}
        />
        <Label htmlFor="dpaInForce" className="cursor-pointer font-normal">
          A data processing agreement (DPA) is in force with this vendor
        </Label>
      </div>

      <FieldWrap label="DPA notes" htmlFor="dpaNotes" error={form.formState.errors.dpaNotes?.message} hint="Optional">
        <Textarea id="dpaNotes" rows={2} {...form.register("dpaNotes")} />
      </FieldWrap>

      <FieldWrap
        label="Subprocessors"
        htmlFor="subprocessors"
        error={form.formState.errors.subprocessors?.message}
        hint="List known subprocessors, or state 'none disclosed'"
      >
        <Textarea id="subprocessors" rows={2} {...form.register("subprocessors")} />
      </FieldWrap>

      <FieldWrap
        label="Training-on-customer-data posture"
        htmlFor="trainingPosture"
        error={form.formState.errors.trainingPosture?.message}
        hint="Does the vendor train models on this firm's data? Cite where that's stated."
      >
        <Textarea id="trainingPosture" rows={2} {...form.register("trainingPosture")} />
      </FieldWrap>

      <FieldWrap label="Contract notes" htmlFor="contractNotes" error={form.formState.errors.contractNotes?.message} hint="Optional">
        <Textarea id="contractNotes" rows={2} {...form.register("contractNotes")} />
      </FieldWrap>

      <StepNav orgSlug={orgSlug} agentId={agentId} step={5} pending={pending} serverError={serverError} saved={saved} />
    </form>
  );
}
