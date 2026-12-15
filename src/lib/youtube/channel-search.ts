import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/config";
import { AppError } from "@/lib/errors";
import { normalizeHandle, type ChannelSuggestion } from "@/lib/mentions";
import { getValidAccessToken } from "@/services/channels";

const API = "https://www.googleapis.com/youtube/v3";

type Credentials = { key: string } | { token: string };

type ChannelItem = {
  id: string;
  snippet?: {
    title?: string;
    customUrl?: string;
    thumbnails?: { default?: { url?: string } };
  };
};

type SearchItem = { id?: { channelId?: string } };

type ChannelsResponse = { items?: ChannelItem[] };
type SearchResponse = { items?: SearchItem[] };

/**
 * Uses a project API key when present, otherwise the OAuth token of the user's
 * first connected channel (the read-only scope covers channels.list/search).
 * Hand-added channels have no token, so the picker degrades to typed handles.
 */
async function credentialsFor(userId: string): Promise<Credentials | null> {
  if (env.YOUTUBE_API_KEY) return { key: env.YOUTUBE_API_KEY };

  const channel = await db.channel.findFirst({
    where: { userId, status: "CONNECTED" },
    orderBy: { connectedAt: "asc" },
    select: { id: true },
  });
  if (!channel) return null;

  try {
    return { token: await getValidAccessToken(userId, channel.id) };
  } catch {
    return null;
  }
}

async function ytGet<T>(path: string, params: Record<string, string>, credentials: Credentials): Promise<T> {
  const url = new URL(`${API}/${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  if ("key" in credentials) url.searchParams.set("key", credentials.key);

  const res = await fetch(url, {
    headers: "token" in credentials ? { authorization: `Bearer ${credentials.token}` } : undefined,
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    const code =
      res.status === 403 && /quota/i.test(detail)
        ? "YT_QUOTA"
        : res.status === 401
          ? "YT_UNAUTHORIZED"
          : "YT_FAILED";
    const error = new AppError(code, `YouTube lookup failed (${res.status}).`);
    (error as AppError & { status?: number }).status = res.status;
    throw error;
  }

  return (await res.json()) as T;
}

function toSuggestion(item: ChannelItem): ChannelSuggestion {
  return {
    channelId: item.id,
    title: item.snippet?.title ?? "Unknown channel",
    handle: item.snippet?.customUrl ?? null,
    avatarUrl: item.snippet?.thumbnails?.default?.url ?? null,
  };
}

/**
 * Resolves a channel by handle (1 quota unit) or searches channels by name
 * (~101 units: search.list + channels.list for the handles). The caller
 * rate-limits search mode accordingly.
 */
export async function lookupChannels(
  userId: string,
  rawQuery: string,
  mode: "handle" | "search",
): Promise<ChannelSuggestion[]> {
  const credentials = await credentialsFor(userId);
  if (!credentials) {
    throw new AppError("YT_NOT_CONFIGURED", "Channel search needs a connected channel or a YouTube API key.");
  }

  if (mode === "handle") {
    const handle = normalizeHandle(rawQuery);
    if (!handle) return [];

    const data = await ytGet<ChannelsResponse>(
      "channels",
      { part: "snippet", forHandle: `@${handle}`, maxResults: "5" },
      credentials,
    );
    return (data.items ?? []).map(toSuggestion);
  }

  const search = await ytGet<SearchResponse>(
    "search",
    { part: "snippet", type: "channel", maxResults: "5", q: rawQuery.trim() },
    credentials,
  );

  const ids = Array.from(
    new Set(
      (search.items ?? [])
        .map((item) => item.id?.channelId)
        .filter((id): id is string => Boolean(id)),
    ),
  );
  if (ids.length === 0) return [];

  const channels = await ytGet<ChannelsResponse>(
    "channels",
    { part: "snippet", id: ids.join(","), maxResults: "50" },
    credentials,
  );
  return (channels.items ?? []).map(toSuggestion);
}
