"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { step1Schema, type Step1Data } from "@/lib/intake-schema";
import { saveIntakeStepAction } from "@/app/app/[org]/agents/actions";
import { FieldWrap } from "./FormField";
import { StepNav } from "./StepNav";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const DEPLOYMENT_OPTIONS: Array<{ value: Step1Data["deploymentSurface"]; label: string }> = [
  { value: "vendor_saas", label: "Vendor SaaS product" },
  { value: "browser_extension", label: "Browser extension" },
  { value: "api_integration", label: "API integration" },
  { value: "internal_script", label: "Internal script" },
  { value: "desktop_app", label: "Desktop app" },
];

const FUNCTION_OPTIONS: Array<{ value: Step1Data["businessFunction"]; label: string }> = [
  { value: "bookkeeping", label: "Bookkeeping" },
  { value: "tax_prep", label: "Tax preparation" },
  { value: "payroll", label: "Payroll" },
  { value: "audit", label: "Audit" },
  { value: "advisory", label: "Advisory" },
  { value: "client_comms", label: "Client communications" },
  { value: "admin", label: "Admin" },
  { value: "other", label: "Other" },
];

export function Step1Form({
  orgSlug,
  agentId,
  defaultValues,
}: {
  orgSlug: string;
  agentId: string;
  defaultValues?: Partial<Step1Data>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const form = useForm<Step1Data>({
    resolver: zodResolver(step1Schema),
    defaultValues: {
      name: defaultValues?.name ?? "",
      purpose: defaultValues?.purpose ?? "",
      vendor: defaultValues?.vendor ?? "",
      modelFamily: defaultValues?.modelFamily ?? "",
      deploymentSurface: defaultValues?.deploymentSurface,
      businessFunction: defaultValues?.businessFunction,
      goLiveOn: defaultValues?.goLiveOn ?? "",
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    setSaved(false);
    setServerError(null);
    startTransition(async () => {
      const result = await saveIntakeStepAction(orgSlug, agentId, 1, values);
      if (!result.ok) {
        setServerError(result.error ?? "Could not save.");
        if (result.fieldErrors) {
          for (const [field, message] of Object.entries(result.fieldErrors)) {
            form.setError(field as keyof Step1Data, { type: "server", message });
          }
        }
        return;
      }
      setSaved(true);
      router.push(`/app/${orgSlug}/agents/${agentId}/intake/2`);
    });
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <FieldWrap label="Agent name" htmlFor="name" error={form.formState.errors.name?.message}>
        <Input id="name" {...form.register("name")} placeholder="e.g. Bank Feed Categorizer" />
      </FieldWrap>

      <FieldWrap label="Purpose" htmlFor="purpose" error={form.formState.errors.purpose?.message} hint="One or two sentences — what does it do, in plain English?">
        <Textarea id="purpose" rows={3} {...form.register("purpose")} />
      </FieldWrap>

      <FieldWrap label="Vendor" htmlFor="vendor" error={form.formState.errors.vendor?.message}>
        <Input id="vendor" {...form.register("vendor")} placeholder="e.g. Anthropic, OpenAI, Intuit" />
      </FieldWrap>

      <FieldWrap label="Model / product name" htmlFor="modelFamily" error={form.formState.errors.modelFamily?.message} hint="Optional — e.g. Claude Opus, GPT-4, a named vendor feature">
        <Input id="modelFamily" {...form.register("modelFamily")} />
      </FieldWrap>

      <FieldWrap label="Deployment surface" htmlFor="deploymentSurface" error={form.formState.errors.deploymentSurface?.message}>
        <Select value={form.watch("deploymentSurface")} onValueChange={(v) => form.setValue("deploymentSurface", v as Step1Data["deploymentSurface"], { shouldValidate: true })}>
          <SelectTrigger id="deploymentSurface" className="w-full">
            <SelectValue placeholder="Choose one" />
          </SelectTrigger>
          <SelectContent>
            {DEPLOYMENT_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FieldWrap>

      <FieldWrap label="Business function" htmlFor="businessFunction" error={form.formState.errors.businessFunction?.message}>
        <Select value={form.watch("businessFunction")} onValueChange={(v) => form.setValue("businessFunction", v as Step1Data["businessFunction"], { shouldValidate: true })}>
          <SelectTrigger id="businessFunction" className="w-full">
            <SelectValue placeholder="Choose one" />
          </SelectTrigger>
          <SelectContent>
            {FUNCTION_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FieldWrap>

      <FieldWrap label="Go-live date" htmlFor="goLiveOn" error={form.formState.errors.goLiveOn?.message}>
        <Input id="goLiveOn" type="date" {...form.register("goLiveOn")} />
      </FieldWrap>

      <StepNav orgSlug={orgSlug} agentId={agentId} step={1} pending={pending} serverError={serverError} saved={saved} />
    </form>
  );
}
