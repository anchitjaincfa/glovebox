import { formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getMembersPageData, inviteMemberAction, removeMemberAction, revokeInviteAction } from "./actions";
import { MemberRoleSelect } from "./role-select";

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  editor: "Editor",
  reviewer: "Reviewer",
  viewer: "Staff (viewer)",
  auditor: "Auditor",
};

const ROLE_OPTIONS = ["owner", "admin", "editor", "reviewer", "viewer", "auditor"] as const;

export default async function MembersSettingsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: orgSlug } = await params;
  const { ctx, members, invites } = await getMembersPageData(orgSlug);
  const canManage = ctx.role === "owner" || ctx.role === "admin";
  const now = new Date();
  const pendingInvites = invites.filter((inv) => !inv.acceptedAt && inv.expiresAt.getTime() > now.getTime());

  const inviteAction = inviteMemberAction.bind(null, orgSlug);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Members</h1>
        <p className="text-sm text-muted-foreground">Who has access to {ctx.org.name} and what they can do.</p>
      </div>

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invite someone</CardTitle>
            <CardDescription>They&apos;ll get an email with a one-time link that signs them in and joins the firm.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={inviteAction} className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex flex-1 flex-col gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" placeholder="colleague@yourfirm.com" required />
              </div>
              <div className="flex flex-col gap-1.5 sm:w-48">
                <Label htmlFor="role">Role</Label>
                <Select name="role" defaultValue="viewer">
                  <SelectTrigger id="role" className="w-full">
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
              </div>
              <Button type="submit">Send invite</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Active members</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => {
                const isSelf = m.userId === ctx.user.id;
                async function remove() {
                  "use server";
                  await removeMemberAction(orgSlug, m.id);
                }
                return (
                  <TableRow key={m.id}>
                    <TableCell className="font-medium">
                      {m.name ?? "—"}
                      {isSelf ? <span className="ml-1.5 text-xs text-muted-foreground">(you)</span> : null}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{m.email}</TableCell>
                    <TableCell>
                      {canManage && !isSelf ? (
                        <MemberRoleSelect orgSlug={orgSlug} membershipId={m.id} defaultRole={m.role} />
                      ) : (
                        <Badge variant="outline">{ROLE_LABEL[m.role] ?? m.role}</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={m.status === "active" ? "secondary" : "outline"}>{m.status}</Badge>
                    </TableCell>
                    {canManage ? (
                      <TableCell className="text-right">
                        {!isSelf && m.status === "active" ? (
                          <form action={remove}>
                            <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                              Remove
                            </Button>
                          </form>
                        ) : null}
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {pendingInvites.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pending invites</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Expires</TableHead>
                  {canManage ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingInvites.map((inv) => {
                  async function revoke() {
                    "use server";
                    await revokeInviteAction(orgSlug, inv.id);
                  }
                  return (
                    <TableRow key={inv.id}>
                      <TableCell>{inv.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{ROLE_LABEL[inv.role] ?? inv.role}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatDistanceToNow(inv.expiresAt, { addSuffix: true })}
                      </TableCell>
                      {canManage ? (
                        <TableCell className="text-right">
                          <form action={revoke}>
                            <Button type="submit" variant="ghost" size="sm">
                              Revoke
                            </Button>
                          </form>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
