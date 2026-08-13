import Link from "next/link";
import { format } from "date-fns";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { getKbArticleBySlug, kbCategoryLabel, renderMarkdownLite } from "@/lib/kb-content";
import { Badge } from "@/components/ui/badge";
import { AccessDenied } from "../../audit/_components/AccessDenied";

export const dynamic = "force-dynamic";

export default async function KbArticlePage({
  params,
}: {
  params: Promise<{ org: string; slug: string }>;
}) {
  const { org: orgSlug, slug } = await params;
  const ctx = await getSessionAndOrg(orgSlug);

  const auth = await authorize(ctx, "kb.read");
  if (auth.decision === "deny") {
    return <AccessDenied action="view the knowledge base" rule={auth.rule} />;
  }

  const article = await getKbArticleBySlug(ctx.org.id, slug);

  if (!article) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">
          This article doesn&apos;t exist, or the knowledge-base content hasn&apos;t been seeded yet.
        </p>
        <Link href={`/app/${orgSlug}/kb`} className="mt-3 inline-block text-sm underline underline-offset-2">
          Back to knowledge base
        </Link>
      </div>
    );
  }

  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
      <div>
        <Link href={`/app/${orgSlug}/kb`} className="text-xs text-muted-foreground hover:text-foreground hover:underline">
          ← Knowledge base
        </Link>
        <h1 className="mt-2 text-xl font-semibold text-foreground">{article.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Badge variant="outline">{kbCategoryLabel(article.category)}</Badge>
          {[1, 2, 3].map((t) =>
            article.appliesToRiskTiers.includes(t) ? (
              <Badge key={t} variant="secondary">
                Applies at tier {t}
              </Badge>
            ) : null
          )}
          {article.source === "firm" ? <Badge variant="outline">Firm-authored</Badge> : null}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Updated {format(article.updatedAt, "MMM d, yyyy")} · v{article.version}
        </p>
      </div>

      {renderMarkdownLite(article.bodyMd)}
    </article>
  );
}
