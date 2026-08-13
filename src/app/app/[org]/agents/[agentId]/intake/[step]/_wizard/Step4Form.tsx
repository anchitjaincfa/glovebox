"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { step4Schema, type Step4Data } from "@/lib/intake-schema";
import { saveIntakeStepAction } from "@/app/app/[org]/agents/actions";
import { FieldWrap } from "./FormField";
import { StepNav } from "./StepNav";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function Step4Form({
  orgSlug,
  agentId,
  defaultValues,
}: {
  orgSlug: string;
  agentId: string;
  defaultValues?: Partial<Step4Data>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const form = useForm<Step4Data>({
    resolver: zodResolver(step4Schema),
    defaultValues: {
      ownerName: defaultValues?.ownerName ?? "",
      ownerEmail: defaultValues?.ownerEmail ?? "",
      backupOwnerName: defaultValues?.backupOwnerName ?? "",
      backupOwnerEmail: defaultValues?.backupOwnerEmail ?? "",
      escalationChain: defaultValues?.escalationChain ?? "",
      reviewerNotes: defaultValues?.reviewerNotes ?? "",
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    setSaved(false);
    setServerError(null);
    startTransition(async () => {
      const result = await saveIntakeStepAction(orgSlug, agentId, 4, values);
      if (!result.ok) {
        setServerError(result.error ?? "Could not save.");
        if (result.fieldErrors) {
          for (const [field, message] of Object.entries(result.fieldErrors)) {
            form.setError(field as keyof Step4Data, { type: "server", message });
          }
        }
        return;
      }
      setSaved(true);
      router.push(`/app/${orgSlug}/agents/${agentId}/intake/5`);
    });
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <FieldWrap label="Agent owner — name" htmlFor="ownerName" error={form.formState.errors.ownerName?.message}>
        <Input id="ownerName" {...form.register("ownerName")} />
      </FieldWrap>
      <FieldWrap
        label="Agent owner — email"
        htmlFor="ownerEmail"
        error={form.formState.errors.ownerEmail?.message}
        hint="If this matches a Glovebox user in your org, they'll be linked automatically."
      >
        <Input id="ownerEmail" type="email" {...form.register("ownerEmail")} />
      </FieldWrap>

      <FieldWrap label="Backup owner — name" htmlFor="backupOwnerName" error={form.formState.errors.backupOwnerName?.message}>
        <Input id="backupOwnerName" {...form.register("backupOwnerName")} />
      </FieldWrap>
      <FieldWrap label="Backup owner — email" htmlFor="backupOwnerEmail" error={form.formState.errors.backupOwnerEmail?.message}>
        <Input id="backupOwnerEmail" type="email" {...form.register("backupOwnerEmail")} />
      </FieldWrap>

      <FieldWrap
        label="Escalation chain"
        htmlFor="escalationChain"
        error={form.formState.errors.escalationChain?.message}
        hint="Who gets escalated to, in what order, when something goes wrong?"
      >
        <Textarea id="escalationChain" rows={3} {...form.register("escalationChain")} />
      </FieldWrap>

      <FieldWrap label="Reviewer notes" htmlFor="reviewerNotes" error={form.formState.errors.reviewerNotes?.message} hint="Optional">
        <Textarea id="reviewerNotes" rows={2} {...form.register("reviewerNotes")} />
      </FieldWrap>

      <StepNav orgSlug={orgSlug} agentId={agentId} step={4} pending={pending} serverError={serverError} saved={saved} />
    </form>
  );
}
