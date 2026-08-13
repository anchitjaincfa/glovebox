"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { step3Schema, STEP3_PII_SCAN_FIELDS, type Step3Data } from "@/lib/intake-schema";
import { scanFieldsForPii } from "@/lib/pii-scan";
import { scoreRisk } from "@/lib/risk-tier";
import { saveIntakeStepAction } from "@/app/app/[org]/agents/actions";
import { FieldWrap } from "./FormField";
import { StepNav } from "./StepNav";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

// Point values mirror the locked table in src/lib/risk-tier.ts / docs/PLAN.md §8
// Step 2. Shown here so a partner can see exactly why an answer costs what it costs.
const DATA_SENSITIVITY_OPTIONS: Array<{ value: Step3Data["dataSensitivity"]; label: string; points: number }> = [
  { value: "none", label: "No client or business data", points: 0 },
  { value: "business", label: "Business data, non-sensitive", points: 2 },
  { value: "pii", label: "Personal information (PII)", points: 4 },
  { value: "ssn_tin_or_payroll", label: "SSN / TIN / payroll data", points: 6 },
];
const AUTONOMY_OPTIONS: Array<{ value: Step3Data["autonomy"]; label: string; points: number }> = [
  { value: "suggests", label: "Suggests — a human decides and does everything", points: 0 },
  { value: "drafts", label: "Drafts — produces output a human sends/uses", points: 1 },
  { value: "acts_with_approval", label: "Acts with approval — takes action after human sign-off", points: 3 },
  { value: "acts_autonomously", label: "Acts autonomously — no human in the loop", points: 6 },
];
const REVERSIBILITY_OPTIONS: Array<{ value: Step3Data["reversibility"]; label: string; points: number }> = [
  { value: "full", label: "Fully reversible", points: 0 },
  { value: "effortful", label: "Reversible with effort", points: 2 },
  { value: "irreversible", label: "Irreversible", points: 5 },
];
const EXTERNAL_EXPOSURE_OPTIONS: Array<{ value: Step3Data["externalExposure"]; label: string; points: number }> = [
  { value: "internal", label: "Internal only", points: 0 },
  { value: "deliverable", label: "Becomes a client deliverable", points: 3 },
  { value: "external_send", label: "Sends directly to a client or third party", points: 5 },
];
const FINANCIAL_IMPACT_OPTIONS: Array<{ value: Step3Data["financialImpact"]; label: string; points: number }> = [
  { value: "none", label: "No financial impact", points: 0 },
  { value: "internal", label: "Internal financials only", points: 2 },
  { value: "client_financials", label: "Client financials", points: 4 },
  { value: "filed_or_remitted", label: "Filed or remitted to a third party", points: 6 },
];

function FactorRadioGroup<V extends string>({
  name,
  label,
  options,
  value,
  onChange,
  error,
}: {
  name: string;
  label: string;
  options: Array<{ value: V; label: string; points: number }>;
  value?: V;
  onChange: (v: V) => void;
  error?: string;
}) {
  return (
    <FieldWrap label={label} htmlFor={name} error={error}>
      <RadioGroup value={value} onValueChange={(v) => onChange(v as V)} id={name}>
        {options.map((o) => (
          <div key={o.value} className="flex items-center gap-2">
            <RadioGroupItem value={o.value} id={`${name}-${o.value}`} />
            <Label htmlFor={`${name}-${o.value}`} className="flex-1 cursor-pointer font-normal">
              {o.label}
            </Label>
            <span className="text-xs text-muted-foreground">+{o.points}</span>
          </div>
        ))}
      </RadioGroup>
    </FieldWrap>
  );
}

