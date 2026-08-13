"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { emailLog, invites, memberships, users, membershipRole } from "@/db/schema";
import { newId } from "@/lib/ids";
import { sha256Hex } from "@/lib/crypto/hash";
import { getSessionAndOrg, type Role } from "@/lib/org-context";
import { authorize } from "@/lib/policy";

const INVITE_TTL_DAYS = 7;
const EMAIL_FROM = process.env.EMAIL_FROM || "Glovebox <onboarding@resend.dev>";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

const VALID_ROLES = membershipRole.enumValues as readonly Role[];

function isValidRole(value: string): value is Role {
  return (VALID_ROLES as readonly string[]).includes(value);
}

async function sendInviteEmail(to: string, orgName: string, inviterName: string, role: Role, url: string): Promise<void> {
  const subject = `${inviterName} invited you to ${orgName} on Glovebox`;
  const html = `<div style="font-family:sans-serif;"><p>${inviterName} invited you to join <b>${orgName}</b> on Glovebox as <b>${role}</b>.</p><p><a href="${url}" style="display:inline-block;background:#1c1917;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;">Accept invite</a></p><p style="color:#78716c;font-size:12px;">This invite expires in ${INVITE_TTL_DAYS} days.</p></div>`;
  const text = `${inviterName} invited you to join ${orgName} on Glovebox as ${role}. Accept: ${url}`;
  const apiKey = process.env.RESEND_API_KEY;

  let status: "sent" | "queued" | "failed" = "queued";
  let providerId: string | null = null;

  if (apiKey) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(apiKey);
      const { data, error } = await resend.emails.send({ from: EMAIL_FROM, to, subject, html, text });
      if (error) {
        status = "failed";
        console.error("[members] Resend rejected the invite email", error);
        console.log(`\n[glovebox] Invite link for ${to}:\n${url}\n`);
      } else {
        status = "sent";
        providerId = data?.id ?? null;
      }
    } catch (err) {
      status = "failed";
      console.error("[members] failed to send invite email, falling back to console", err);
      console.log(`\n[glovebox] Invite link for ${to}:\n${url}\n`);
    }
  } else {
    console.log(`\n[glovebox] Invite link for ${to}:\n${url}\n`);
  }

  try {
    await db.insert(emailLog).values({
      id: newId(),
      orgId: null,
      toEmail: to,
      template: "member_invite",
      subject,
      payload: { url, role },
      providerId,
      status,
      sentAt: status === "sent" ? new Date() : null,
    });
  } catch (err) {
    console.error("[members] failed to write email_log row", err);
  }
}

export async function inviteMemberAction(orgSlug: string, formData: FormData): Promise<void> {
  const ctx = await getSessionAndOrg(orgSlug);
  const email = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  const roleRaw = String(formData.get("role") || "viewer");

  if (!email || !isValidRole(roleRaw)) return;

  const result = await authorize(ctx, "member.invite", {});
  if (result.decision !== "allow") return;

  const token = randomBytes(32).toString("hex");
  const tokenHash = sha256Hex(token);
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
  const inviteId = newId();

  await db.insert(invites).values({
    id: inviteId,
    orgId: ctx.org.id,
    email,
    role: roleRaw,
    tokenHash,
    expiresAt,
    createdBy: ctx.user.id,
  });

  const url = `${APP_URL}/invite/${token}`;
  await sendInviteEmail(email, ctx.org.name, ctx.user.name ?? ctx.user.email, roleRaw, url);

  revalidatePath(`/app/${orgSlug}/settings/members`);
}

export async function revokeInviteAction(orgSlug: string, inviteId: string): Promise<void> {
  const ctx = await getSessionAndOrg(orgSlug);
  const result = await authorize(ctx, "member.invite_revoke", { id: inviteId });
  if (result.decision !== "allow") return;

  await db
    .update(invites)
    .set({ expiresAt: new Date() })
    .where(and(eq(invites.id, inviteId), eq(invites.orgId, ctx.org.id)));

  revalidatePath(`/app/${orgSlug}/settings/members`);
}

export async function changeMemberRoleAction(orgSlug: string, membershipId: string, role: string): Promise<void> {
  const ctx = await getSessionAndOrg(orgSlug);
  const roleRaw = role;
  if (!isValidRole(roleRaw)) return;

  const result = await authorize(ctx, "member.role_change", { id: membershipId });
  if (result.decision !== "allow") return;

  const target = await db.query.memberships.findFirst({
    where: and(eq(memberships.id, membershipId), eq(memberships.orgId, ctx.org.id)),
  });
  if (!target) return;

  // Last-owner guard: never let the org end up with zero active owners.
  if (target.role === "owner" && roleRaw !== "owner") {
    const otherOwners = await db.query.memberships.findFirst({
      where: and(
        eq(memberships.orgId, ctx.org.id),
        eq(memberships.role, "owner"),
        eq(memberships.status, "active"),
        ne(memberships.id, membershipId)
      ),
    });
    if (!otherOwners) return;
  }

  await db.update(memberships).set({ role: roleRaw }).where(eq(memberships.id, membershipId));
  revalidatePath(`/app/${orgSlug}/settings/members`);
}

export async function removeMemberAction(orgSlug: string, membershipId: string): Promise<void> {
  const ctx = await getSessionAndOrg(orgSlug);
  const result = await authorize(ctx, "member.remove", { id: membershipId });
  if (result.decision !== "allow") return;

  const target = await db.query.memberships.findFirst({
    where: and(eq(memberships.id, membershipId), eq(memberships.orgId, ctx.org.id)),
  });
  if (!target) return;

  if (target.role === "owner") {
    const otherOwners = await db.query.memberships.findFirst({
      where: and(
        eq(memberships.orgId, ctx.org.id),
        eq(memberships.role, "owner"),
        eq(memberships.status, "active"),
        ne(memberships.id, membershipId)
      ),
    });
    if (!otherOwners) return; // refuse to remove the last owner
  }

  await db.update(memberships).set({ status: "suspended" }).where(eq(memberships.id, membershipId));
  revalidatePath(`/app/${orgSlug}/settings/members`);
}

export async function getMembersPageData(orgSlug: string) {
  const ctx = await getSessionAndOrg(orgSlug);
  await authorize(ctx, "member.list", {});

  const memberRows = await db
    .select({
      id: memberships.id,
      role: memberships.role,
      status: memberships.status,
      createdAt: memberships.createdAt,
      userId: users.id,
      name: users.name,
      email: users.email,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(eq(memberships.orgId, ctx.org.id))
    .orderBy(memberships.createdAt);

  const pendingInvites = await db
    .select()
    .from(invites)
    .where(and(eq(invites.orgId, ctx.org.id)))
    .orderBy(invites.createdAt);

  return { ctx, members: memberRows, invites: pendingInvites };
}
