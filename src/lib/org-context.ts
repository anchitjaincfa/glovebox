/**
 * Resolves "who is signed in, and what are they to this org" for every
 * server-rendered page under /app/[org]/**. This is the one place that
 * turns an Auth.js session + an org slug into a typed OrgContext that the
 * rest of the app (and `authorize()` in policy.ts) builds on.
 */

import { redirect } from "next/navigation";
import { eq, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { orgs, memberships, users } from "@/db/schema";

export type Role = "owner" | "admin" | "editor" | "reviewer" | "viewer" | "auditor";

export interface ContextUser {
  id: string;
  email: string;
  name: string | null;
  title: string | null;
  image: string | null;
}

export interface OrgContext {
  user: ContextUser;
  org: typeof orgs.$inferSelect;
  membership: typeof memberships.$inferSelect;
  role: Role;
}

/** Thrown by requireRole() when the signed-in member's role isn't in the allowed set. */
export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Reads the Auth.js session, resolves the org by slug, and resolves the
 * caller's membership in that org. Redirects (never throws) when any step
 * fails:
 *   - no session               -> /login?callbackUrl=<here>
 *   - org slug doesn't exist   -> /app
 *   - not an active member     -> /app
 *
 * Not-a-member and org-doesn't-exist both redirect to the same place on
 * purpose — a denied user should not be able to distinguish "this org
 * doesn't exist" from "you're not in it" from the redirect target alone.
 */
export async function getSessionAndOrg(orgSlug: string): Promise<OrgContext> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/app/${orgSlug}`)}`);
  }

  const org = await db.query.orgs.findFirst({ where: eq(orgs.slug, orgSlug) });
  if (!org) {
    redirect("/app");
  }

  const membership = await db.query.memberships.findFirst({
    where: and(eq(memberships.orgId, org.id), eq(memberships.userId, userId)),
  });

  if (!membership || membership.status !== "active") {
    redirect("/app");
  }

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

/**
 * Gate a page/action to a set of roles. Throws ForbiddenError (never a raw
 * crash) when the caller's role isn't allowed — callers in page components
 * typically want to redirect on catch; callers in Server Actions typically
 * want to surface the message as a form error.
 */
export function requireRole(ctx: OrgContext, roles: Role[]): void {
  if (!roles.includes(ctx.role)) {
    throw new ForbiddenError(`role "${ctx.role}" is not permitted — requires one of: ${roles.join(", ")}`);
  }
}

/** All orgs (id, name, slug, role) the given user is an active member of. Powers the org switcher. */
export async function listMyOrgs(userId: string) {
  return db
    .select({
      id: orgs.id,
      name: orgs.name,
      slug: orgs.slug,
      role: memberships.role,
      isReadOnly: orgs.isReadOnly,
    })
    .from(memberships)
    .innerJoin(orgs, eq(orgs.id, memberships.orgId))
    .where(and(eq(memberships.userId, userId), eq(memberships.status, "active")))
    .orderBy(orgs.name);
}
