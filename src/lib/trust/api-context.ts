/**
 * Non-redirecting session/org resolution for Route Handlers. `getSessionAndOrg`
 * in src/lib/org-context.ts calls `redirect()` on failure, which is right
 * for page components but throws inside an API route. This mirrors its
 * exact resolution logic and returns the same `OrgContext` shape (so
 * `authorize()` and `certifyVersion()` work unchanged), just returning
 * `null` instead of redirecting.
 */

import "server-only";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { orgs, memberships, users } from "@/db/schema";
import type { OrgContext } from "@/lib/org-context";

export async function resolveApiOrgContext(orgSlug: string): Promise<OrgContext | null> {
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
      email: dbUser?.email ?? session.user?.email ?? "",
      name: dbUser?.name ?? session.user?.name ?? null,
      title: dbUser?.title ?? null,
      image: dbUser?.image ?? session.user?.image ?? null,
    },
    org,
    membership,
    role: membership.role,
  };
}
