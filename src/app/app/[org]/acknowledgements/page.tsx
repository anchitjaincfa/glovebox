import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { acknowledgements, agents, manuals, memberships, users } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Check } from "lucide-react";

export const dynamic = "force-dynamic";

const AUDIENCE_LABEL: Record<string, string> = { owner: "O", staff: "S", it: "IT" };

export default async function AcknowledgementsPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: orgSlug } = await params;
  const ctx = await getSessionAndOrg(orgSlug);
  const authz = await authorize(ctx, "acknowledgement.list");

  if (authz.decision === "deny") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Your role (<span className="font-medium text-foreground">{ctx.role}</span>) cannot view this page.
      </div>
    );
  }

  const certifiedManuals = await db
    .select({ agentId: manuals.agentId, currentVersionId: manuals.currentVersionId, agentName: agents.name })
    .from(manuals)
    .innerJoin(agents, eq(agents.id, manuals.agentId))
    .where(and(eq(manuals.orgId, ctx.org.id), isNotNull(manuals.currentVersionId)));

  const members = await db
    .select({ userId: memberships.userId, role: memberships.role, name: users.name, email: users.email })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.orgId, ctx.org.id), eq(memberships.status, "active")))
    .then((rows) => rows.filter((r) => r.role !== "auditor"))
    .then((rows) => rows.sort((a, b) => (a.name ?? a.email).localeCompare(b.name ?? b.email)));

  const versionIds = certifiedManuals.map((m) => m.currentVersionId).filter((x): x is string => !!x);
  const acks = versionIds.length
    ? await db
        .select({ userId: acknowledgements.userId, versionId: acknowledgements.versionId, audience: acknowledgements.audience })
        .from(acknowledgements)
        .where(inArray(acknowledgements.versionId, versionIds))
    : [];

  const ackKey = (userId: string, versionId: string) => `${userId}::${versionId}`;
  const acksByCell = new Map<string, string[]>();
  for (const a of acks) {
    const k = ackKey(a.userId, a.versionId);
    const arr = acksByCell.get(k) ?? [];
    arr.push(a.audience);
    acksByCell.set(k, arr);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Acknowledgement coverage</h1>
        <p className="text-sm text-muted-foreground">
          Every active member against every agent with a certified manual. A cell shows which of the three views
          (Owner / Staff / IT) that member has signed for the current version.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{members.length} member{members.length === 1 ? "" : "s"} × {certifiedManuals.length} certified agent{certifiedManuals.length === 1 ? "" : "s"}</CardTitle>
          <CardDescription>Auditor accounts are excluded — they cannot acknowledge (policy rule 6).</CardDescription>
        </CardHeader>
        <CardContent>
          {certifiedManuals.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No agent has a certified manual yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  {certifiedManuals.map((m) => (
                    <TableHead key={m.agentId} className="text-center">
                      <Link href={`/app/${orgSlug}/agents/${m.agentId}`} className="hover:underline">
                        {m.agentName}
                      </Link>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.userId}>
                    <TableCell>
                      <div className="font-medium">{member.name ?? member.email}</div>
                      <div className="text-xs capitalize text-muted-foreground">{member.role}</div>
                    </TableCell>
                    {certifiedManuals.map((m) => {
                      const audiences = m.currentVersionId ? acksByCell.get(ackKey(member.userId, m.currentVersionId)) ?? [] : [];
                      return (
                        <TableCell key={m.agentId} className="text-center">
                          {audiences.length > 0 ? (
                            <div className="flex items-center justify-center gap-1">
                              <Check className="size-3.5 text-primary" />
                              <span className="text-xs text-muted-foreground">
                                {audiences.map((a) => AUDIENCE_LABEL[a] ?? a).join(", ")}
                              </span>
                            </div>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground">
                              not signed
                            </Badge>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
