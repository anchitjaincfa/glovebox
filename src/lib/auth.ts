/**
 * Auth.js v5, database sessions, Resend magic-link email as the only
 * provider. There is no password anywhere in this product.
 *
 * If RESEND_API_KEY is unset (local dev, this demo build's default
 * environment), the magic link is logged to the server console instead of
 * emailed — sign-in still works end to end, it just requires reading the
 * terminal. Never throws for a missing key.
 */

import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, emailLog, sessions, users, verificationTokens } from "@/db/schema";
import { newId } from "@/lib/ids";

const EMAIL_FROM = process.env.EMAIL_FROM || "Glovebox <onboarding@resend.dev>";

if (!process.env.AUTH_SECRET) {
  // Auth.js needs a secret to sign CSRF/session artifacts. Never crash the
  // app over a missing env var in a demo/local environment — fall back to a
  // fixed dev-only value and say so loudly.
  console.warn(
    "[auth] AUTH_SECRET is not set — using an insecure development fallback. Set AUTH_SECRET before going to production."
  );
}

function magicLinkEmailHtml(url: string): string {
  return `<!doctype html><html><body style="font-family:sans-serif;background:#f5f5f4;padding:32px;">
    <table style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:32px;">
      <tr><td>
        <p style="font-size:18px;font-weight:600;margin:0 0 16px;">Sign in to Glovebox</p>
        <p style="color:#57534e;margin:0 0 24px;">Click the button below to sign in. This link expires in 24 hours and can only be used once.</p>
        <a href="${url}" style="display:inline-block;background:#1c1917;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">Sign in</a>
        <p style="color:#a8a29e;font-size:12px;margin:24px 0 0;">If you didn't request this, you can safely ignore this email.</p>
      </td></tr>
    </table>
  </body></html>`;
}

async function sendAuthEmail(to: string, url: string): Promise<void> {
  const subject = "Sign in to Glovebox";
  const apiKey = process.env.RESEND_API_KEY;
  let status: "sent" | "queued" | "failed" = "queued";
  let providerId: string | null = null;

  if (apiKey) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(apiKey);
      const { data, error } = await resend.emails.send({
        from: EMAIL_FROM,
        to,
        subject,
        html: magicLinkEmailHtml(url),
        text: `Sign in to Glovebox: ${url}`,
      });
      if (error) {
        status = "failed";
        console.error("[auth] Resend rejected the magic-link email", error);
      } else {
        status = "sent";
        providerId = data?.id ?? null;
      }
    } catch (err) {
      status = "failed";
      console.error("[auth] failed to send magic-link email, falling back to console", err);
      console.log(`\n[glovebox] Magic link for ${to}:\n${url}\n`);
    }
  } else {
    console.log(`\n[glovebox] Magic link for ${to}:\n${url}\n`);
  }

  try {
    await db.insert(emailLog).values({
      id: newId(),
      orgId: null,
      toEmail: to,
      template: "auth_magic_link",
      subject,
      payload: { url },
      providerId,
      status,
      sentAt: status === "sent" ? new Date() : null,
    });
  } catch (err) {
    console.error("[auth] failed to write email_log row", err);
  }
}

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: { strategy: "database" },
  secret: process.env.AUTH_SECRET || "glovebox-insecure-dev-secret-do-not-use-in-production",
  trustHost: true,
  pages: {
    signIn: "/login",
    verifyRequest: "/verify-request",
  },
  providers: [
    {
      id: "resend",
      type: "email",
      name: "Email",
      from: EMAIL_FROM,
      maxAge: 24 * 60 * 60,
      async sendVerificationRequest({ identifier, url }) {
        await sendAuthEmail(identifier, url);
      },
    },
  ],
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
      }
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      if (user?.id) {
        await db
          .update(users)
          .set({ lastLoginAt: new Date() })
          .where(eq(users.id, user.id))
          .catch((err) => console.error("[auth] failed to stamp lastLoginAt", err));
      }
    },
  },
});
