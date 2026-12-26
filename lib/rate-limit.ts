import "server-only";
import { getDb } from "@/lib/db";

/** Returns false once a key has been used more than `max` times in the window. */
export async function allow(key: string, max: number, seconds: number) {
  const now = new Date();
  const reset = new Date(now.getTime() + seconds * 1000);
  const [row] = await getDb().$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" (key, count, "resetAt") VALUES (${key}, 1, ${reset})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN "RateLimit"."resetAt" < ${now} THEN 1 ELSE "RateLimit".count + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < ${now} THEN ${reset} ELSE "RateLimit"."resetAt" END
    RETURNING count`;
  return row.count <= max;
}