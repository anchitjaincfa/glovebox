import { handlers } from "@/lib/auth";

// Auth.js needs node:crypto and a real DB connection (Drizzle/postgres) —
// not edge-safe.
export const runtime = "nodejs";

export const { GET, POST } = handlers;
