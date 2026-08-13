/**
 * The audit spine. Every consequential decision in Glovebox — every call to
 * `authorize()` in `src/lib/policy.ts`, plus a handful of auth-adjacent
 * events that happen before an org context even exists (sign-in, step-up
 * issue/verify) — is written here as one row in `audit_events`.
 *
 * This module must never throw. A failure to write an audit row is logged
 * loudly to the server console but never allowed to break the request that
 * triggered it — the request's own success/failure is independent of
 * whether we could log it.
 */

import { headers } from "next/headers";
import { db } from "@/db";
import { auditEvents } from "@/db/schema";
import { newId } from "@/lib/ids";

export const REQUEST_ID_HEADER = "x-glovebox-request-id";

export interface WriteAuditInput {
  orgId: string | null;
  requestId: string;
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  resourceType?: string | null;
  resourceId?: string | null;
  decision: "allow" | "deny";
  denyReason?: string | null;
  policyRule?: string | null;
  route?: string | null;
  method?: string | null;
  statusCode?: number | null;
  latencyMs?: number | null;
  ip?: string | null;
  userAgent?: string | null;
}

/** Insert one row into `audit_events`. Never throws. */
export async function writeAudit(input: WriteAuditInput): Promise<void> {
  try {
    await db.insert(auditEvents).values({
      id: newId(),
      orgId: input.orgId,
      requestId: input.requestId,
      actorUserId: input.actorUserId ?? null,
      actorRole: input.actorRole ?? null,
      action: input.action,
      resourceType: input.resourceType ?? null,
      resourceId: input.resourceId ?? null,
      decision: input.decision,
      denyReason: input.denyReason ?? null,
      policyRule: input.policyRule ?? null,
      route: input.route ?? null,
      method: input.method ?? null,
      statusCode: input.statusCode ?? null,
      latencyMs: input.latencyMs ?? null,
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
    });
  } catch (err) {
    // The audit spine must never take down the request it is describing.
    console.error("[audit] failed to write audit event", { action: input.action, err });
  }
}

/** Mint a fresh request id. Used by middleware, and as a fallback anywhere headers() is unavailable. */
export function newRequestId(): string {
  return crypto.randomUUID();
}

/**
 * The request id for the current request. Middleware stamps one on every
 * request via the `x-glovebox-request-id` header; this reads it back. Falls
 * back to minting a fresh one if headers() is unreachable (e.g. some script
 * contexts) rather than throwing.
 */
export async function getRequestId(): Promise<string> {
  try {
    const h = await headers();
    return h.get(REQUEST_ID_HEADER) ?? newRequestId();
  } catch {
    return newRequestId();
  }
}

/** Best-effort client IP from standard proxy headers. Never throws. */
export async function getClientIp(): Promise<string | null> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0]!.trim();
    return h.get("x-real-ip");
  } catch {
    return null;
  }
}

/** Best-effort user agent. Never throws. */
export async function getUserAgent(): Promise<string | null> {
  try {
    const h = await headers();
    return h.get("user-agent");
  } catch {
    return null;
  }
}
