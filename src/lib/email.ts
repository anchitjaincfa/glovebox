/**
 * Shared notification-email sender (M10). Every call goes through
 * `sendEmail()`, which:
 *   1. renders a branded HTML + plain-text body for the named template,
 *   2. sends it via Resend when RESEND_API_KEY is set,
 *   3. always inserts one `email_log` row — status "sent" on a confirmed
 *      Resend send, "failed" on a Resend error, "queued" whenever there is
 *      no API key (dev/local) or the send itself throws.
 *
 * This module must never throw for a missing env var. A missing
 * RESEND_API_KEY is an expected local/demo condition, not an error: the
 * email is logged to the console and recorded as "queued" instead.
 *
 * Auth's magic-link email is M1's territory (src/lib/auth.ts) and is not
 * duplicated here.
 */

import "server-only";
import { and, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { emailLog } from "@/db/schema";
import { newId } from "@/lib/ids";

const EMAIL_FROM = process.env.EMAIL_FROM || "Glovebox <onboarding@resend.dev>";
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

// ================= templates =================

export type EmailTemplate =
  | "review-due"
  | "exception-expiring"
  | "trial-expiring"
  | "acknowledgement-request"
  | "pilot-application-received";

export interface ReviewDuePayload {
  orgName: string;
  agentName: string;
  /** Absolute or app-relative URL to the manual/agent. */
  manualUrl: string;
  /** ISO date the review is/was due. */
  reviewDueAt: string;
  isOverdue: boolean;
  /** Negative when overdue. */
  daysUntilDue: number;
}

export interface ExceptionExpiringPayload {
  orgName: string;
  agentName: string;
  exceptionTitle: string;
  controlRef: string;
  exceptionUrl: string;
  /** ISO date the exception is/was due to expire. */
  expiresAt: string;
  isExpired: boolean;
  daysUntilExpiry: number;
}

export interface TrialExpiringPayload {
  orgName: string;
  /** ISO date the trial is/was due to end. */
  trialEndsAt: string;
  isExpired: boolean;
  daysUntilExpiry: number;
  upgradeUrl: string;
}

export interface AcknowledgementRequestPayload {
  orgName: string;
  agentName: string;
  manualUrl: string;
  audience: "owner" | "staff" | "it";
  requestedByName?: string | null;
}

export interface PilotApplicationReceivedPayload {
  name: string;
  firm: string;
  agentCount: string;
}

type PayloadFor<T extends EmailTemplate> = T extends "review-due"
  ? ReviewDuePayload
  : T extends "exception-expiring"
    ? ExceptionExpiringPayload
    : T extends "trial-expiring"
      ? TrialExpiringPayload
      : T extends "acknowledgement-request"
        ? AcknowledgementRequestPayload
        : T extends "pilot-application-received"
          ? PilotApplicationReceivedPayload
          : never;

export interface SendEmailInput<T extends EmailTemplate = EmailTemplate> {
  to: string;
  template: T;
  subject: string;
  payload: PayloadFor<T>;
  /** Tenant this email is about, when there is one. Null for pilot applications. */
  orgId?: string | null;
}

export interface SendEmailResult {
  status: "sent" | "queued" | "failed";
  providerId: string | null;
  emailLogId: string;
}

// ================= rendering =================

function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${APP_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Shared branded wrapper, matching the visual style of the auth magic-link email. */
function wrapEmailHtml(opts: { heading: string; bodyHtml: string; ctaLabel?: string; ctaUrl?: string }): string {
  const cta =
    opts.ctaLabel && opts.ctaUrl
      ? `<a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;background:#1c1917;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;margin-top:8px;">${escapeHtml(opts.ctaLabel)}</a>`
      : "";
  return `<!doctype html><html><body style="font-family:sans-serif;background:#f5f5f4;padding:32px;">
    <table style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:32px;">
      <tr><td>
        <p style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#a8a29e;margin:0 0 12px;">Glovebox</p>
        <p style="font-size:18px;font-weight:600;margin:0 0 16px;color:#1c1917;">${escapeHtml(opts.heading)}</p>
        <div style="color:#57534e;font-size:14px;line-height:1.6;margin:0 0 20px;">${opts.bodyHtml}</div>
        ${cta}
        <p style="color:#a8a29e;font-size:12px;margin:28px 0 0;">This is an automated notice from Glovebox. If it doesn't look right, sign in and check the agent's manual directly.</p>
      </td></tr>
    </table>
  </body></html>`;
}

function fmtDays(days: number, verbPast: string, verbFuture: string): string {
  if (days <= 0) return `${verbPast} ${days === 0 ? "today" : `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago`}`;
  return `${verbFuture} in ${days} day${days === 1 ? "" : "s"}`;
}

function renderTemplate<T extends EmailTemplate>(
  template: T,
  payload: PayloadFor<T>
): { html: string; text: string } {
  switch (template) {
    case "review-due": {
      const p = payload as ReviewDuePayload;
      const url = absoluteUrl(p.manualUrl);
      const when = fmtDays(p.daysUntilDue, "was due", "is due");
      const body = `<p>The certified manual for <strong>${escapeHtml(p.agentName)}</strong> at ${escapeHtml(p.orgName)} ${when} (${escapeHtml(p.reviewDueAt.slice(0, 10))}).</p><p>Review it and re-certify to keep the manual current.</p>`;
      return {
        html: wrapEmailHtml({
          heading: p.isOverdue ? "Manual review overdue" : "Manual review due soon",
          bodyHtml: body,
          ctaLabel: "Review manual",
          ctaUrl: url,
        }),
        text: `${p.isOverdue ? "Overdue" : "Due soon"}: the manual for ${p.agentName} at ${p.orgName} ${when} (${p.reviewDueAt.slice(0, 10)}). Review: ${url}`,
      };
    }
    case "exception-expiring": {
      const p = payload as ExceptionExpiringPayload;
      const url = absoluteUrl(p.exceptionUrl);
      const when = fmtDays(p.daysUntilExpiry, "expired", "expires");
      const body = `<p>The exception <strong>${escapeHtml(p.exceptionTitle)}</strong> (${escapeHtml(p.controlRef)}) for <strong>${escapeHtml(p.agentName)}</strong> at ${escapeHtml(p.orgName)} ${when} (${escapeHtml(p.expiresAt.slice(0, 10))}).</p><p>${p.isExpired ? "The manual may no longer satisfy certification requirements until this is renewed or closed." : "Renew, replace, or close it before it lapses."}</p>`;
      return {
        html: wrapEmailHtml({
          heading: p.isExpired ? "Exception expired" : "Exception expiring soon",
          bodyHtml: body,
          ctaLabel: "Review exception",
          ctaUrl: url,
        }),
        text: `${p.isExpired ? "Expired" : "Expiring soon"}: exception "${p.exceptionTitle}" (${p.controlRef}) for ${p.agentName} at ${p.orgName} ${when} (${p.expiresAt.slice(0, 10)}). Review: ${url}`,
      };
    }
    case "trial-expiring": {
      const p = payload as TrialExpiringPayload;
      const url = absoluteUrl(p.upgradeUrl);
      const when = fmtDays(p.daysUntilExpiry, "ended", "ends");
      const body = `<p>${escapeHtml(p.orgName)}'s Glovebox trial ${when} (${escapeHtml(p.trialEndsAt.slice(0, 10))}).</p><p>${p.isExpired ? "Upgrade to keep generating and certifying manuals without interruption." : "Upgrade any time before then to avoid a gap."}</p>`;
      return {
        html: wrapEmailHtml({
          heading: p.isExpired ? "Your trial has ended" : "Your trial is ending soon",
          bodyHtml: body,
          ctaLabel: "Upgrade plan",
          ctaUrl: url,
        }),
        text: `${p.isExpired ? "Ended" : "Ending soon"}: ${p.orgName}'s trial ${when} (${p.trialEndsAt.slice(0, 10)}). Upgrade: ${url}`,
      };
    }
    case "acknowledgement-request": {
      const p = payload as AcknowledgementRequestPayload;
      const url = absoluteUrl(p.manualUrl);
      const requester = p.requestedByName ? escapeHtml(p.requestedByName) : "Someone on your team";
      const body = `<p>${requester} has requested that you read and acknowledge the <strong>${escapeHtml(p.audience)}</strong> manual for <strong>${escapeHtml(p.agentName)}</strong> at ${escapeHtml(p.orgName)}.</p><p>Acknowledging records your name, the exact version, and a timestamp against the manual.</p>`;
      return {
        html: wrapEmailHtml({
          heading: "Acknowledgement requested",
          bodyHtml: body,
          ctaLabel: "Review & acknowledge",
          ctaUrl: url,
        }),
        text: `Acknowledgement requested: the ${p.audience} manual for ${p.agentName} at ${p.orgName}. Review & acknowledge: ${url}`,
      };
    }
    case "pilot-application-received": {
      const p = payload as PilotApplicationReceivedPayload;
      const body = `<p>Thanks, ${escapeHtml(p.name)} — we received your pilot application for <strong>${escapeHtml(p.firm)}</strong> (${escapeHtml(p.agentCount)} agents).</p><p>A founder will follow up within one business day to schedule the pilot.</p>`;
      return {
        html: wrapEmailHtml({ heading: "We received your pilot application", bodyHtml: body }),
        text: `Thanks, ${p.name} — we received your pilot application for ${p.firm} (${p.agentCount} agents). We'll follow up within one business day.`,
      };
    }
    default: {
      // Exhaustiveness guard — new templates must be added to the switch above.
      const _exhaustive: never = template;
      throw new Error(`[email] no renderer for template "${_exhaustive as string}"`);
    }
  }
}

// ================= send + log =================

/**
 * Renders and sends one templated email, and always writes an `email_log`
 * row regardless of outcome. Never throws.
 */
export async function sendEmail<T extends EmailTemplate>(input: SendEmailInput<T>): Promise<SendEmailResult> {
  const { to, template, subject, payload, orgId = null } = input;
  const apiKey = process.env.RESEND_API_KEY;

  let status: "sent" | "queued" | "failed" = "queued";
  let providerId: string | null = null;

  const { html, text } = renderTemplate(template, payload);

  if (apiKey) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(apiKey);
      const { data, error } = await resend.emails.send({ from: EMAIL_FROM, to, subject, html, text });
      if (error) {
        status = "failed";
        console.error(`[email] Resend rejected "${template}" to ${to}`, error);
      } else {
        status = "sent";
        providerId = data?.id ?? null;
      }
    } catch (err) {
      status = "failed";
      console.error(`[email] failed to send "${template}" to ${to}, logging instead`, err);
      console.log(`\n[glovebox] (email send failed) ${subject} -> ${to}\n`);
    }
  } else {
    console.log(`\n[glovebox] (no RESEND_API_KEY) ${template} -> ${to}: ${subject}\n`);
  }

  const emailLogId = newId();
  try {
    await db.insert(emailLog).values({
      id: emailLogId,
      orgId,
      toEmail: to,
      template,
      subject,
      payload: payload as unknown as Record<string, unknown>,
      providerId,
      status,
      sentAt: status === "sent" ? new Date() : null,
    });
  } catch (err) {
    console.error("[email] failed to write email_log row", err);
  }

  return { status, providerId, emailLogId };
}

/**
 * True if an `email_log` row already exists for this (template, org,
 * recipient) since the start of today (UTC). Used by the cron routes to
 * avoid re-notifying the same person twice if a job runs more than once in
 * a day. Fails open (returns false) if the check itself errors, so a
 * transient DB hiccup never silently suppresses a real notification.
 */
export async function hasSentToday(template: EmailTemplate, orgId: string, toEmail: string): Promise<boolean> {
  try {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const existing = await db.query.emailLog.findFirst({
      where: and(
        eq(emailLog.template, template),
        eq(emailLog.orgId, orgId),
        eq(emailLog.toEmail, toEmail),
        gte(emailLog.createdAt, startOfDay)
      ),
    });
    return !!existing;
  } catch (err) {
    console.error("[email] hasSentToday check failed, assuming not sent yet", err);
    return false;
  }
}
