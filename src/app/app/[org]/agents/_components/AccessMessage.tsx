import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * Shared inline fallback for the three ways context resolution can fail:
 * no session, no org with that slug, or no active membership. Never throw
 * — always render this instead so the page degrades gracefully.
 */
export function AccessMessage({ title, description }: { title: string; description: string }) {
  return (
    <div className="mx-auto max-w-lg py-16">
      <Alert>
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{description}</AlertDescription>
      </Alert>
    </div>
  );
}

export function OrgNotFoundOrUnauthorized() {
  return (
    <AccessMessage
      title="Can't open this organization"
      description="Either this organization doesn't exist, you're not signed in, or you're not an active member of it. Sign in and try again."
    />
  );
}

export function NotAuthorizedForAction({ action }: { action: string }) {
  return <AccessMessage title="Not authorized" description={`Your role does not have permission to ${action}.`} />;
}
