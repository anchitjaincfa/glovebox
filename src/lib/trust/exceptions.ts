/**
 * Exception lifecycle: open -> approved -> expired|closed. An approved,
 * unexpired exception is the only thing that can stand in for a missing
 * evidence binding or an open gap at certification time (certify.ts checks
 * this). Every transition is appended to the ledger.
 */

import "server-only";
import { and, eq, lt } from "drizzle-orm";
import { db } from "@/db";
import { exceptions, type exceptionStatus, type riskRating } from "@/db/schema";
import { newId } from "@/lib/ids";
import { appendSnapshot } from "./ledger";

export type ExceptionStatus = (typeof exceptionStatus.enumValues)[number];
export type RiskRating = (typeof riskRating.enumValues)[number];

export interface FileExceptionInput {
  orgId: string;
  agentId: string;
  versionId?: string | null;
  title: string;
  description?: string | null;
  controlRef: string;
  riskRating: RiskRating;
  compensatingControl?: string | null;
  expiresAt: string; // yyyy-mm-dd
  requestedBy: string;
  requestId?: string | null;
  actorIp?: string | null;
}

export async function fileException(input: FileExceptionInput): Promise<{ ok: true; exceptionId: string }> {
  const id = newId();
  await db.insert(exceptions).values({
    id,
    orgId: input.orgId,
    agentId: input.agentId,
    versionId: input.versionId ?? null,
    title: input.title,
    description: input.description ?? null,
    controlRef: input.controlRef,
    riskRating: input.riskRating,
    compensatingControl: input.compensatingControl ?? null,
    requestedBy: input.requestedBy,
    expiresAt: input.expiresAt,
    status: "open",
  });

  await appendSnapshot({
    orgId: input.orgId,
    eventType: "exception.opened",
    subjectType: "exception",
    subjectId: id,
    payload: {
      agentId: input.agentId,
      versionId: input.versionId ?? null,
      controlRef: input.controlRef,
      riskRating: input.riskRating,
      expiresAt: input.expiresAt,
    },
    actorUserId: input.requestedBy,
    actorIp: input.actorIp ?? null,
    requestId: input.requestId ?? null,
  });

  return { ok: true, exceptionId: id };
}

export type ExceptionActionResult = { ok: true } | { ok: false; error: string };

export async function approveException(
  orgId: string,
  exceptionId: string,
  approvedBy: string,
  opts: { requestId?: string | null; actorIp?: string | null } = {}
): Promise<ExceptionActionResult> {
  const ex = await db.query.exceptions.findFirst({ where: and(eq(exceptions.id, exceptionId), eq(exceptions.orgId, orgId)) });
  if (!ex) return { ok: false, error: "Exception not found." };
  if (ex.status !== "open") return { ok: false, error: `Cannot approve an exception in status "${ex.status}".` };

  await db.update(exceptions).set({ status: "approved", approvedBy, approvedAt: new Date() }).where(eq(exceptions.id, exceptionId));

  await appendSnapshot({
    orgId,
    eventType: "exception.approved",
    subjectType: "exception",
    subjectId: exceptionId,
    payload: { controlRef: ex.controlRef, agentId: ex.agentId, approvedBy, expiresAt: ex.expiresAt },
    actorUserId: approvedBy,
    actorIp: opts.actorIp ?? null,
    requestId: opts.requestId ?? null,
  });

  return { ok: true };
}

export async function closeException(
  orgId: string,
  exceptionId: string,
  closedBy: string,
  closureNote: string | null,
  opts: { requestId?: string | null; actorIp?: string | null } = {}
): Promise<ExceptionActionResult> {
  const ex = await db.query.exceptions.findFirst({ where: and(eq(exceptions.id, exceptionId), eq(exceptions.orgId, orgId)) });
  if (!ex) return { ok: false, error: "Exception not found." };
  if (ex.status === "closed") return { ok: false, error: "This exception is already closed." };

  await db.update(exceptions).set({ status: "closed", closureNote, closedAt: new Date() }).where(eq(exceptions.id, exceptionId));

  await appendSnapshot({
    orgId,
    eventType: "exception.closed",
    subjectType: "exception",
    subjectId: exceptionId,
    payload: { controlRef: ex.controlRef, agentId: ex.agentId, closedBy, closureNote: closureNote ?? null },
    actorUserId: closedBy,
    actorIp: opts.actorIp ?? null,
    requestId: opts.requestId ?? null,
  });

  return { ok: true };
}

/**
 * Flips any `approved` exception whose `expires_at` has passed to `expired`
 * and chains the event. Safe to call opportunistically from any read path
 * (evidence/exceptions pages, certify precondition check) — idempotent,
 * cheap when nothing is due.
 */
export async function expireDueExceptions(orgId: string): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  const due = await db
    .select()
    .from(exceptions)
    .where(and(eq(exceptions.orgId, orgId), eq(exceptions.status, "approved"), lt(exceptions.expiresAt, today)));

  for (const ex of due) {
    await db.update(exceptions).set({ status: "expired" }).where(eq(exceptions.id, ex.id));
    await appendSnapshot({
      orgId,
      eventType: "exception.expired",
      subjectType: "exception",
      subjectId: ex.id,
      payload: { controlRef: ex.controlRef, agentId: ex.agentId, expiresAt: ex.expiresAt },
      actorUserId: null,
      requestId: null,
    });
  }

  return due.length;
}

export async function listExceptions(orgId: string, filter?: { agentId?: string; versionId?: string }) {
  await expireDueExceptions(orgId);
  const conditions = [eq(exceptions.orgId, orgId)];
  if (filter?.agentId) conditions.push(eq(exceptions.agentId, filter.agentId));
  if (filter?.versionId) conditions.push(eq(exceptions.versionId, filter.versionId));
  return db.select().from(exceptions).where(and(...conditions));
}

/** True if there is an approved, unexpired exception covering `controlRef` for this agent/version. */
export async function hasApprovedUnexpiredException(orgId: string, agentId: string, controlRef: string): Promise<boolean> {
  await expireDueExceptions(orgId);
  const today = new Date().toISOString().slice(0, 10);
  const match = await db.query.exceptions.findFirst({
    where: and(
      eq(exceptions.orgId, orgId),
      eq(exceptions.agentId, agentId),
      eq(exceptions.controlRef, controlRef),
      eq(exceptions.status, "approved")
    ),
  });
  if (!match) return false;
  return match.expiresAt >= today;
}
