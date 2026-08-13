import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import {
  resolveOrgContext,
  getAgentBySlugOrId,
  getIntakeAnswers,
  getManualSummary,
  getAgentOwners,
  intakeCompletionCount,
  TOTAL_INTAKE_STEPS,
  authorize,
} from "@/lib/agents";
import { scoreRisk } from "@/lib/risk-tier";
import { STEP_KEYS, STEP_LABELS, stepNumberForKey, type Step3Data } from "@/lib/intake-schema";
import { OrgNotFoundOrUnauthorized } from "../_components/AccessMessage";
import { RiskTierBadge, AgentStatusBadge } from "../_components/badges";
import { RetireAgentButton } from "./RetireAgentButton";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";

export const dynamic = "force-dynamic";

export default async function AgentOverviewPage({
  params,
}: {
  params: Promise<{ org: string; agentId: string }>;
}) {
  const { org: orgSlug, agentId } = await params;
  const ctx = await resolveOrgContext(orgSlug);
  if (!ctx) return <OrgNotFoundOrUnauthorized />;

  const agent = await getAgentBySlugOrId(ctx.orgId, agentId);
  if (!agent) notFound();

  const [answers, manualSummary, owners] = await Promise.all([
    getIntakeAnswers(ctx.orgId, agent.id),
    getManualSummary(ctx.orgId, agent.id),
    getAgentOwners(agent),
  ]);
  const peopleAnswers = answers.people;

  const step3 = answers.authority_autonomy as Partial<Step3Data> | undefined;
  const hasFullStep3 = !!(
    step3?.dataSensitivity &&
    step3?.autonomy &&
    step3?.reversibility &&
    step3?.externalExposure &&
    step3?.financialImpact
  );
  const breakdown = hasFullStep3
    ? scoreRisk({
        dataSensitivity: step3!.dataSensitivity!,
        autonomy: step3!.autonomy!,
        reversibility: step3!.reversibility!,
        externalExposure: step3!.externalExposure!,
        financialImpact: step3!.financialImpact!,
      })
    : null;

  const completedSteps = intakeCompletionCount(answers);
  const canEdit = await authorize(ctx, "agents:edit");
  const canRetire = await authorize(ctx, "agents:retire");

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-foreground">{agent.name}</h1>
            <AgentStatusBadge status={agent.status} />
            <RiskTierBadge tier={agent.riskTier} />
          </div>
          {agent.purpose && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{agent.purpose}</p>}
        </div>
        <div className="flex gap-2">
          {canEdit && (
            <Button asChild variant="outline">
              <Link href={`/app/${orgSlug}/agents/${agent.id}/intake/1`}>Edit intake</Link>
            </Button>
          )}
          <Button asChild>
            <Link href={`/app/${orgSlug}/agents/${agent.id}/generate`}>Generate manual</Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Identity</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <Field label="Vendor" value={agent.vendor} />
            <Field label="Model" value={agent.modelFamily} />
            <Field label="Business function" value={agent.businessFunction} />
            <Field label="Deployment surface" value={agent.deploymentSurface} />
            <Field label="Go-live date" value={agent.goLiveOn ? format(new Date(agent.goLiveOn), "MMM d, yyyy") : null} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Accountability</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <Field label="Owner" value={owners.owner?.name ?? owners.owner?.email ?? peopleAnswers?.ownerName ?? null} />
            <Field label="Backup owner" value={owners.backupOwner?.name ?? owners.backupOwner?.email ?? peopleAnswers?.backupOwnerName ?? null} />
            <Field label="Escalation chain" value={peopleAnswers?.escalationChain ?? null} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Intake progress</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                <span>
                  {completedSteps} of {TOTAL_INTAKE_STEPS} steps started
                </span>
              </div>
              <Progress value={(completedSteps / TOTAL_INTAKE_STEPS) * 100} />
            </div>
            <ul className="grid gap-1">
              {STEP_KEYS.map((key, i) => {
                const started = answers[key] && Object.keys(answers[key] as object).length > 0;
                return (
                  <li key={key} className="flex items-center justify-between">
                    <Link href={`/app/${orgSlug}/agents/${agent.id}/intake/${stepNumberForKey(key)}`} className="text-primary hover:underline">
                      {i + 1}. {STEP_LABELS[key]}
                    </Link>
                    <span className="text-xs text-muted-foreground">{started ? "started" : "not started"}</span>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Risk tier and rationale</CardTitle>
          </CardHeader>
          <CardContent>
            {breakdown ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                <ScoreFactor label="Data sensitivity" value={breakdown.dataSensitivity.value} points={breakdown.dataSensitivity.points} />
                <ScoreFactor label="Autonomy" value={breakdown.autonomy.value} points={breakdown.autonomy.points} />
                <ScoreFactor label="Reversibility" value={breakdown.reversibility.value} points={breakdown.reversibility.points} />
                <ScoreFactor label="External exposure" value={breakdown.externalExposure.value} points={breakdown.externalExposure.points} />
                <ScoreFactor label="Financial impact" value={breakdown.financialImpact.value} points={breakdown.financialImpact.points} />
                <div className="col-span-full mt-2 flex items-center justify-between border-t border-border pt-3">
                  <span className="text-sm text-muted-foreground">
                    Total {breakdown.total} → Tier {breakdown.tier} · review every {breakdown.reviewCadenceDays} days
                  </span>
                  <RiskTierBadge tier={breakdown.tier} />
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Complete{" "}
                <Link href={`/app/${orgSlug}/agents/${agent.id}/intake/3`} className="text-primary hover:underline">
                  Authority and autonomy
                </Link>{" "}
                to compute this agent&apos;s risk tier.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Manual</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {manualSummary ? (
              <div className="grid gap-2">
                <p className="text-muted-foreground">{manualSummary.versionCount} version(s) on record.</p>
                <Button asChild variant="outline" size="sm" className="w-fit">
                  <Link href={`/app/${orgSlug}/manuals/${manualSummary.manualId}`}>View manual</Link>
                </Button>
              </div>
            ) : (
              <p className="text-muted-foreground">No manual generated yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Danger zone</CardTitle>
          </CardHeader>
          <CardContent>
            {canRetire && agent.status !== "retired" ? (
              <RetireAgentButton orgSlug={orgSlug} agentId={agent.id} />
            ) : (
              <p className="text-sm text-muted-foreground">{agent.status === "retired" ? "This agent is retired." : "Only owners and admins can retire an agent."}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Separator className="my-8" />
      <p className="text-xs text-muted-foreground">
        Agent ID <code className="rounded bg-muted px-1 py-0.5">{agent.id}</code> · slug <code className="rounded bg-muted px-1 py-0.5">{agent.slug}</code>
      </p>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right text-foreground">{value || "—"}</span>
    </div>
  );
}

function ScoreFactor({ label, value, points }: { label: string; value: string; points: number }) {
  return (
    <div className="rounded-lg bg-muted/50 p-2.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm font-medium text-foreground">{value.replace(/_/g, " ")}</div>
      <div className="text-xs text-muted-foreground">+{points}</div>
    </div>
  );
}
