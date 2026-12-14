import "server-only";
import { db } from "@/lib/db";
import { listChannels } from "@/services/channels";

export async function getOverview(userId: string) {
  const [channels, generated, pending, approved, scheduled, published, pendingPosts, upcoming, recentPublished, notifications] =
    await Promise.all([
      listChannels(userId),
      db.post.count({ where: { userId } }),
      db.post.count({ where: { userId, status: "PENDING_REVIEW" } }),
      db.post.count({ where: { userId, status: "APPROVED" } }),
      db.post.count({ where: { userId, status: "SCHEDULED" } }),
      db.post.count({ where: { userId, status: "PUBLISHED" } }),
      db.post.findMany({
        where: { userId, status: "PENDING_REVIEW" },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, content: true, createdAt: true, channelLabel: true },
      }),
      db.post.findMany({
        where: { userId, status: "SCHEDULED", scheduledAt: { not: null } },
        orderBy: { scheduledAt: "asc" },
        take: 5,
        select: { id: true, content: true, scheduledAt: true, channelLabel: true },
      }),
      db.post.findMany({
        where: { userId, status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
        take: 5,
        select: { id: true, content: true, publishedAt: true, publishingMethod: true, channelLabel: true },
      }),
      db.notification.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 6,
      }),
    ]);

  return {
    channels,
    counts: { generated, pending, approved, scheduled, published },
    pendingPosts,
    upcoming,
    recentPublished,
    notifications,
  };
}

export function getReviewCounts(userId: string) {
  return db.post.groupBy({
    by: ["status"],
    where: { userId },
    _count: { _all: true },
  });
}
