import { format } from "date-fns";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { snapshots, users } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { VerifyChainButton } from "./_components/VerifyChainButton";

export const dynamic = "force-dynamic";

const LIMIT = 200;

export default async function LedgerPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: orgSlug } = await params;
  const ctx = await getSessionAndOrg(orgSlug);
  const authz = await authorize(ctx, "ledger.read");

  if (authz.decision === "deny") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Your role (<span className="font-medium text-foreground">{ctx.role}</span>) cannot view the ledger. This
        denial itself was just written to <span className="font-medium text-foreground">audit_events</span>.
      </div>
    );
  }

  const rows = await db
    .select()
    .from(snapshots)
    .where(eq(snapshots.orgId, ctx.org.id))
    .orderBy(desc(snapshots.seq))
    .limit(LIMIT);

  const actorIds = Array.from(new Set(rows.map((r) => r.actorUserId).filter((x): x is string => !!x)));
  const actors = actorIds.length ? await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(inArray(users.id, actorIds)) : [];
  const actorById = new Map(actors.map((a) => [a.id, a]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Ledger</h1>
          <p className="text-sm text-muted-foreground">
            Every certification, binding, exception, and acknowledgement — hash-chained and HMAC-signed, in order.
            Tamper-evident under Glovebox&apos;s own key custody, not third-party notarization.
          </p>
        </div>
        <VerifyChainButton orgSlug={orgSlug} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Most recent {rows.length} event{rows.length === 1 ? "" : "s"}</CardTitle>
          <CardDescription>Newest first, by chain sequence.</CardDescription>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No events recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Seq</TableHead>
                  <TableHead>Event</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Chain hash</TableHead>
                  <TableHead>When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const actor = row.actorUserId ? actorById.get(row.actorUserId) : null;
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs">{row.seq}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {row.eventType}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {row.subjectType}:{row.subjectId.slice(0, 8)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{actor?.name ?? actor?.email ?? "system"}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{row.chainHash.slice(0, 12)}…</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{format(row.createdAt, "MMM d, yyyy h:mm a")}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
