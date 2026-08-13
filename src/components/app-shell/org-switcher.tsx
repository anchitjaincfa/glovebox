"use client";

import Link from "next/link";
import { ChevronsUpDown, Check, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface OrgOption {
  id: string;
  name: string;
  slug: string;
  isReadOnly: boolean;
}

export function OrgSwitcher({ current, options }: { current: OrgOption; options: OrgOption[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-sidebar-accent">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold text-sidebar-foreground">{current.name}</span>
            {current.isReadOnly ? (
              <span className="text-[11px] text-muted-foreground">Sandbox</span>
            ) : (
              <span className="text-[11px] text-muted-foreground">Firm</span>
            )}
          </div>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Your firms</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((org) => (
          <DropdownMenuItem key={org.id} asChild>
            <Link href={`/app/${org.slug}/agents`} className="flex items-center gap-2">
              <Check className={cn("size-3.5", org.id === current.id ? "opacity-100" : "opacity-0")} />
              <span className="flex-1 truncate">{org.name}</span>
              {org.isReadOnly ? (
                <Badge variant="secondary" className="text-[10px]">
                  Sandbox
                </Badge>
              ) : null}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/app/onboarding" className="flex items-center gap-2">
            <Plus className="size-3.5" />
            <span>Create a firm</span>
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
