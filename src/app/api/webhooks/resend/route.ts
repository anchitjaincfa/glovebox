/**
 * Resend delivery/bounce webhook (M10). Resend POSTs event payloads shaped
 * like `{ type: "email.delivered", data: { email_id, ... } }`; this route
 * maps `type` to our `email_status` enum and updates the matching
 * `email_log` row by `provider_id` (the id Resend returned at send time).
 *
 * Resend signs webhooks with Svix (`svix-id` / `svix-timestamp` /
 * `svix-signature` headers) using a per-endpoint signing secret generated
 * when the webhook is configured in the Resend dashboard. No such secret
 * is among this project's provisioned env vars, so signature verification
 * is best-effort: if a `RESEND_WEBHOOK_SECRET` is ever set, this route
 * will start requiring the headers; until then it accepts payloads as-is
 * (delivery status is not itself sensitive — worst case an attacker can
 * forge a status flip on an email_log row).
 *
 * Always returns 200 for a structurally valid payload, even when no
 * matching row is found, so Resend doesn't retry indefinitely for events
 * about emails we never logged (e.g. a stale/rotated provider id).
 */
import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { emailLog } from "@/db/schema";

export const runtime = "nodejs";

type ResendEventType =
  | "email.sent"
  | "email.delivered"
  | "email.delivery_delayed"
  | "email.bounced"
  | "email.complained"
  | "email.opened"
  | "email.clicked"
  | "email.failed";

interface ResendWebhookPayload {
  type?: ResendEventType | string;
  data?: {
    email_id?: string;
    [key: string]: unknown;
  };
}

const STATUS_BY_EVENT: Partial<Record<ResendEventType, "queued" | "sent" | "delivered" | "bounced" | "failed">> = {
  "email.sent": "sent",
  "email.delivered": "delivered",
  "email.bounced": "bounced",
  "email.complained": "bounced",
  "email.failed": "failed",
};

async function verifySignature(req: NextRequest, rawBody: string): Promise<boolean> {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return true; // no secret provisioned — accept, see file header

  const svixId = req.headers.get("svix-id");
  const svixTimestamp = req.headers.get("svix-timestamp");
  const svixSignature = req.headers.get("svix-signature");
  if (!svixId || !svixTimestamp || !svixSignature) return false;

  try {
    const { createHmac } = await import("node:crypto");
    const secretBytes = Buffer.from(secret.split("_").pop() ?? secret, "base64");
    const signedContent = `${svixId}.${svixTimestamp}.${rawBody}`;
    const expected = createHmac("sha256", secretBytes).update(signedContent).digest("base64");
    return svixSignature.split(" ").some((sig) => sig.split(",")[1] === expected);
  } catch (err) {
    console.error("[webhooks:resend] signature verification threw, rejecting", err);
    return false;
  }
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();

  if (!(await verifySignature(req, rawBody))) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: ResendWebhookPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const emailId = payload.data?.email_id;
  const eventType = payload.type;

  if (!emailId || !eventType) {
    // Structurally odd but not our problem to retry forever over.
    return NextResponse.json({ ok: true, ignored: "missing email_id or type" });
  }

  const nextStatus = STATUS_BY_EVENT[eventType as ResendEventType];
  if (!nextStatus) {
    // Event we don't track a status for (opened/clicked/delayed) — no-op, still 200.
    return NextResponse.json({ ok: true, ignored: `unhandled event type "${eventType}"` });
  }

  try {
    const existing = await db.query.emailLog.findFirst({ where: eq(emailLog.providerId, emailId) });
    if (!existing) {
      return NextResponse.json({ ok: true, ignored: `no email_log row for provider id "${emailId}"` });
    }

    await db
      .update(emailLog)
      .set({
        status: nextStatus,
        sentAt: nextStatus === "sent" || nextStatus === "delivered" ? (existing.sentAt ?? new Date()) : existing.sentAt,
      })
      .where(eq(emailLog.providerId, emailId));

    return NextResponse.json({ ok: true, updated: existing.id, status: nextStatus });
  } catch (err) {
    console.error("[webhooks:resend] failed to update email_log", err);
    // Still 200: a DB hiccup on our side shouldn't make Resend hammer retries
    // over an event that isn't actionable for the sender anyway.
    return NextResponse.json({ ok: false, error: "internal error recording status" }, { status: 200 });
  }
}
