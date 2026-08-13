import "server-only";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";

/**
 * The public demo entry point. Per docs/PLAN.md §9, the single most
 * important seeding decision in the whole plan: an anonymous visitor lands
 * signed in as Tom Okafor -- Staff Accountant, the LEAST privileged seat at
 * the seeded Harbor & Vance CPAs org. That is what makes the denial step
 * (try to certify a manual, get a real 403 with a real request id) land as
 * a demonstration of a real control system rather than a gimmick.
 *
 * This creates a real Auth.js v5 database session row for Tom and sets the
 * same session cookie Auth.js itself would set, then redirects into the
 * app. No credentials are checked -- this route always signs in as Tom,
 * nothing else, so there's nothing here for a visitor to escalate.
 */
export async function GET() {
  const [tom] = await db.select().from(users).where(eq(users.email, "tom@harborvance.example")).limit(1);

  if (!tom) {
    return NextResponse.redirect(
      new URL(
        "/pilot?note=" + encodeURIComponent("The live demo is being reseeded -- check back shortly, or apply for a pilot slot."),
        process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
      )
    );
  }

  const sessionToken = crypto.randomUUID();
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h, matches a typical demo visit window

  await db.insert(sessions).values({
    sessionToken,
    userId: tom.id,
    expires,
  });

  const useSecureCookies = process.env.NODE_ENV === "production";
  const cookieName = (useSecureCookies ? "__Secure-" : "") + "authjs.session-token";

  const cookieStore = await cookies();
  cookieStore.set(cookieName, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: useSecureCookies,
    expires,
  });

  const target = new URL("/app/harbor-vance/agents?tour=1", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000");
  return NextResponse.redirect(target);
}
