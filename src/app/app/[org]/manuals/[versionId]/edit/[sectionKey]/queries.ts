import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { comments, users } from "@/db/schema";

export async function listSectionComments(orgId: string, versionId: string, sectionKey: string) {
  return db
    .select({
      id: comments.id,
      body: comments.body,
      authorUserId: comments.authorUserId,
      authorName: users.name,
      authorEmail: users.email,
      createdAt: comments.createdAt,
      resolvedAt: comments.resolvedAt,
    })
    .from(comments)
    .innerJoin(users, eq(users.id, comments.authorUserId))
    .where(and(eq(comments.orgId, orgId), eq(comments.versionId, versionId), eq(comments.sectionKey, sectionKey)))
    .orderBy(desc(comments.createdAt));
}
