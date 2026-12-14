import "server-only";
import { db } from "@/lib/db";

export type RateLimitResult = { ok: true } | { ok: false; retryAfterMs: number };

/**
 * Fixed-window counter in Postgres (single atomic upsert — no read/modify race).
 * Good enough for auth throttling at this scale; no Redis.
 */
export async function takeToken(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStart = new Date(Math.floor(now / windowMs) * windowMs);
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimitBucket" ("id", "key", "windowStart", "count")
    VALUES (${`rl_${windowStart.getTime()}_${key}`.slice(0, 120)}, ${key}, ${windowStart}, 1)
    ON CONFLICT ("key", "windowStart")
    DO UPDATE SET "count" = "RateLimitBucket"."count" + 1
    RETURNING "count"
  `;
  const count = rows[0]?.count ?? 0;
  if (count > limit) {
    return { ok: false, retryAfterMs: windowStart.getTime() + windowMs - now };
  }
  return { ok: true };
}

export async function isRateLimited(key: string, limit: number, windowMs: number) {
  return !(await takeToken(key, limit, windowMs)).ok;
}

/** Housekeeping for the bucket table — called from a scheduled job. */
export async function pruneRateLimits(olderThanMs = 1000 * 60 * 60 * 24) {
  await db.rateLimitBucket.deleteMany({
    where: { windowStart: { lt: new Date(Date.now() - olderThanMs) } },
  });
}
