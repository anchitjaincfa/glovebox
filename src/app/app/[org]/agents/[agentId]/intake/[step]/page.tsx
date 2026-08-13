import Link from "next/link";
import { notFound } from "next/navigation";
import { resolveOrgContext, getAgentBySlugOrId, getIntakeAnswers, authorize } from "@/lib/agents";
import { STEP_KEYS, STEP_LABELS, stepKeyForNumber } from "@/lib/intake-schema";
import { OrgNotFoundOrUnauthorized, NotAuthorizedForAction } from "../../../_components/AccessMessage";
import { WizardStepRouter } from "./_wizard/WizardStepRouter";

export const dynamic = "force-dynamic";

export default async function IntakeStepPage({
  params,
}: {
  params: Promise<{ org: string; agentId: string; step: string }>;
}) {
  const { org: orgSlug, agentId, step: stepParam } = await params;
  const step = Number(stepParam);
  const stepKey = stepKeyForNumber(step);
  if (!Number.isInteger(step) || !stepKey) notFound();

  const ctx = await resolveOrgContext(orgSlug);
  if (!ctx) return <OrgNotFoundOrUnauthorized />;
  if (!(await authorize(ctx, "agents:edit"))) return <NotAuthorizedForAction action="edit this agent's intake" />;

  const agent = await getAgentBySlugOrId(ctx.orgId, agentId);
  if (!agent) notFound();

  const answers = await getIntakeAnswers(ctx.orgId, agent.id);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6">
        <Link href={`/app/${orgSlug}/agents/${agent.id}`} className="text-sm text-muted-foreground hover:text-foreground">
          ← {agent.name}
        </Link>
        <h1 className="mt-1 text-xl font-semibold text-foreground">{STEP_LABELS[stepKey]}</h1>
      </div>

      <ol className="mb-8 flex flex-wrap gap-2">
        {STEP_KEYS.map((key, i) => {
          const n = i + 1;
          const stepAnswers = answers[key];
          const started = !!stepAnswers && Object.keys(stepAnswers).length > 0;
          const isCurrent = n === step;
          return (
            <li key={key}>
              <Link
                href={`/app/${orgSlug}/agents/${agent.id}/intake/${n}`}
                className={[
                  "inline-flex h-7 items-center rounded-full px-3 text-xs font-medium transition-colors",
                  isCurrent
                    ? "bg-primary text-primary-foreground"
                    : started
                      ? "bg-muted text-foreground"
                      : "bg-transparent text-muted-foreground ring-1 ring-border",
                ].join(" ")}
              >
                {n}. {STEP_LABELS[key]}
              </Link>
            </li>
          );
        })}
      </ol>

      <WizardStepRouter orgSlug={orgSlug} agentId={agent.id} step={step} answers={answers} />
    </div>
  );
}
