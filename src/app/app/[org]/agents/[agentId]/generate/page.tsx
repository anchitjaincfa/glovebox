import { notFound } from "next/navigation";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getAgentBySlugOrId } from "@/lib/agents";
import { hasAnthropicKey } from "@/lib/ai/client";
import { NotAuthorizedForAction } from "../../_components/AccessMessage";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { GenerateRunner } from "./GenerateRunner";

export const dynamic = "force-dynamic";

export default async function GenerateManualPage({ params }: { params: Promise<{ org: string; agentId: string }> }) {
  const { org: orgSlug, agentId } = await params;
  const ctx = await getSessionAndOrg(orgSlug); // redirects to /login or /app on failure

  const agent = await getAgentBySlugOrId(ctx.org.id, agentId);
  if (!agent) notFound();

  const authz = await authorize(ctx, "manual.generate", { id: agent.id });
  if (authz.decision === "deny") {
    return <NotAuthorizedForAction action="generate this agent's manual" />;
  }

  if (!hasAnthropicKey()) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Alert>
          <AlertTitle>Live generation needs an Anthropic API key</AlertTitle>
          <AlertDescription>
            Add <code className="rounded bg-muted px-1 py-0.5">ANTHROPIC_API_KEY</code> to this environment to draft manuals for{" "}
            <strong>{agent.name}</strong>. The seeded demo org already has certified manuals to explore in the meantime.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <GenerateRunner orgSlug={orgSlug} agentId={agent.id} agentName={agent.name} />
    </div>
  );
}
