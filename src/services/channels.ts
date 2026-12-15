import "server-only";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { open, seal } from "@/lib/crypto";
import { env } from "@/lib/config";
import {
  fetchMyChannel,
  refreshTokens,
  revokeToken,
  COMMUNITY_POSTS_WRITE_SCOPE,
  type GoogleTokens,
} from "@/lib/youtube/oauth";
import { audit } from "@/services/audit";
import { notify } from "@/services/notifications";

export type SafeChannel = {
  id: string;
  youtubeChannelId: string;
  channelName: string;
  channelHandle: string | null;
  avatarUrl: string | null;
  status: "CONNECTED" | "MANUAL" | "NEEDS_RECONNECT" | "DISCONNECTED";
  connectedAt: Date;
  tokenExpiresAt: Date | null;
  lastSyncedAt: Date | null;
};

/** Channels that strategies and posts can actually use. */
export function isUsableChannel(status: string) {
  return status === "CONNECTED" || status === "MANUAL";
}

/** Explicit allowlist — sealed tokens never leave this module. */
const SAFE_SELECT = {
  id: true,
  youtubeChannelId: true,
  channelName: true,
  channelHandle: true,
  avatarUrl: true,
  status: true,
  connectedAt: true,
  tokenExpiresAt: true,
  lastSyncedAt: true,
} as const;

export function listChannels(userId: string): Promise<SafeChannel[]> {
  return db.channel.findMany({
    where: { userId },
    select: SAFE_SELECT,
    orderBy: { connectedAt: "asc" },
  });
}

export async function getChannel(userId: string, channelId: string) {
  const channel = await db.channel.findFirst({ where: { id: channelId, userId }, select: SAFE_SELECT });
  if (!channel) throw new AppError("CHANNEL_NOT_FOUND", "Channel not found.");
  return channel;
}

/**
 * Adds a channel with no OAuth grant. Community-post write access is not
 * available to ordinary projects anyway, so the manual path is the honest
 * default — but this row can never publish through the API.
 */
export async function createManualChannel(
  userId: string,
  input: { channelName: string; handle: string },
) {
  const handle = input.handle;
  const youtubeChannelId = `manual:${handle}`;

  const existing = await db.channel.findUnique({
    where: { youtubeChannelId },
    select: { id: true, userId: true, status: true },
  });
  if (existing) {
    throw existing.userId === userId
      ? new AppError("CHANNEL_EXISTS", "That channel is already in your workspace.", "handle")
      : new AppError("CHANNEL_TAKEN", "That channel is already connected to another account.", "handle");
  }

  const channel = await db.channel.create({
    data: {
      userId,
      youtubeChannelId,
      channelName: input.channelName,
      channelHandle: `@${handle}`,
      status: "MANUAL",
      lastSyncedAt: new Date(),
    },
    select: SAFE_SELECT,
  });

  await audit({
    userId,
    entity: "channel",
    entityId: channel.id,
    action: "channel.add_manual",
    metadata: { handle },
  });

  return channel;
}

export async function connectChannel(userId: string, tokens: GoogleTokens) {
  const youtubeReadScope = "https://www.googleapis.com/auth/youtube.readonly";
  if (!tokens.scope.split(/\s+/).includes(youtubeReadScope)) {
    throw new AppError(
      "YOUTUBE_SCOPE_MISSING",
      "Google did not grant YouTube read access. Add the YouTube read-only scope to the OAuth consent screen, then reconnect.",
    );
  }

  const yt = await fetchMyChannel(tokens.access_token);

  const existing = await db.channel.findUnique({
    where: { youtubeChannelId: yt.id },
    select: { id: true, userId: true },
  });
  if (existing && existing.userId !== userId) {
    throw new AppError("CHANNEL_TAKEN", "That YouTube channel is already connected to another account.");
  }

  // A hand-added channel for the same handle is upgraded rather than duplicated.
  const manual =
    !existing && yt.handle
      ? await db.channel.findFirst({
          where: {
            userId,
            status: "MANUAL",
            channelHandle: { equals: yt.handle, mode: "insensitive" },
          },
          select: { id: true },
        })
      : null;

  const accessTokenSealed = seal(tokens.access_token);
  const refreshTokenSealed = tokens.refresh_token ? seal(tokens.refresh_token) : undefined;
  const tokenExpiresAt = new Date(Date.now() + tokens.expires_in * 1000);
  const targetId = existing?.id ?? manual?.id;

  const channel = targetId
    ? await db.channel.update({
        where: { id: targetId },
        data: {
          youtubeChannelId: yt.id,
          channelName: yt.title,
          channelHandle: yt.handle,
          avatarUrl: yt.thumbnail,
          accessTokenSealed,
          ...(refreshTokenSealed ? { refreshTokenSealed } : {}),
          scope: tokens.scope,
          tokenExpiresAt,
          status: "CONNECTED",
          lastSyncedAt: new Date(),
        },
        select: SAFE_SELECT,
      })
    : await db.channel.create({
        data: {
          userId,
          youtubeChannelId: yt.id,
          channelName: yt.title,
          channelHandle: yt.handle,
          avatarUrl: yt.thumbnail,
          accessTokenSealed,
          refreshTokenSealed: refreshTokenSealed ?? null,
          scope: tokens.scope,
          tokenExpiresAt,
          lastSyncedAt: new Date(),
        },
        select: SAFE_SELECT,
      });

  await audit({
    userId,
    entity: "channel",
    entityId: channel.id,
    action: existing ? "channel.reconnect" : manual ? "channel.upgrade_manual" : "channel.connect",
    metadata: { youtubeChannelId: yt.id },
  });

  return channel;
}

