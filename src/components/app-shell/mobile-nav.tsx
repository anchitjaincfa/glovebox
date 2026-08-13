"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SidebarNav } from "./sidebar-nav";
import { OrgSwitcher, type OrgOption } from "./org-switcher";
import { UserMenu } from "./user-menu";

export function MobileNav({
  orgSlug,
  current,
  options,
  name,
  email,
  role,
}: {
  orgSlug: string;
  current: OrgOption;
  options: OrgOption[];
  name: string | null;
  email: string;
  role: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
        <Menu className="size-5" />
      </Button>
      <SheetContent side="left" className="flex w-72 flex-col gap-0 p-0">
        <SheetHeader className="border-b px-3 py-3">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <OrgSwitcher current={current} options={options} />
        </SheetHeader>
        <div className="flex-1 overflow-y-auto py-3">
          <SidebarNav orgSlug={orgSlug} onNavigate={() => setOpen(false)} />
        </div>
        <div className="border-t px-2 py-2">
          <UserMenu orgSlug={orgSlug} name={name} email={email} role={role} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
