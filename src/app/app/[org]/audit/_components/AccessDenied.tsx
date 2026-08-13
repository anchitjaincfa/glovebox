import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/** Renders policy.ts's own deny — literally the rule string that fired, no interpretation. */
export function AccessDenied({ action, rule }: { action: string; rule: string }) {
  return (
    <div className="mx-auto max-w-lg py-16">
      <Alert variant="destructive">
        <AlertTitle>Not authorized</AlertTitle>
        <AlertDescription>
          Your role does not have permission to {action}.
          <div className="mt-2 font-mono text-xs opacity-80">policy rule: {rule}</div>
        </AlertDescription>
      </Alert>
    </div>
  );
}
