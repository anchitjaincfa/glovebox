import { ArrowRight } from "lucide-react";

const STEPS = [
  { key: "generate", label: "generate", detail: "One streamed model call, grounded in intake." },
  { key: "gap", label: "gap", detail: "Every ungrounded claim named, not smoothed over." },
  { key: "bind", label: "bind", detail: "Evidence hashed and bound to the claim it proves." },
  { key: "certify", label: "certify", detail: "Named human, step-up re-auth, one transaction." },
  { key: "verify", label: "verify", detail: "Offline, no account, same hash either place." },
  { key: "deny-and-explain", label: "deny & explain", detail: "Wrong role gets a 403 and a reason, not a workaround." },
];

export function SpineSteps() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-stretch sm:justify-center sm:gap-2">
      {STEPS.map((s, i) => (
        <div key={s.key} className="flex items-stretch gap-2">
          <div className="flex min-w-[9.5rem] flex-col gap-1 rounded-lg border border-border bg-card px-3 py-2.5">
            <span className="font-mono text-sm font-semibold text-foreground">{s.label}</span>
            <span className="text-xs text-muted-foreground">{s.detail}</span>
          </div>
          {i < STEPS.length - 1 && (
            <ArrowRight className="hidden size-4 shrink-0 self-center text-muted-foreground/50 sm:block" />
          )}
        </div>
      ))}
    </div>
  );
}
