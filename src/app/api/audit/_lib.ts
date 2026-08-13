/**
 * Session/org resolution shared by the two audit API routes. Deliberately
 * NOT src/lib/org-context.ts's getSessionAndOrg(), which redirects on
 * failure — appropriate for a page, wrong for a JSON API that should
 * answer with a 401/403 instead. Builds the same OrgContext shape so it
 * can still be handed straight to policy.ts's authorize().
 */
import "server-only";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { orgs, memberships, users } from "@/db/schema";
import type { OrgContext } from "@/lib/org-context";

export async function resolveApiOrgContext(orgSlug: string | null): Promise<OrgContext | null> {
  if (!orgSlug) return null;
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return null;

    const org = await db.query.orgs.findFirst({ where: eq(orgs.slug, orgSlug) });
    if (!org) return null;

    const membership = await db.query.memberships.findFirst({
      where: and(eq(memberships.orgId, org.id), eq(memberships.userId, userId)),
    });
    if (!membership || membership.status !== "active") return null;

    const dbUser = await db.query.users.findFirst({ where: eq(users.id, userId) });

    return {
      user: {
        id: userId,
        email: dbUser?.email ?? session?.user?.email ?? "",
        name: dbUser?.name ?? session?.user?.name ?? null,
        title: dbUser?.title ?? null,
        image: dbUser?.image ?? session?.user?.image ?? null,
      },
      org,
      membership,
      role: membership.role,
    };
  } catch (err) {
    console.error("[api/audit] failed to resolve org context", err);
    return null;
  }
}