export function Step3Form({
  orgSlug,
  agentId,
  defaultValues,
}: {
  orgSlug: string;
  agentId: string;
  defaultValues?: Partial<Step3Data>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const form = useForm<Step3Data>({
    resolver: zodResolver(step3Schema),
    defaultValues: {
      dataSensitivity: defaultValues?.dataSensitivity,
      autonomy: defaultValues?.autonomy,
      reversibility: defaultValues?.reversibility,
      externalExposure: defaultValues?.externalExposure,
      financialImpact: defaultValues?.financialImpact,
      approvedActions: defaultValues?.approvedActions ?? "",
      redLines: defaultValues?.redLines ?? "",
      hitlPoints: defaultValues?.hitlPoints ?? "",
    },
  });

  const watched = form.watch();
  const canScore =
    !!watched.dataSensitivity && !!watched.autonomy && !!watched.reversibility && !!watched.externalExposure && !!watched.financialImpact;
  const liveBreakdown = canScore
    ? scoreRisk({
        dataSensitivity: watched.dataSensitivity!,
        autonomy: watched.autonomy!,
        reversibility: watched.reversibility!,
        externalExposure: watched.externalExposure!,
        financialImpact: watched.financialImpact!,
      })
    : null;

  const onSubmit = form.handleSubmit((values) => {
    setSaved(false);
    setServerError(null);

    // Code-only PII pre-check, client-side for instant feedback. The server
    // action re-runs this — this is a UX shortcut, not the enforcement point.
    const scanFields: Record<string, string> = {};
    for (const f of STEP3_PII_SCAN_FIELDS) scanFields[f] = values[f];
    const scan = scanFieldsForPii(scanFields);
    if (scan.blocked) {
      const first = scan.findings[0];
      form.setError(first.field as keyof Step3Data, {
        type: "pii",
        message: `This looks like it contains ${first.label}. Describe the control, don't paste the value.`,
      });
      setServerError(`Remove what looks like ${first.label} from "${first.field}" before saving.`);
      return;
    }

    startTransition(async () => {
      const result = await saveIntakeStepAction(orgSlug, agentId, 3, values);
      if (!result.ok) {
        setServerError(result.error ?? "Could not save.");
        if (result.fieldErrors) {
          for (const [field, message] of Object.entries(result.fieldErrors)) {
            form.setError(field as keyof Step3Data, { type: "server", message });
          }
        }
        if (result.piiFindings?.length) {
          form.setError(result.piiFindings[0].field as keyof Step3Data, { type: "pii", message: result.error });
        }
        return;
      }
      setSaved(true);
      router.push(`/app/${orgSlug}/agents/${agentId}/intake/4`);
    });
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      {liveBreakdown && (
        <div className="rounded-xl bg-muted/50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">Live risk score</span>
            <span className="text-sm text-foreground">
              {liveBreakdown.total} points → <strong>Tier {liveBreakdown.tier}</strong> · review every {liveBreakdown.reviewCadenceDays} days
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Recomputes as you change any answer below — this is exactly what gets persisted.</p>
        </div>
      )}

      <FactorRadioGroup
        name="dataSensitivity"
        label="Data sensitivity"
        options={DATA_SENSITIVITY_OPTIONS}
        value={watched.dataSensitivity}
        onChange={(v) => form.setValue("dataSensitivity", v, { shouldValidate: true })}
        error={form.formState.errors.dataSensitivity?.message}
      />
      <FactorRadioGroup
        name="autonomy"
        label="Autonomy"
        options={AUTONOMY_OPTIONS}
        value={watched.autonomy}
        onChange={(v) => form.setValue("autonomy", v, { shouldValidate: true })}
        error={form.formState.errors.autonomy?.message}
      />
      <FactorRadioGroup
        name="reversibility"
        label="Reversibility"
        options={REVERSIBILITY_OPTIONS}
        value={watched.reversibility}
        onChange={(v) => form.setValue("reversibility", v, { shouldValidate: true })}
        error={form.formState.errors.reversibility?.message}
      />
      <FactorRadioGroup
        name="externalExposure"
        label="External exposure"
        options={EXTERNAL_EXPOSURE_OPTIONS}
        value={watched.externalExposure}
        onChange={(v) => form.setValue("externalExposure", v, { shouldValidate: true })}
        error={form.formState.errors.externalExposure?.message}
      />
      <FactorRadioGroup
        name="financialImpact"
        label="Financial impact"
        options={FINANCIAL_IMPACT_OPTIONS}
        value={watched.financialImpact}
        onChange={(v) => form.setValue("financialImpact", v, { shouldValidate: true })}
        error={form.formState.errors.financialImpact?.message}
      />

      <FieldWrap
        label="Approved actions"
        htmlFor="approvedActions"
        error={form.formState.errors.approvedActions?.message}
        hint="What is this agent cleared to do? Describe controls, never paste an actual SSN/TIN/account number."
      >
        <Textarea id="approvedActions" rows={3} {...form.register("approvedActions")} />
      </FieldWrap>

      <FieldWrap label="Red lines" htmlFor="redLines" error={form.formState.errors.redLines?.message} hint="What must it never do?">
        <Textarea id="redLines" rows={3} {...form.register("redLines")} />
      </FieldWrap>

      <FieldWrap
        label="Human-in-the-loop points"
        htmlFor="hitlPoints"
        error={form.formState.errors.hitlPoints?.message}
        hint="Every point a human must intervene before output is used"
      >
        <Textarea id="hitlPoints" rows={3} {...form.register("hitlPoints")} />
      </FieldWrap>

      <StepNav orgSlug={orgSlug} agentId={agentId} step={3} pending={pending} serverError={serverError} saved={saved} />
    </form>
  );
}
