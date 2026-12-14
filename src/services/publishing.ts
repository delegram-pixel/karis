import "server-only";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { hashContent, randomToken } from "@/lib/crypto";
import { channelCanPublish, getValidAccessToken } from "@/services/channels";
import { publishViaApi } from "@/lib/youtube/publisher";
import { notify } from "@/services/notifications";
import { audit } from "@/services/audit";

const CLAIM_TTL_MS = 10 * 60 * 1000;
const BACKOFF_MS = [5 * 60_000, 15 * 60_000, 60 * 60_000, 6 * 60 * 60_000];

export type PublishResult =
  | { status: "PUBLISHED"; youtubePostId?: string }
  | { status: "MANUAL_REQUIRED"; message: string }
  | { status: "RETRY"; message: string }
  | { status: "SKIPPED"; message: string }
  | { status: "FAILED"; message: string };

function isDue(post: { scheduledAt: Date | null }) {
  return !post.scheduledAt || post.scheduledAt.getTime() <= Date.now();
}

/**
 * The only path that can mark a post PUBLISHED through the API.
 * Order is intentional: verify, then claim atomically, then dispatch.
 */
export async function publishPost(postId: string): Promise<PublishResult> {
  const post = await db.post.findUnique({
    where: { id: postId },
    include: {
      channel: {
        select: { id: true, youtubeChannelId: true, status: true, scope: true },
      },
    },
  });

  if (!post) return { status: "SKIPPED", message: "Post no longer exists." };
  if (post.status === "PUBLISHED") {
    return { status: "PUBLISHED", youtubePostId: post.youtubePostId ?? undefined };
  }
  if (post.status === "PUBLISHING" && post.publishClaimExpiresAt && post.publishClaimExpiresAt > new Date()) {
    return { status: "SKIPPED", message: "Another worker owns this publish." };
  }

  // 1. approval — of the exact text that would be sent
  if (!post.approvedAt || !post.approvedContentHash || post.approvedContentHash !== post.contentHash) {
    await fail(post.id, "PERMANENT", "Post was not approved for this exact content.");
    return { status: "FAILED", message: "Post is not approved." };
  }
  if (post.status !== "APPROVED" && post.status !== "SCHEDULED") {
    return { status: "SKIPPED", message: `Post is ${post.status.toLowerCase()}.` };
  }
  if (!isDue(post)) {
    return { status: "SKIPPED", message: "Not scheduled yet." };
  }

  // 2. channel
  if (!post.channel) {
    await fail(post.id, "PERMANENT", "The channel for this post was removed.");
    return { status: "FAILED", message: "Channel missing." };
  }
  if (post.channel.status === "DISCONNECTED") {
    await fail(post.id, "PERMANENT", "Channel is disconnected.");
    return { status: "FAILED", message: "Channel disconnected." };
  }

  // A hand-added channel has no grant. Do not claim or call the API for it.
  if (post.channel.status === "MANUAL") {
    await release(
      post.id,
      post.status,
      "This channel is manual-only — publish the approved text on YouTube, then confirm it here.",
    );
    return { status: "MANUAL_REQUIRED", message: "Manual-only channel." };
  }

  // 3. access — before claiming, so a revoked grant does not burn a claim
  let accessToken: string;
  try {
    accessToken = await getValidAccessToken(post.userId, post.channel.id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NEEDS_RECONNECT") {
      await release(post.id, post.status, "YouTube access expired — reconnect the channel.");
      return { status: "MANUAL_REQUIRED", message: error.message };
    }
    if (error instanceof AppError && error.code === "MANUAL_ONLY") {
      await release(post.id, post.status, error.message);
      return { status: "MANUAL_REQUIRED", message: error.message };
    }
    return { status: "RETRY", message: error instanceof Error ? error.message : "Token refresh failed." };
  }

  // 4. eligibility: this project can only publish through the API with access
  if (!channelCanPublish({ status: post.channel.status, scope: post.channel.scope })) {
    await release(post.id, post.status, "API publishing is unavailable for this project — publish manually from the review screen.");
    return {
      status: "MANUAL_REQUIRED",
      message: "API publishing unavailable. Use the manual publish flow.",
    };
  }

  // 5. atomic claim
  const claimId = randomToken(12);
  const claimed = await db.post.updateMany({
    where: {
      id: post.id,
      status: { in: ["APPROVED", "SCHEDULED"] },
      contentHash: post.contentHash,
      approvedContentHash: post.contentHash,
      approvedAt: { not: null },
      OR: [{ scheduledAt: null }, { scheduledAt: { lte: new Date() } }],
    },
    data: {
      status: "PUBLISHING",
      publishClaimId: claimId,
      publishClaimExpiresAt: new Date(Date.now() + CLAIM_TTL_MS),
      publishAttemptCount: { increment: 1 },
    },
  });

  if (claimed.count !== 1) return { status: "SKIPPED", message: "Publish was claimed elsewhere." };

  const claimedPost = await db.post.findUnique({
    where: { id: post.id },
    select: { publishAttemptCount: true, content: true, youtubePostId: true },
  });
  const attemptNo = claimedPost?.publishAttemptCount ?? 1;

  if (claimedPost?.youtubePostId) {
    await db.post.update({
      where: { id: post.id },
      data: { status: "PUBLISHED", publishedAt: new Date(), publishClaimId: null, publishClaimExpiresAt: null },
    });
    return { status: "PUBLISHED", youtubePostId: claimedPost.youtubePostId };
  }

  const attempt = await db.publishingAttempt.create({
    data: {
      postId: post.id,
      attemptNo,
      method: "API",
      idempotencyKey: `api:${post.id}:${attemptNo}`,
      status: "STARTED",
    },
    select: { id: true },
  });

  const outcome = await publishViaApi(
    accessToken,
    post.channel.youtubeChannelId,
    claimedPost?.content ?? post.content,
  );

  if (outcome.ok) {
    await db.$transaction([
      db.post.update({
        where: { id: post.id },
        data: {
          status: "PUBLISHED",
          publishingMethod: "API",
          publishedAt: new Date(),
          youtubePostId: outcome.youtubePostId,
          errorMessage: null,
          failureKind: null,
          nextAttemptAt: null,
          publishClaimId: null,
          publishClaimExpiresAt: null,
        },
      }),
      db.publishingAttempt.update({
        where: { id: attempt.id },
        data: { status: "SUCCEEDED", finishedAt: new Date(), youtubePostId: outcome.youtubePostId, httpStatus: 200 },
      }),
    ]);

    await audit({
      userId: post.userId,
      entity: "post",
      entityId: post.id,
      action: "post.publish_api",
      toStatus: "PUBLISHED",
    });
    await notify({
      userId: post.userId,
      kind: "PUBLISHED",
      title: "Post published",
      body: "Your approved post is live on YouTube.",
      href: `/review/${post.id}`,
      email: true,
    });
    return { status: "PUBLISHED", youtubePostId: outcome.youtubePostId };
  }

  await db.publishingAttempt.update({
    where: { id: attempt.id },
    data: { status: "FAILED", finishedAt: new Date(), errorCode: outcome.code, errorMessage: outcome.message },
  });

  if (outcome.kind === "UNAVAILABLE") {
    await release(post.id, post.status, `${outcome.message} Publish manually from this screen.`);
    return { status: "MANUAL_REQUIRED", message: outcome.message };
  }

  if (outcome.kind === "PERMANENT") {
    await fail(post.id, "PERMANENT", outcome.message);
    return { status: "FAILED", message: outcome.message };
  }

  return retryOrFail(post.id, post.userId, attemptNo, outcome.message);
}

