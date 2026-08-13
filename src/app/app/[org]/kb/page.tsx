import Link from "next/link";
import { getSessionAndOrg } from "@/lib/org-context";
import { authorize } from "@/lib/policy";
import { listKbArticles, KB_CATEGORIES, kbCategoryLabel, type KbArticleRow } from "@/lib/kb-content";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AccessDenied } from "../audit/_components/AccessDenied";

export const dynamic = "force-dynamic";

export default async function KbListPage({
  params,
  searchParams,
}: {
  params: Promise<{ org: string }>;
  searchParams: Promise<{ category?: string }>;
}) {
  const { org: orgSlug } = await params;
  const sp = await searchParams;
  const ctx = await getSessionAndOrg(orgSlug);

  const auth = await authorize(ctx, "kb.read");
  if (auth.decision === "deny") {
    return <AccessDenied action="view the knowledge base" rule={auth.rule} />;
  }

  const articles = await listKbArticles(ctx.org.id);
  const counts = new Map<string, number>();
  for (const a of articles) counts.set(a.category, (counts.get(a.category) ?? 0) + 1);

  const activeCategory = sp.category && KB_CATEGORIES.includes(sp.category as (typeof KB_CATEGORIES)[number]) ? sp.category : null;
  const visible = activeCategory ? articles.filter((a) => a.category === activeCategory) : articles;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Knowledge base</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Grounded, practical guidance behind the claims in every manual — why each control exists and how firms
          your size actually satisfy it.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <CategoryChip href={`/app/${orgSlug}/kb`} active={!activeCategory} label={`All (${articles.length})`} />
        {KB_CATEGORIES.map((c) => (
          <CategoryChip
            key={c}
            href={`/app/${orgSlug}/kb?category=${c}`}
            active={activeCategory === c}
            label={`${kbCategoryLabel(c)} (${counts.get(c) ?? 0})`}
          />
        ))}
      </div>

      {articles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">
            No knowledge-base articles are loaded yet. The global library seeds independently of this org — check
            back shortly, or ask an admin whether the content seed has run.
          </p>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">No articles in this category yet.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {visible.map((a) => (
            <ArticleCard key={a.id} orgSlug={orgSlug} article={a} />
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryChip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link href={href}>
      <Badge variant={active ? "default" : "outline"} className="cursor-pointer px-2.5 py-1 text-xs">
        {label}
      </Badge>
    </Link>
  );
}

function ArticleCard({ orgSlug, article }: { orgSlug: string; article: KbArticleRow }) {
  return (
    <Link href={`/app/${orgSlug}/kb/${article.slug}`} className="block">
      <Card className="h-full transition-colors hover:bg-muted/40">
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-sm leading-snug">{article.title}</CardTitle>
            {article.source === "firm" ? (
              <Badge variant="secondary" className="shrink-0">
                Firm
              </Badge>
            ) : null}
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline">{kbCategoryLabel(article.category)}</Badge>
          {[1, 2, 3].map((t) =>
            article.appliesToRiskTiers.includes(t) ? (
              <Badge key={t} variant="ghost" className="text-muted-foreground">
                Tier {t}
              </Badge>
            ) : null
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
