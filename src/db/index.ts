import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

// One shared connection pool per server process. Serverless-friendly: low
// max, short idle timeout.
const client = postgres(connectionString, { max: 5, idle_timeout: 20, prepare: false });

export const db = drizzle(client, { schema });
// Import row shapes from "@/db/schema" directly, e.g.: import { agents } from "@/db/schema"
