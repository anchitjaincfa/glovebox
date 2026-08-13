"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const TOOLTIP_STYLE = {
  background: "var(--color-card)",
  border: "1px solid var(--color-border)",
  borderRadius: "var(--radius-md)",
  fontSize: "12px",
  color: "var(--color-foreground)",
};

export interface TierCoverageDatum {
  tier: string;
  certified: number;
  remaining: number;
}

/** Stacked bar per risk tier: certified (strong fill) vs not-yet-certified (faint fill) out of the tier's total. */
export function TierCoverageChart({ data }: { data: TierCoverageDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
        <XAxis dataKey="tier" tickLine={false} axisLine={false} tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }} width={28} />
        <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "var(--color-muted)", opacity: 0.4 }} />
        <Legend wrapperStyle={{ fontSize: 12, color: "var(--color-muted-foreground)" }} />
        <Bar dataKey="certified" stackId="tier" fill="var(--color-foreground)" name="Certified" radius={[0, 0, 0, 0]} maxBarSize={56} />
        <Bar dataKey="remaining" stackId="tier" fill="var(--color-muted)" name="Not yet certified" radius={[4, 4, 0, 0]} maxBarSize={56} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export interface StatusDatum {
  status: string;
  count: number;
  color: string;
}

/** Pie of agent status distribution — colors passed in so the page can keep the status→color mapping in one place. */
export function StatusBreakdownChart({ data }: { data: StatusDatum[] }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  if (total === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
        No agents recorded yet.
      </div>
    );
  }
  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Tooltip contentStyle={TOOLTIP_STYLE} />
        <Legend wrapperStyle={{ fontSize: 12, color: "var(--color-muted-foreground)" }} />
        <Pie data={data} dataKey="count" nameKey="status" innerRadius={48} outerRadius={78} paddingAngle={2} stroke="var(--color-card)" strokeWidth={2}>
          {data.map((d) => (
            <Cell key={d.status} fill={d.color} />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
