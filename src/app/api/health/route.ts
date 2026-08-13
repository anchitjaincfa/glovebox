/**
 * Liveness/readiness probe (M10). Runs a trivial query against Postgres so
 * uptime monitoring can distinguish "app is up but DB is unreachable" from
 * a real 200. Never throws — a DB failure becomes a 503 with the error
 * message, not an unhandled crash.
 */
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const runtime = "nodejs";

export async function GET() {
  const startedAt = Date.now();
  try {
    await db.execute(sql`select 1`);
    return NextResponse.json({
      status: "ok",
      db: "up",
      latencyMs: Date.now() - startedAt,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[health] DB check failed", err);
    return NextResponse.json(
      {
        status: "error",
        db: "down",
        error: err instanceof Error ? err.message : "unknown error",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
