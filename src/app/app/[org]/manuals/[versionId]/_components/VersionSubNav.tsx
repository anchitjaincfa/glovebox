import Link from "next/link";
import { VersionStatusBadge } from "./badges";

const AUDIENCE_TABS = [
  { seg: "owner", label: "Owner" },
  { seg: "staff", label: "Staff" },
  { seg: "it", label: "IT / Security" },
] as const;

const UTILITY_TABS = [
  { seg: "gaps", label: "Gaps" },
  { seg: "review", label: "Review" },
] as const;

export function VersionSubNav({
  orgSlug,
  versionId,
  active,
  agentName,
  versionNo,
  tier,
  status,
}: {
  orgSlug: string;
  versionId: string;
  active: string;
  agentName: string;
  versionNo: number;
  tier: number;
  status: string;
}) {
  const base = `/app/${orgSlug}/manuals/${versionId}`;
  return (
    <div className="flex flex-col gap-3 border-b pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">{agentName}</h1>
          <p className="text-xs text-muted-foreground">
            Version {versionNo} · Tier {tier}
          </p>
        </div>
        <VersionStatusBadge status={status} />
      </div>
      <nav className="flex flex-wrap gap-1">
        {AUDIENCE_TABS.map((t) => (
          <TabLink key={t.seg} href={`${base}/${t.seg}`} active={active === t.seg} label={t.label} />
        ))}
        <span className="mx-1 self-center text-muted-foreground">·</span>
        {UTILITY_TABS.map((t) => (
          <TabLink key={t.seg} href={`${base}/${t.seg}`} active={active === t.seg} label={t.label} />
        ))}
      </nav>
    </div>
  );
}

function TabLink({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {label}
    </Link>
  );
}
