import { resolveOrgContext } from "@/lib/agents";
import { ARCHETYPES } from "@/lib/archetypes";
import { OrgNotFoundOrUnauthorized, NotAuthorizedForAction } from "../_components/AccessMessage";
import { authorize } from "@/lib/agents";
import { createAgentFromArchetypeFormAction } from "../actions";

export default async function NewAgentPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: orgSlug } = await params;
  const ctx = await resolveOrgContext(orgSlug);
  if (!ctx) return <OrgNotFoundOrUnauthorized />;
  if (!(await authorize(ctx, "agents:create"))) return <NotAuthorizedForAction action="create agents" />;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-foreground">Add an agent</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Start from the closest template — it prefills about 40% of the intake — or start blank. Everything stays editable.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ARCHETYPES.map((a) => (
          <form key={a.key} action={createAgentFromArchetypeFormAction.bind(null, orgSlug, a.key)}>
            <button
              type="submit"
              className="flex h-full w-full flex-col gap-1.5 rounded-xl bg-card p-4 text-left text-sm ring-1 ring-foreground/10 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-medium text-foreground">{a.cardTitle}</span>
              <span className="text-muted-foreground">{a.cardDescription}</span>
            </button>
          </form>
        ))}

        <form action={createAgentFromArchetypeFormAction.bind(null, orgSlug, null)}>
          <button
            type="submit"
            className="flex h-full w-full flex-col items-start justify-center gap-1.5 rounded-xl border border-dashed border-border p-4 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="font-medium text-foreground">Start blank</span>
            <span className="text-muted-foreground">No template — answer all six intake steps from scratch.</span>
          </button>
        </form>
      </div>
    </div>
  );
}
