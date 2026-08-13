"use client";

import { useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { changeMemberRoleAction } from "./actions";

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  editor: "Editor",
  reviewer: "Reviewer",
  viewer: "Staff (viewer)",
  auditor: "Auditor",
};

const ROLE_OPTIONS = ["owner", "admin", "editor", "reviewer", "viewer", "auditor"] as const;

/** Inline role editor for a member row — changes take effect immediately (no submit button). */
export function MemberRoleSelect({
  orgSlug,
  membershipId,
  defaultRole,
}: {
  orgSlug: string;
  membershipId: string;
  defaultRole: string;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <Select
      defaultValue={defaultRole}
      disabled={isPending}
      onValueChange={(value) => {
        startTransition(async () => {
          await changeMemberRoleAction(orgSlug, membershipId, value);
        });
      }}
    >
      <SelectTrigger className="h-8 w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ROLE_OPTIONS.map((r) => (
          <SelectItem key={r} value={r}>
            {ROLE_LABEL[r]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
