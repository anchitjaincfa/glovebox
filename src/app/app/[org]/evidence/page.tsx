import { format } from "date-fns";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { evidenceBindings, users } from "@/db/schema";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { listEvidence } from "@/lib/trust/evidence";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UploadEvidenceForm } from "./_components/UploadEvidenceForm";

export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = {
  screenshot: "Screenshot",
  config_export: "Config export",
  policy_doc: "Policy doc",
  dpa: "DPA",
  contract: "Contract",
  log_extract: "Log extract",
  questionnaire: "Questionnaire",
  training_record: "Training record",
  test_result: "Test result",
  other: "Other",
};

export default async function EvidenceLibraryPage({ params }: { params: Promise<{ org: string }> }) {
  const { org: orgSlug } = await params;
  const ctx = await getSessionAndOrg(orgSlug);
  const authz = await authorize(ctx, "evidence.list");

  if (authz.decision === "deny") {
    return (
      <div className="mx-auto max-w-lg py-16 text-sm text-muted-foreground">
        Your role (<span className="font-medium text-foreground">{ctx.role}</span>) cannot view the evidence library.
      </div>
    );
  }

  const items = await listEvidence(ctx.org.id);
  const canUpload = (await authorize(ctx, "evidence.upload")).decision === "allow";

  const bindingCounts = items.length
    ? await db
        .select({ evidenceItemId: evidenceBindings.evidenceItemId })
        .from(evidenceBindings)
        .where(inArray(evidenceBindings.evidenceItemId, items.map((i) => i.id)))
    : [];
  const countByItem = new Map<string, number>();
  for (const b of bindingCounts) countByItem.set(b.evidenceItemId, (countByItem.get(b.evidenceItemId) ?? 0) + 1);

  const capturedByIds = Array.from(new Set(items.map((i) => i.capturedBy).filter((x): x is string => !!x)));
  const capturedByUsers = capturedByIds.length
    ? await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(inArray(users.id, capturedByIds))
    : [];
  const userById = new Map(capturedByUsers.map((u) => [u.id, u]));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Evidence library</h1>
        <p className="text-sm text-muted-foreground">
          Every file bound to a claim, with the SHA-256 computed at upload — the hash that appears again in every
          binding record.
        </p>
      </div>

      {canUpload ? <UploadEvidenceForm orgSlug={orgSlug} /> : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{items.length} item{items.length === 1 ? "" : "s"}</CardTitle>
          <CardDescription>Firm-wide — not scoped to a single agent.</CardDescription>
        </CardHeader>
        <CardContent>
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No evidence uploaded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Kind</TableHead>
                  <TableHead>SHA-256</TableHead>
                  <TableHead>Bound to</TableHead>
                  <TableHead>Captured</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => {
                  const capturer = item.capturedBy ? userById.get(item.capturedBy) : null;
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="font-medium">{item.title}</div>
                        <div className="text-xs text-muted-foreground">{item.fileName}</div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{KIND_LABEL[item.kind] ?? item.kind}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{item.sha256.slice(0, 16)}…</TableCell>
                      <TableCell>
                        {countByItem.get(item.id) ? (
                          <Badge variant="secondary">{countByItem.get(item.id)} claim{countByItem.get(item.id) === 1 ? "" : "s"}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">unbound</span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {capturer?.name ?? capturer?.email ?? "—"}
                        {item.capturedAt ? <div>{format(new Date(item.capturedAt), "MMM d, yyyy")}</div> : null}
                      </TableCell>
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
