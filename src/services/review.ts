import "server-only";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { hashContent } from "@/lib/crypto";
import { env } from "@/lib/config";
import { audit } from "@/services/audit";
import type { PostStatus } from "@/generated/prisma/enums";

const LOCKED: PostStatus[] = ["PUBLISHING", "PUBLISHED"];

export const reviewQueueWhere = (userId: string, status?: PostStatus[]) => ({
  userId,
  ...(status?.length ? { status: { in: status } } : {}),
});

export function listPosts(userId: string, take = 50) {
  return db.post.findMany({
    where: { userId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take,
    include: {
      channel: { select: { channelName: true, channelHandle: true, avatarUrl: true } },
      strategy: { select: { id: true, name: true } },
    },
  });
}

export async function getPost(userId: string, postId: string) {
  const post = await db.post.findFirst({
    where: { id: postId, userId },
    include: {
      channel: { select: { id: true, channelName: true, channelHandle: true, avatarUrl: true, status: true, scope: true, youtubeChannelId: true } },
      strategy: { select: { id: true, name: true, hashtags: true } },
      publishingAttempts: { orderBy: { attemptNo: "desc" }, take: 5 },
    },
  });
  if (!post) throw new AppError("POST_NOT_FOUND", "Post not found.");
  return post;
}

export async function savePostContent(userId: string, postId: string, content: string) {
  const post = await db.post.findFirst({
    where: { id: postId, userId },
    select: { id: true, status: true, contentHash: true },
  });
  if (!post) throw new AppError("POST_NOT_FOUND", "Post not found.");
  if (LOCKED.includes(post.status)) {
    throw new AppError("POST_LOCKED", "A post that is publishing or published cannot be edited.");
  }

  const trimmed = content.trim();
  if (!trimmed) throw new AppError("CONTENT_EMPTY", "Content cannot be empty.", "content");
  if (trimmed.length > env.MAX_POST_CHARS + 200) {
    throw new AppError("CONTENT_TOO_LONG", `Keep it under ${env.MAX_POST_CHARS + 200} characters.`, "content");
  }

  const newHash = hashContent(trimmed);
  const needsReapproval = post.status === "APPROVED" || post.status === "SCHEDULED";

  await db.post.update({
    where: { id: post.id },
    data: {
      content: trimmed,
      contentHash: newHash,
      status: needsReapproval ? "PENDING_REVIEW" : "PENDING_REVIEW",
      // Editing always revokes approval and scheduling — approval is of exact text.
      approvedAt: null,
      approvedByUserId: null,
      approvedContentHash: null,
      scheduledAt: null,
      errorMessage: null,
      failureKind: null,
    },
  });

  await audit({
    userId,
    entity: "post",
    entityId: post.id,
    action: needsReapproval ? "post.edit_revokes_approval" : "post.edit",
    fromStatus: post.status,
    toStatus: "PENDING_REVIEW",
    metadata: { fromHash: post.contentHash, toHash: newHash },
  });
}

export async function approvePost(userId: string, postId: string) {
  const post = await db.post.findFirst({
    where: { id: postId, userId },
    select: { id: true, status: true, contentHash: true, channelId: true },
  });
  if (!post) throw new AppError("POST_NOT_FOUND", "Post not found.");
  if (post.status !== "PENDING_REVIEW" && post.status !== "DRAFT") {
    throw new AppError("INVALID_TRANSITION", `A ${post.status.toLowerCase()} post cannot be approved.`);
  }

  if (post.channelId) {
    const channel = await db.channel.findUnique({
      where: { id: post.channelId },
      select: { status: true },
    });
    if (!channel || channel.status === "DISCONNECTED") {
      throw new AppError("CHANNEL_DISCONNECTED", "Reconnect the channel before approving this post.");
    }
  }

  const updated = await db.post.updateMany({
    where: { id: post.id, userId, status: { in: ["PENDING_REVIEW", "DRAFT"] }, contentHash: post.contentHash },
    data: {
      status: "APPROVED",
      approvedAt: new Date(),
      approvedByUserId: userId,
      approvedContentHash: post.contentHash,
      errorMessage: null,
      failureKind: null,
    },
  });
  if (updated.count !== 1) throw new AppError("INVALID_TRANSITION", "Post changed while approving. Reload.");

  await audit({ userId, entity: "post", entityId: post.id, action: "post.approve", toStatus: "APPROVED" });
}

export async function rejectPost(userId: string, postId: string, note?: string) {
  const post = await db.post.findFirst({
    where: { id: postId, userId },
    select: { id: true, status: true },
  });
  if (!post) throw new AppError("POST_NOT_FOUND", "Post not found.");
  if (LOCKED.includes(post.status) || post.status === "REJECTED") {
    throw new AppError("INVALID_TRANSITION", `A ${post.status.toLowerCase()} post cannot be rejected.`);
  }

  await db.post.update({
    where: { id: post.id },
    data: {
      status: "REJECTED",
      rejectionNote: note?.slice(0, 500) || null,
      scheduledAt: null,
      approvedAt: null,
      approvedByUserId: null,
      approvedContentHash: null,
    },
  });
  await audit({ userId, entity: "post", entityId: post.id, action: "post.reject", toStatus: "REJECTED" });
}

export async function schedulePost(userId: string, postId: string, when: Date) {
  if (Number.isNaN(when.getTime())) throw new AppError("INVALID_DATE", "Pick a valid date and time.", "scheduledAt");
  if (when.getTime() < Date.now() - 60_000) {
    throw new AppError("INVALID_DATE", "Scheduled time must be in the future.", "scheduledAt");
  }

  const updated = await db.post.updateMany({
    where: { id: postId, userId, status: "APPROVED", approvedAt: { not: null } },
    data: { status: "SCHEDULED", scheduledAt: when, nextAttemptAt: when },
  });
  if (updated.count !== 1) {
    throw new AppError("INVALID_TRANSITION", "Only an approved post can be scheduled.");
  }
  await audit({ userId, entity: "post", entityId: postId, action: "post.schedule", toStatus: "SCHEDULED" });
}

export async function unschedulePost(userId: string, postId: string) {
  const updated = await db.post.updateMany({
    where: { id: postId, userId, status: "SCHEDULED" },
    data: { status: "APPROVED", scheduledAt: null, nextAttemptAt: null },
  });
  if (updated.count !== 1) throw new AppError("INVALID_TRANSITION", "That post is not scheduled.");
  await audit({ userId, entity: "post", entityId: postId, action: "post.unschedule", toStatus: "APPROVED" });
}

export async function deletePost(userId: string, postId: string) {
  const post = await db.post.findFirst({
    where: { id: postId, userId },
    select: { status: true, youtubePostId: true },
  });
  if (!post) throw new AppError("POST_NOT_FOUND", "Post not found.");
  if (post.status === "PUBLISHING") throw new AppError("POST_LOCKED", "This post is mid-publish.");
  if (post.youtubePostId) {
    throw new AppError("POST_LOCKED", "Published posts are kept for history and cannot be deleted.");
  }
  await db.post.delete({ where: { id: postId } });
  await audit({ userId, entity: "post", entityId: postId, action: "post.delete" });
}

/** User confirms they posted it on YouTube themselves. */
export async function confirmManualPublish(userId: string, postId: string) {
  const post = await db.post.findFirst({
    where: { id: postId, userId },
    select: { id: true, status: true, approvedAt: true, approvedContentHash: true, contentHash: true },
  });
  if (!post) throw new AppError("POST_NOT_FOUND", "Post not found.");
  if (!post.approvedAt || post.approvedContentHash !== post.contentHash) {
    throw new AppError("NOT_APPROVED", "This post must be approved before it can be marked published.");
  }
  if (post.status !== "APPROVED" && post.status !== "SCHEDULED" && post.status !== "FAILED") {
    throw new AppError("INVALID_TRANSITION", "This post cannot be marked as published.");
  }

  await db.$transaction([
    db.post.update({
      where: { id: post.id },
      data: {
        status: "PUBLISHED",
        publishingMethod: "MANUAL",
        publishedAt: new Date(),
        scheduledAt: null,
        errorMessage: null,
        failureKind: null,
        publishClaimId: null,
        publishClaimExpiresAt: null,
      },
    }),
    db.publishingAttempt.create({
      data: {
        postId: post.id,
        attemptNo: 1,
        method: "MANUAL",
        idempotencyKey: `manual:${post.id}:${Date.now()}`,
        status: "SUCCEEDED",
        finishedAt: new Date(),
      },
    }),
  ]);

  await audit({
    userId,
    entity: "post",
    entityId: post.id,
    action: "post.publish_manual_confirmed",
    toStatus: "PUBLISHED",
  });
}
