/**
 * Small read-only lookup shared by the manuals/[versionId]/{evidence,
 * exceptions, certify, acknowledge} pages: resolves a version id (scoped to
 * org) up through its manual to its agent, so each page can render "for
 * <agent name>, v<n>, Tier <t>" without repeating three joins per file.
 */

import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { agents, manuals, manualVersions } from "@/db/schema";

export interface VersionContext {
  version: typeof manualVersions.$inferSelect;
  manual: typeof manuals.$inferSelect;
  agent: typeof agents.$inferSelect;
}

export async function getVersionContext(orgId: string, versionId: string): Promise<VersionContext | null> {
  const version = await db.query.manualVersions.findFirst({ where: and(eq(manualVersions.id, versionId), eq(manualVersions.orgId, orgId)) });
  if (!version) return null;

  const manual = await db.query.manuals.findFirst({ where: and(eq(manuals.id, version.manualId), eq(manuals.orgId, orgId)) });
  if (!manual) return null;

  const agent = await db.query.agents.findFirst({ where: and(eq(agents.id, manual.agentId), eq(agents.orgId, orgId)) });
  if (!agent) return null;

  return { version, manual, agent };
}
