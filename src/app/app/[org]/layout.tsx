import { getSessionAndOrg, listMyOrgs } from "@/lib/org-context";
import { AppShell } from "@/components/app-shell/app-shell";

/**
 * The shared shell for every page under /app/[org]/**. Other modules'
 * pages render as `children` here — this layout owns auth/org resolution,
 * the sidebar, the org switcher, the user menu, and the sandbox banner.
 */
export default async function OrgAppLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ org: string }>;
}) {
  const { org: orgSlug } = await params;
  const ctx = await getSessionAndOrg(orgSlug);
  const myOrgs = await listMyOrgs(ctx.user.id);

  return (
    <AppShell ctx={ctx} orgOptions={myOrgs}>
      {children}
    </AppShell>
  );
}
