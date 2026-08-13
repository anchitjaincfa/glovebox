/**
 * THE authorization chokepoint. Every module in Glovebox that performs a
 * consequential read or write MUST call `authorize()` before doing it, and
 * MUST honor a "deny" decision. `authorize()` itself writes the audit row —
 * callers do not write their own audit_events for the authorization
 * decision; they just act on the result.
 *
 * ─────────────────────────────── ACTION CONTRACT ───────────────────────────────
 * Actions are free-form strings of the shape "<resource>.<verb>", e.g.
 * "manual.edit", "exception.approve", "evidence.download". The verb decides
 * the rule bucket; the resource noun only matters for a few named
 * carve-outs (org/member administration, evidence visibility, ledger
 * visibility, review decisions). Recognized verbs and their bucket:
 *
 *   read | view | list | download | export   -> read bucket
 *   certify                                  -> owner/admin only, step-up enforced by the caller
 *   approve                                  -> owner/admin only (exception approval, etc.)
 *   acknowledge                              -> any active member except auditor
 *   comment                                  -> owner, admin, editor, reviewer
 *   anything else (edit, create, upload,
 *   bind, unbind, file, close, generate,
 *   suspend, resume, retire, delete, …)      -> write bucket: owner, admin, editor
 *
 * Any action not matching a known verb falls through to the write bucket —
 * a conservative default so an unrecognized action never accidentally opens
 * up to reviewer/viewer/auditor.
 *
 * Pass `resource` to give the engine context it needs for the few
 * resource-aware rules (evidence visibility, ownership). It is optional and
 * ignored by rules that don't need it.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { OrgContext, Role } from "@/lib/org-context";
import { getClientIp, getRequestId, getUserAgent, writeAudit } from "@/lib/audit";

export interface ResourceContext {
  /** The specific row this action targets, if any — written to audit_events.resource_id. */
  id?: string;
  /** For self/assignment-scoped checks (e.g. "is this the reviewer's own assignment"). */
  ownerUserId?: string | null;
  /** Which of the three manual audiences this action concerns, if any. */
  audience?: "owner" | "staff" | "it";
  /** Evidence-visibility carve-out for time-boxed external auditors. */
  evidenceItemId?: string;
  grantedEvidenceItemIds?: string[];
}

export interface AuthorizeResult {
  decision: "allow" | "deny";
  rule: string;
}

const READ_VERBS = new Set(["read", "view", "list", "download", "export"]);

function verbOf(action: string): string {
  const idx = action.lastIndexOf(".");
  return idx === -1 ? action : action.slice(idx + 1);
}

function nounOf(action: string): string {
  const idx = action.indexOf(".");
  return idx === -1 ? action : action.slice(0, idx);
}

function isOwnerOrAdmin(role: Role): boolean {
  return role === "owner" || role === "admin";
}

/**
 * Pure decision logic — no I/O, never throws by construction, but callers
 * still guard it. Role-based rules run first so a denial always reports its
 * MOST SPECIFIC reason (e.g. "you're not an owner/admin", not a generic
 * "this org is read-only") — the wrapper below only downgrades an
 * otherwise-ALLOWED write to a read-only denial. This ordering matters for
 * the product's own demo: the seeded sandbox org is both read-only AND has
 * its visitor signed in as a viewer, and the denial reason a visitor sees
 * for "certify" should be the role rule, not the sandbox rule, even though
 * both are independently true.
 */
function decide(ctx: OrgContext, action: string, resource: ResourceContext): AuthorizeResult {
  const result = decideByRole(ctx, action, resource);

  // Glovebox's own sandbox/read-only enforcement — ONE check, applied last,
  // and only to override an allow. A role-based deny keeps its own rule.
  const verb = verbOf(action);
  const isRead = READ_VERBS.has(verb);
  if (ctx.org.isReadOnly && !isRead && result.decision === "allow") {
    return { decision: "deny", rule: "org.read_only" };
  }
  return result;
}

