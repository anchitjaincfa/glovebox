import type { LucideIcon } from "lucide-react";
import {
  Bot,
  FileCheck2,
  ShieldAlert,
  ClipboardCheck,
  BookOpen,
  ScrollText,
  Link2,
  Gauge,
  Settings,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

/**
 * The app shell's sidebar. Several of these routes are built by other
 * modules and don't exist yet — that's expected. Next.js just won't
 * resolve them until those modules land their pages; the link itself is
 * always safe to render.
 */
export function navItems(orgSlug: string): NavItem[] {
  const base = `/app/${orgSlug}`;
  return [
    { label: "Agents", href: `${base}/agents`, icon: Bot },
    { label: "Evidence", href: `${base}/evidence`, icon: FileCheck2 },
    { label: "Exceptions", href: `${base}/exceptions`, icon: ShieldAlert },
    { label: "Acknowledgements", href: `${base}/acknowledgements`, icon: ClipboardCheck },
    { label: "Knowledge base", href: `${base}/kb`, icon: BookOpen },
    { label: "Audit", href: `${base}/audit`, icon: ScrollText },
    { label: "Ledger", href: `${base}/ledger`, icon: Link2 },
    { label: "Readiness", href: `${base}/reports/readiness`, icon: Gauge },
    { label: "Settings", href: `${base}/settings/org`, icon: Settings },
  ];
}
