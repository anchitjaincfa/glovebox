/**
 * Reviewer assignment + decision for a manual version (plan §8 Step 7).
 * Reviewers are assigned a scope (owner/staff/it/all); certify.ts's
 * precondition checklist independently blocks certification at Tier 1-2 on
 * any pending assignment — this module owns creating and deciding those
 * assignments, not the certification gate itself.
 */

import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  memberships,
  reviewAssignments,
  users,
  type reviewAudienceScope,
  type reviewStatus,
} from "@/db/schema";
import { newId } from "@/lib/ids";

export type ReviewAudienceScope = (typeof reviewAudienceScope.enumValues)[number];
export type ReviewStatus = (typeof reviewStatus.enumValues)[number];

export interface ReviewAssignmentView {
  id: string;
  reviewerUserId: string;
  reviewerName: string | null;
  reviewerEmail: string;
  audienceScope: ReviewAudienceScope;
  status: ReviewStatus;
  comment: string | null;
  assignedBy: string | null;
  assignedAt: Date;
  decidedAt: Date | null;
}

export async function listReviewAssignments(orgId: string, versionId: string): Promise<ReviewAssignmentView[]> {
  return db
    .select({
      id: reviewAssignments.id,
      reviewerUserId: reviewAssignments.reviewerUserId,
      audienceScope: reviewAssignments.audienceScope,
      status: reviewAssignments.status,
      comment: reviewAssignments.comment,
      assignedBy: reviewAssignments.assignedBy,
      assignedAt: reviewAssignments.assignedAt,
      decidedAt: reviewAssignments.decidedAt,
      reviewerName: users.name,
      reviewerEmail: users.email,
    })
    .from(reviewAssignments)
    .innerJoin(users, eq(users.id, reviewAssignments.reviewerUserId))
    .where(and(eq(reviewAssignments.orgId, orgId), eq(reviewAssignments.versionId, versionId)))
    .orderBy(reviewAssignments.assignedAt);
}

export interface AssignableMember {
  id: string;
  name: string | null;
  email: string;
  role: string;
}

/** Active members eligible to be assigned as a reviewer (everyone active — owner/admin included, for oversight review). */
export async function listAssignableMembers(orgId: string): Promise<AssignableMember[]> {
  return db
    .select({ id: users.id, name: users.name, email: users.email, role: memberships.role })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.orgId, orgId), eq(memberships.status, "active")))
    .orderBy(users.name);
}

export interface AssignReviewerInput {
  orgId: string;
  versionId: string;
  reviewerUserId: string;
  audienceScope: ReviewAudienceScope;
  assignedBy: string;
}

export type AssignReviewerResult = { ok: true; id: string } | { ok: false; error: string };

export async function assignReviewer(input: AssignReviewerInput): Promise<AssignReviewerResult> {
  const member = await db.query.memberships.findFirst({
    where: and(eq(memberships.orgId, input.orgId), eq(memberships.userId, input.reviewerUserId), eq(memberships.status, "active")),
  });
  if (!member) return { ok: false, error: "That person is not an active member of this organization." };

  const id = newId();
  await db.insert(reviewAssignments).values({
    id,
    orgId: input.orgId,
    versionId: input.versionId,
    reviewerUserId: input.reviewerUserId,
    audienceScope: input.audienceScope,
    status: "pending",
    assignedBy: input.assignedBy,
  });
  return { ok: true, id };
}

export interface DecideReviewInput {
  orgId: string;
  versionId: string;
  assignmentId: string;
  decision: "approved" | "changes_requested";
  comment?: string | null;
  actingUserId: string;
  actingRole: string;
}

export type DecideReviewResult = { ok: true } | { ok: false; error: string };

export async function decideReview(input: DecideReviewInput): Promise<DecideReviewResult> {
  const assignment = await db.query.reviewAssignments.findFirst({
    where: and(
      eq(reviewAssignments.id, input.assignmentId),
      eq(reviewAssignments.orgId, input.orgId),
      eq(reviewAssignments.versionId, input.versionId)
    ),
  });
  if (!assignment) return { ok: false, error: "Review assignment not found." };

  const isOwnerOrAdmin = input.actingRole === "owner" || input.actingRole === "admin";
  if (!isOwnerOrAdmin && assignment.reviewerUserId !== input.actingUserId) {
    return { ok: false, error: "You can only decide your own review assignment." };
  }
  if (assignment.status !== "pending") {
    return { ok: false, error: `This assignment was already decided (${assignment.status}).` };
  }

  await db
    .update(reviewAssignments)
    .set({ status: input.decision, comment: input.comment ?? null, decidedAt: new Date() })
    .where(eq(reviewAssignments.id, assignment.id));
  return { ok: true };
}