export async function disconnectChannel(userId: string, channelId: string) {
  const channel = await db.channel.findFirst({
    where: { id: channelId, userId },
    select: { id: true, refreshTokenSealed: true, accessTokenSealed: true },
  });
  if (!channel) throw new AppError("CHANNEL_NOT_FOUND", "Channel not found.");

  if (channel.refreshTokenSealed) {
    await revokeToken(open(channel.refreshTokenSealed)).catch(() => {});
  }

  await db.$transaction([
    db.channel.update({
      where: { id: channel.id },
      data: {
        status: "DISCONNECTED",
        accessTokenSealed: null,
        refreshTokenSealed: null,
        scope: null,
        tokenExpiresAt: null,
      },
    }),
    // Nothing may publish through a channel that no longer exists.
    db.post.updateMany({
      where: { channelId: channel.id, status: { in: ["APPROVED", "SCHEDULED"] } },
      data: {
        status: "DRAFT",
        scheduledAt: null,
        approvedAt: null,
        approvedByUserId: null,
        approvedContentHash: null,
        errorMessage: "Channel disconnected — reconnect it and re-approve this post.",
      },
    }),
  ]);

  await audit({ userId, entity: "channel", entityId: channel.id, action: "channel.disconnect" });
}

/**
 * Returns a usable access token, refreshing when close to expiry.
 * Refresh is single-flight: the optimistic conditional update means only one
 * concurrent worker can win; the loser re-reads the fresh token.
 */
export async function getValidAccessToken(userId: string, channelId: string) {
  const channel = await db.channel.findFirst({
    where: { id: channelId, userId },
    select: { id: true, accessTokenSealed: true, refreshTokenSealed: true, tokenExpiresAt: true, status: true },
  });
  if (!channel) throw new AppError("CHANNEL_NOT_FOUND", "Channel not found.");
  if (channel.status === "DISCONNECTED") throw new AppError("CHANNEL_DISCONNECTED", "Channel is disconnected.");
  if (channel.status === "MANUAL") {
    throw new AppError("MANUAL_ONLY", "This channel was added without Google access — publish it manually.");
  }
  if (channel.status === "NEEDS_RECONNECT") {
    throw new AppError("NEEDS_RECONNECT", "YouTube access expired — reconnect the channel.");
  }
  if (!channel.accessTokenSealed || !channel.tokenExpiresAt) {
    throw new AppError("MANUAL_ONLY", "This channel has no YouTube grant — publish it manually.");
  }

  if (channel.tokenExpiresAt.getTime() - Date.now() > 5 * 60_000) {
    return open(channel.accessTokenSealed);
  }

  if (!channel.refreshTokenSealed) {
    await markNeedsReconnect(userId, channel.id);
    throw new AppError("NEEDS_RECONNECT", "YouTube access expired — reconnect the channel.");
  }

  let refreshed: GoogleTokens;
  try {
    refreshed = await refreshTokens(open(channel.refreshTokenSealed));
  } catch (error) {
    const status = (error as { status?: number }).status;
    // 400/401 from Google means the grant is gone; anything else is transient.
    if (status === 400 || status === 401 || /invalid_grant/i.test(String(error))) {
      await markNeedsReconnect(userId, channel.id);
      throw new AppError("NEEDS_RECONNECT", "YouTube access expired — reconnect the channel.");
    }
    throw error;
  }

  const updated = await db.channel.updateMany({
    where: { id: channel.id, tokenExpiresAt: channel.tokenExpiresAt },
    data: {
      accessTokenSealed: seal(refreshed.access_token),
      ...(refreshed.refresh_token ? { refreshTokenSealed: seal(refreshed.refresh_token) } : {}),
      tokenExpiresAt: new Date(Date.now() + refreshed.expires_in * 1000),
      status: "CONNECTED",
    },
  });

  if (updated.count !== 1) {
    const fresh = await db.channel.findUnique({ where: { id: channel.id }, select: { accessTokenSealed: true } });
    if (fresh?.accessTokenSealed) return open(fresh.accessTokenSealed);
  }

  return refreshed.access_token;
}

async function markNeedsReconnect(userId: string, channelId: string) {
  await db.channel.update({ where: { id: channelId }, data: { status: "NEEDS_RECONNECT" } });
  await notify({
    userId,
    kind: "NEEDS_RECONNECT",
    title: "Reconnect your YouTube channel",
    body: "YouTube revoked our access. Reconnect the channel to resume scheduled publishing.",
    href: "/channels",
    email: true,
  });
}

/** Whether the connected grant allows community post creation. */
export function hasCommunityPostsWriteScope(scope?: string | null) {
  return scope?.split(/\s+/).includes(COMMUNITY_POSTS_WRITE_SCOPE) ?? false;
}

export function channelCanPublish(channel: { status: string; scope?: string | null }) {
  return (
    channel.status === "CONNECTED" &&
    env.youtubeCommunityPostsEnabled &&
    hasCommunityPostsWriteScope(channel.scope)
  );
}
