/**
 * Step-up re-authentication: a 6-digit code, stored hashed, 10-minute TTL,
 * scoped to (user, org, purpose). Used before certification (M5) and
 * attestation flows so that "I certify this" requires more than an already
 * logged-in session.
 *
 * If RESEND_API_KEY is unset, the code is logged to the server console
 * instead of emailed, exactly like the auth magic link — this must never
 * throw for a missing key.
 */

import { randomInt } from "node:crypto";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { emailLog, stepUpChallenges } from "@/db/schema";
import { newId } from "@/lib/ids";
import { sha256Hex } from "@/lib/crypto/hash";

export type StepUpPurpose = "certify" | "attest";

const TTL_MINUTES = 10;
const EMAIL_FROM = process.env.EMAIL_FROM || "Glovebox <onboarding@resend.dev>";

function codeHashFor(userId: string, orgId: string, purpose: StepUpPurpose, code: string): string {
  // Binds the code to exactly this (purpose, org, user) triple so a code
  // issued for one certification can't be replayed against another.
  return sha256Hex(`${purpose}|${orgId}|${userId}|${code}`);
}

function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

async function sendStepUpEmail(email: string | null | undefined, code: string, purpose: StepUpPurpose): Promise<void> {
  const subject = "Your Glovebox verification code";
  const text = `Your Glovebox ${purpose} verification code is ${code}. It expires in ${TTL_MINUTES} minutes. If you didn't request this, ignore this email.`;
  const html = `<p style="font-family:sans-serif;">Your Glovebox ${purpose} verification code is:</p><p style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:4px;">${code}</p><p style="font-family:sans-serif;color:#78716c;">Expires in ${TTL_MINUTES} minutes.</p>`;
  const apiKey = process.env.RESEND_API_KEY;

  let status: "sent" | "queued" | "failed" = "queued";
  let providerId: string | null = null;

  if (!email) {
    console.log(`\n[glovebox] Step-up code (${purpose}, no email on file): ${code}\n`);
  } else if (apiKey) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(apiKey);
      const { data, error } = await resend.emails.send({ from: EMAIL_FROM, to: email, subject, html, text });
      if (error) {
        status = "failed";
        console.error("[step-up] Resend rejected the verification email", error);
        console.log(`\n[glovebox] Step-up code for ${email} (${purpose}): ${code}\n`);
      } else {
        status = "sent";
        providerId = data?.id ?? null;
      }
    } catch (err) {
      status = "failed";
      console.error("[step-up] failed to send verification email, falling back to console", err);
      console.log(`\n[glovebox] Step-up code for ${email} (${purpose}): ${code}\n`);
    }
  } else {
    console.log(`\n[glovebox] Step-up code for ${email} (${purpose}): ${code}\n`);
  }

  if (email) {
    try {
      await db.insert(emailLog).values({
        id: newId(),
        orgId: null,
        toEmail: email,
        template: `step_up_${purpose}`,
        subject,
        payload: { purpose },
        providerId,
        status,
        sentAt: status === "sent" ? new Date() : null,
      });
    } catch (err) {
      console.error("[step-up] failed to write email_log row", err);
    }
  }
}

/** Issues a fresh 6-digit code for (userId, orgId, purpose) and emails (or logs) it. */
export async function issueStepUp(
  userId: string,
  orgId: string,
  purpose: StepUpPurpose,
  opts: { email?: string | null; ip?: string | null } = {}
): Promise<{ id: string; expiresAt: Date }> {
  const code = generateCode();
  const expiresAt = new Date(Date.now() + TTL_MINUTES * 60_000);
  const id = newId();

  await db.insert(stepUpChallenges).values({
    id,
    userId,
    orgId,
    purpose,
    codeHash: codeHashFor(userId, orgId, purpose, code),
    expiresAt,
    ip: opts.ip ?? null,
  });

  await sendStepUpEmail(opts.email, code, purpose);

  return { id, expiresAt };
}

export type ConsumeStepUpResult = { ok: true } | { ok: false; reason: "invalid_or_expired" };

/**
 * Verifies a code against the most recent unconsumed, unexpired challenge
 * for (userId, orgId, purpose), and marks it consumed on success. A code
 * can only ever be consumed once.
 */
export async function consumeStepUp(
  userId: string,
  orgId: string,
  purpose: StepUpPurpose,
  code: string
): Promise<ConsumeStepUpResult> {
  const trimmed = code.trim();
  const hash = codeHashFor(userId, orgId, purpose, trimmed);
  const now = new Date();

  const [challenge] = await db
    .select()
    .from(stepUpChallenges)
    .where(
      and(
        eq(stepUpChallenges.userId, userId),
        eq(stepUpChallenges.orgId, orgId),
        eq(stepUpChallenges.purpose, purpose),
        eq(stepUpChallenges.codeHash, hash),
        isNull(stepUpChallenges.consumedAt),
        gt(stepUpChallenges.expiresAt, now)
      )
    )
    .orderBy(desc(stepUpChallenges.createdAt))
    .limit(1);

  if (!challenge) {
    return { ok: false, reason: "invalid_or_expired" };
  }

  await db.update(stepUpChallenges).set({ consumedAt: now }).where(eq(stepUpChallenges.id, challenge.id));
  return { ok: true };
}

/** True if (userId, orgId, purpose) has a challenge consumed within the last `withinMs` — a lightweight "was step-up completed just now" check for a certification route to call right before committing. */
export async function hasRecentStepUp(
  userId: string,
  orgId: string,
  purpose: StepUpPurpose,
  withinMs: number = 10 * 60_000
): Promise<boolean> {
  const since = new Date(Date.now() - withinMs);
  const rows = await db
    .select({ id: stepUpChallenges.id })
    .from(stepUpChallenges)
    .where(
      and(
        eq(stepUpChallenges.userId, userId),
        eq(stepUpChallenges.orgId, orgId),
        eq(stepUpChallenges.purpose, purpose),
        gt(stepUpChallenges.consumedAt, since)
      )
    )
    .limit(1);
  return rows.length > 0;
}
