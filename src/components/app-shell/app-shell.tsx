import { FlaskConical } from "lucide-react";
import type { OrgContext } from "@/lib/org-context";
import { SidebarNav } from "./sidebar-nav";
import { OrgSwitcher, type OrgOption } from "./org-switcher";
import { UserMenu } from "./user-menu";
import { MobileNav } from "./mobile-nav";

export function AppShell({
  ctx,
  orgOptions,
  children,
}: {
  ctx: OrgContext;
  orgOptions: OrgOption[];
  children: React.ReactNode;
}) {
  const current: OrgOption = {
    id: ctx.org.id,
    name: ctx.org.name,
    slug: ctx.org.slug,
    isReadOnly: ctx.org.isReadOnly,
  };

  return (
    <div className="flex min-h-screen w-full">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground md:flex">
        <div className="border-b p-3">
          <OrgSwitcher current={current} options={orgOptions} />
        </div>
        <div className="flex-1 overflow-y-auto py-3">
          <SidebarNav orgSlug={ctx.org.slug} />
        </div>
        <div className="border-t p-2">
          <UserMenu orgSlug={ctx.org.slug} name={ctx.user.name} email={ctx.user.email} role={ctx.role} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="flex items-center gap-2 border-b px-3 py-2.5 md:hidden">
          <MobileNav
            orgSlug={ctx.org.slug}
            current={current}
            options={orgOptions}
            name={ctx.user.name}
            email={ctx.user.email}
            role={ctx.role}
          />
          <span className="truncate font-semibold">{ctx.org.name}</span>
        </header>

        {ctx.org.isReadOnly ? (
          <div className="flex items-center gap-2 border-b bg-amber-500/10 px-4 py-2 text-sm text-amber-700 dark:text-amber-400">
            <FlaskConical className="size-4 shrink-0" />
            <span>
              <span className="font-medium">Sandbox — read-only.</span> This organization&apos;s data is fictional
              demo/seed data.
            </span>
          </div>
        ) : null}

        <main className="min-w-0 flex-1 overflow-x-hidden p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
