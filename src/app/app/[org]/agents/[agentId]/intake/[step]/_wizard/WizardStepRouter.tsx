import type { IntakeAnswers } from "@/lib/intake-schema";
import { Step1Form } from "./Step1Form";
import { Step2Form } from "./Step2Form";
import { Step3Form } from "./Step3Form";
import { Step4Form } from "./Step4Form";
import { Step5Form } from "./Step5Form";
import { Step6Form } from "./Step6Form";

export function WizardStepRouter({
  orgSlug,
  agentId,
  step,
  answers,
}: {
  orgSlug: string;
  agentId: string;
  step: number;
  answers: IntakeAnswers;
}) {
  switch (step) {
    case 1:
      return <Step1Form orgSlug={orgSlug} agentId={agentId} defaultValues={answers.identity} />;
    case 2:
      return <Step2Form orgSlug={orgSlug} agentId={agentId} defaultValues={answers.data_systems} />;
    case 3:
      return <Step3Form orgSlug={orgSlug} agentId={agentId} defaultValues={answers.authority_autonomy} />;
    case 4:
      return <Step4Form orgSlug={orgSlug} agentId={agentId} defaultValues={answers.people} />;
    case 5:
      return <Step5Form orgSlug={orgSlug} agentId={agentId} defaultValues={answers.vendor_contracts} />;
    case 6:
      return <Step6Form orgSlug={orgSlug} agentId={agentId} defaultValues={answers.controls_evidence} />;
    default:
      return null;
  }
}