async function release(postId: string, intended: string, message: string) {
  await db.post.updateMany({
    where: { id: postId, status: "PUBLISHING" },
    data: {
      status: intended === "SCHEDULED" ? "SCHEDULED" : "APPROVED",
      publishClaimId: null,
      publishClaimExpiresAt: null,
      errorMessage: message,
      nextAttemptAt: null, // do not loop; the manual flow takes over
    },
  });
}

async function fail(postId: string, kind: "RETRYABLE" | "PERMANENT", message: string) {
  const post = await db.post
    .update({
      where: { id: postId },
      data: {
        status: "FAILED",
        failureKind: kind,
        errorMessage: message,
        publishClaimId: null,
        publishClaimExpiresAt: null,
        nextAttemptAt: null,
      },
      select: { userId: true },
    })
    .catch(() => null);

  if (post) {
    await notify({
      userId: post.userId,
      kind: "PUBLISH_FAILED",
      title: "A post failed to publish",
      body: message,
      href: `/review/${postId}`,
      email: true,
    });
  }
}

async function retryOrFail(postId: string, userId: string, attemptNo: number, message: string) {
  const exhausted = attemptNo >= BACKOFF_MS.length;
  if (exhausted) {
    await fail(postId, "PERMANENT", `${message} Retries exhausted.`);
    return { status: "FAILED" as const, message };
  }

  const backoff = BACKOFF_MS[Math.min(attemptNo - 1, BACKOFF_MS.length - 1)] ?? BACKOFF_MS[0]!;
  await db.post.update({
    where: { id: postId },
    data: {
      status: "SCHEDULED",
      scheduledAt: null,
      failureKind: "RETRYABLE",
      errorMessage: message,
      nextAttemptAt: new Date(Date.now() + backoff),
      publishClaimId: null,
      publishClaimExpiresAt: null,
    },
  });

  await audit({
    userId,
    entity: "post",
    entityId: postId,
    action: "post.publish_retry",
    metadata: { attemptNo, message },
  });

  return { status: "RETRY" as const, message };
}

export async function publishNow(userId: string, postId: string) {
  const post = await db.post.findFirst({
    where: { id: postId, userId },
    select: { id: true, status: true, approvedAt: true },
  });
  if (!post) throw new AppError("POST_NOT_FOUND", "Post not found.");
  if (!post.approvedAt) throw new AppError("NOT_APPROVED", "Approve the post first.");
  if (post.status !== "APPROVED" && post.status !== "SCHEDULED") {
    throw new AppError("INVALID_TRANSITION", "Only an approved post can be published.");
  }
  await db.post.update({
    where: { id: postId },
    data: { status: "SCHEDULED", scheduledAt: null, nextAttemptAt: new Date(), failureKind: null },
  });
  return publishPost(postId);
}

/** Marks a published hash so a re-run cannot double-post. */
export async function hasPublished(postId: string) {
  const post = await db.post.findUnique({ where: { id: postId }, select: { youtubePostId: true, status: true } });
  return Boolean(post?.youtubePostId) || post?.status === "PUBLISHED";
}

export function contentHashOf(content: string) {
  return hashContent(content);
}
