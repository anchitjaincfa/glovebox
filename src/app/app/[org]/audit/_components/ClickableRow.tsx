"use client";

import { useRouter } from "next/navigation";
import { TableRow } from "@/components/ui/table";

/** Local copy of the agents module's ClickableRow — kept in-module to avoid cross-module coupling. */
export function ClickableRow({ href, children }: { href: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <TableRow
      className="cursor-pointer"
      tabIndex={0}
      onClick={() => router.push(href)}
      onKeyDown={(e) => {
        if (e.key === "Enter") router.push(href);
      }}
    >
      {children}
    </TableRow>
  );
}
