"use client";

import { useActionState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { submitPilotApplication, type PilotFormState } from "@/app/(marketing)/pilot/actions";

const initialState: PilotFormState = { status: "idle" };

export function PilotForm() {
  const [state, formAction, pending] = useActionState(submitPilotApplication, initialState);

  if (state.status === "success") {
    return (
      <Alert className="mx-auto max-w-lg text-left">
        <CheckCircle2 className="text-foreground" />
        <AlertTitle>Application received.</AlertTitle>
        <AlertDescription>
          We review pilot applications by hand, in order, against the five open slots. Expect a
          reply from a founder, not a queue, within a few business days.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form action={formAction} className="mx-auto flex max-w-lg flex-col gap-4 text-left">
      {state.status === "error" && state.message && (
        <Alert variant="destructive">
          <AlertTitle>Could not submit</AlertTitle>
          <AlertDescription>{state.message}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor="name">Your name</Label>
        <Input id="name" name="name" autoComplete="name" required maxLength={200} aria-invalid={!!state.fieldErrors?.name} />
        {state.fieldErrors?.name && <p className="text-xs text-destructive">{state.fieldErrors.name}</p>}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="firm">Firm name</Label>
        <Input id="firm" name="firm" autoComplete="organization" required maxLength={200} aria-invalid={!!state.fieldErrors?.firm} />
        {state.fieldErrors?.firm && <p className="text-xs text-destructive">{state.fieldErrors.firm}</p>}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="email">Work email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!state.fieldErrors?.email} />
        {state.fieldErrors?.email && <p className="text-xs text-destructive">{state.fieldErrors.email}</p>}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="agentCount">Roughly how many AI agents does your firm run today?</Label>
        <Input
          id="agentCount"
          name="agentCount"
          placeholder="e.g. 5, or “not sure, that's the problem”"
          required
          maxLength={80}
          aria-invalid={!!state.fieldErrors?.agentCount}
        />
        {state.fieldErrors?.agentCount && (
          <p className="text-xs text-destructive">{state.fieldErrors.agentCount}</p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="message">Anything else worth knowing (optional)</Label>
        <Textarea id="message" name="message" rows={4} maxLength={4000} />
      </div>

      <Button type="submit" disabled={pending} size="lg" className="mt-2">
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Submitting…" : "Submit application"}
      </Button>
      <p className="text-xs text-muted-foreground">
        Five slots, reviewed by hand. We will never sell or share what you send here.
      </p>
    </form>
  );
}
