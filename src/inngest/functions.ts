import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/config";
import { inngest } from "@/inngest/client";
import { generatePostForStrategy, nextRunAfter } from "@/services/generation";
import { publishPost } from "@/services/publishing";
import { channelCanPublish } from "@/services/channels";
import { pruneRateLimits } from "@/lib/rate-limit";

/** Every 15 minutes: find strategies whose nextRunAt has passed. */
export const scanGeneration = inngest.createFunction(
  { id: "scan-generation", name: "Scan due strategies", triggers: [{ cron: "*/15 * * * *" }] },
  async ({ step, logger }) => {
    const due = await step.run("find-due-strategies", async () => {
      const rows = await db.contentStrategy.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          generationFrequency: { not: "MANUAL" },
          nextRunAt: { lte: new Date() },
          channel: { status: { in: ["CONNECTED", "MANUAL"] } },
        },
        select: { id: true, userId: true, postsPerRun: true, nextRunAt: true, generationFrequency: true },
        take: 50,
      });

      // Optimistically advance the slot so a slow run cannot double-fire.
      for (const row of rows) {
        await db.contentStrategy.updateMany({
          where: { id: row.id, nextRunAt: row.nextRunAt },
          data: { nextRunAt: nextRunAfter(row.generationFrequency) },
        });
      }
      return rows;
    });

    if (!due.length) return { scanned: 0, queued: 0 };

    const events = due.flatMap((s) =>
      Array.from({ length: Math.min(s.postsPerRun, 3) }, () => ({
        name: "generation/requested" as const,
        data: { strategyId: s.id, userId: s.userId, trigger: "SCHEDULED" as const },
      })),
    );

    await step.sendEvent("queue-generation", events);
    logger.info(`queued ${events.length} generation jobs for ${due.length} strategies`);
    return { scanned: due.length, queued: events.length };
  },
);

/** Worker: one post per event, one at a time per user. */
export const generatePost = inngest.createFunction(
  {
    id: "generate-post",
    name: "Generate a post",
    retries: 3,
    concurrency: [{ key: "event.data.userId", limit: 1 }],
    triggers: [{ event: "generation/requested" }],
  },
  async ({ event, step, logger }) => {
    const data = event.data as {
      strategyId: string;
      userId: string;
      trigger: "SCHEDULED" | "MANUAL";
      extraInstructions?: string;
    };

    const result = await step.run("generate", async () => {
      return generatePostForStrategy({
        userId: data.userId,
        strategyId: data.strategyId,
        trigger: data.trigger,
        extraInstructions: data.extraInstructions,
      });
    });

    logger.info("generated post", result);
    return result;
  },
);

/** Every 5 minutes: approved posts whose time has come. */
export const scanPublish = inngest.createFunction(
  { id: "scan-publish", name: "Scan publishable posts", triggers: [{ cron: "*/5 * * * *" }] },
  async ({ step, logger }) => {
    if (!env.youtubeCommunityPostsEnabled) {
      return { queued: 0, skipped: "API publishing is disabled; manual publishing remains available." };
    }

    const due = await step.run("find-due-posts", async () => {
      const posts = await db.post.findMany({
        where: {
          status: { in: ["APPROVED", "SCHEDULED"] },
          approvedAt: { not: null },
          user: { is: { status: "ACTIVE" } },
          AND: [
            { OR: [{ scheduledAt: null }, { scheduledAt: { lte: new Date() } }] },
            { OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: new Date() } }] },
          ],
        },
        select: {
          id: true,
          publishAttemptCount: true,
          channel: { select: { status: true, scope: true } },
        },
        orderBy: { nextAttemptAt: "asc" },
        take: 50,
      });
      return posts.filter((post) => post.channel && channelCanPublish(post.channel));
    });

    if (!due.length) return { queued: 0 };

    await step.sendEvent(
      "queue-publish",
      due.map((post) => ({
        name: "publish/requested" as const,
        data: {
          postId: post.id,
          idempotencyKey: `${post.id}:${post.publishAttemptCount}:${Math.floor(Date.now() / 300_000)}`,
        },
      })),
    );

    logger.info(`queued ${due.length} publish jobs`);
    return { queued: due.length };
  },
);

/** Worker: claim + publish. Duplicate-safe via DB claim and idempotency key. */
export const publishApprovedPost = inngest.createFunction(
  {
    id: "publish-post",
    name: "Publish an approved post",
    retries: 4,
    idempotency: "event.data.idempotencyKey",
    concurrency: [{ key: "event.data.postId", limit: 1 }],
    triggers: [{ event: "publish/requested" }],
  },
  async ({ event, step, logger }) => {
    const { postId } = event.data as { postId: string };
    const result = await step.run("publish", async () => publishPost(postId));
    logger.info("publish result", { postId, ...result });
    return result;
  },
);

/** Daily hygiene. Deliberately small — no other jobs. */
export const dailyMaintenance = inngest.createFunction(
  { id: "daily-maintenance", name: "Daily maintenance", triggers: [{ cron: "0 4 * * *" }] },
  async ({ step }) => {
    const pruned = await step.run("prune-rate-limits", async () => {
      await pruneRateLimits();
      return true;
    });
    const swept = await step.run("sweep-stale-claims", async () => {
      const res = await db.post.updateMany({
        where: { status: "PUBLISHING", publishClaimExpiresAt: { lt: new Date() } },
        data: {
          status: "SCHEDULED",
          publishClaimId: null,
          publishClaimExpiresAt: null,
          errorMessage: "Publishing stalled and was released for retry.",
          nextAttemptAt: new Date(),
        },
      });
      return res.count;
    });
    return { pruned, swept };
  },
);

export const functions = [
  scanGeneration,
  generatePost,
  scanPublish,
  publishApprovedPost,
  dailyMaintenance,
];
