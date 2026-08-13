import type { DiffOp } from "@/lib/manual-diff";

export function DiffOpsView({ ops }: { ops: DiffOp[] }) {
  if (ops.length === 0 || ops.every((o) => o.type === "equal")) {
    return <p className="text-sm text-muted-foreground">No text changes.</p>;
  }
  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
      {ops.map((op, i) => {
        if (op.type === "equal") return <span key={i}>{op.text}</span>;
        if (op.type === "insert") {
          return (
            <span key={i} className="rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
              {op.text}
            </span>
          );
        }
        return (
          <span key={i} className="rounded bg-destructive/15 text-destructive line-through">
            {op.text}
          </span>
        );
      })}
    </p>
  );
}