function decideByRole(ctx: OrgContext, action: string, resource: ResourceContext): AuthorizeResult {
  const role = ctx.role;
  const verb = verbOf(action);
  const noun = nounOf(action);
  const isRead = READ_VERBS.has(verb);

  // 2. Certification — owner/admin only. (Step-up re-auth is enforced by the
  //    certification route itself via step-up.ts; this only gates the role.)
  if (verb === "certify") {
    return isOwnerOrAdmin(role)
      ? { decision: "allow", rule: "role.certify.owner_admin" }
      : { decision: "deny", rule: "role.certify.owner_admin_only" };
  }

  // 3. Approval — exception approval, review sign-off escalations, etc. Owner/admin only.
  if (verb === "approve") {
    return isOwnerOrAdmin(role)
      ? { decision: "allow", rule: "role.approve.owner_admin" }
      : { decision: "deny", rule: "role.approve.owner_admin_only" };
  }

  // 4. Org & membership administration — owner/admin only for writes; reads fall through to rule 9.
  if ((noun === "org" || noun === "member") && !isRead) {
    return isOwnerOrAdmin(role)
      ? { decision: "allow", rule: "role.org_admin.owner_admin" }
      : { decision: "deny", rule: "role.org_admin.owner_admin_only" };
  }

  // 5. Review decisions — the reviewer's core job, plus owner/admin oversight.
  //    Not the same as exception "approval": review.decide covers per-audience approve/changes-requested.
  if (noun === "review" && verb === "decide") {
    return isOwnerOrAdmin(role) || role === "reviewer"
      ? { decision: "allow", rule: "role.review_decide" }
      : { decision: "deny", rule: "role.review_decide.denied" };
  }

  // 6. Acknowledgement — any active member except the time-boxed external auditor.
  if (verb === "acknowledge") {
    return role !== "auditor"
      ? { decision: "allow", rule: "role.acknowledge" }
      : { decision: "deny", rule: "role.acknowledge.auditor_denied" };
  }

  // 7. Comments — owner, admin, editor, reviewer (reviewer's core tool; viewer/auditor cannot).
  if (verb === "comment") {
    return isOwnerOrAdmin(role) || role === "editor" || role === "reviewer"
      ? { decision: "allow", rule: "role.comment" }
      : { decision: "deny", rule: "role.comment.denied" };
  }

  // 8. Evidence byte visibility — viewer (staff) never sees evidence bytes;
  //    auditor only sees items explicitly granted for their time-boxed review.
  if (noun === "evidence" && (verb === "view" || verb === "download")) {
    if (role === "viewer") return { decision: "deny", rule: "role.evidence.viewer_denied" };
    if (role === "auditor") {
      const granted = !!resource.evidenceItemId && !!resource.grantedEvidenceItemIds?.includes(resource.evidenceItemId);
      return granted
        ? { decision: "allow", rule: "role.evidence.auditor_grant" }
        : { decision: "deny", rule: "role.evidence.auditor_no_grant" };
    }
    return { decision: "allow", rule: "role.evidence.read" };
  }

  // 9. Ledger / audit-trail visibility — everyone except viewer (staff), with
  //    one deliberate carve-out: a viewer MAY look up the audit trail for a
  //    single request they themselves were the actor on (resource.ownerUserId
  //    set to that request's actor id by the caller). This is not a general
  //    "browse the firm's audit log" grant — it's what makes the product's
  //    central mechanic work: a staff member who is denied an action (e.g.
  //    trying to certify without authority) can see, in their own words, that
  //    the denial was real, logged, and why — without being able to browse
  //    anyone else's activity. See docs/PLAN.md §9, the demo's denial step.
  if ((noun === "ledger" || noun === "audit") && isRead) {
    if (role === "viewer") {
      return resource.ownerUserId && resource.ownerUserId === ctx.user.id
        ? { decision: "allow", rule: "role.ledger.viewer_own_request" }
        : { decision: "deny", rule: "role.ledger.viewer_denied" };
    }
    return { decision: "allow", rule: "role.ledger.read" };
  }

  // 10. Generic reads — every active member of the org may read (org/member reads included).
  if (isRead) {
    return { decision: "allow", rule: "role.read.any_member" };
  }

  // 11. Generic writes — owner, admin, editor. Reviewer is read+comment only;
  //     viewer is read-only + acknowledge; auditor is read-only.
  return isOwnerOrAdmin(role) || role === "editor"
    ? { decision: "allow", rule: "role.write.owner_admin_editor" }
    : { decision: "deny", rule: "role.write.owner_admin_editor_only" };
}

/**
 * The single authorization chokepoint. Never throws — on any internal
 * failure it defaults to deny and still tries to record that fact. Always
 * writes an audit_events row (allow or deny) before returning.
 */
export async function authorize(
  ctx: OrgContext,
  action: string,
  resource: ResourceContext = {}
): Promise<AuthorizeResult> {
  let result: AuthorizeResult;
  try {
    result = decide(ctx, action, resource);
  } catch (err) {
    console.error("[policy] decide() threw — defaulting to deny", { action, err });
    result = { decision: "deny", rule: "policy.internal_error" };
  }

  try {
    const [requestId, ip, userAgent] = await Promise.all([getRequestId(), getClientIp(), getUserAgent()]);
    await writeAudit({
      orgId: ctx.org?.id ?? null,
      requestId,
      actorUserId: ctx.user?.id ?? null,
      actorRole: ctx.role ?? null,
      action,
      resourceType: nounOf(action),
      resourceId: resource.id ?? null,
      decision: result.decision,
      denyReason: result.decision === "deny" ? result.rule : null,
      policyRule: result.rule,
      ip,
      userAgent,
    });
  } catch (err) {
    console.error("[policy] failed to record audit event for authorize()", { action, err });
  }

  return result;
}
