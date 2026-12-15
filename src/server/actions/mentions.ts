"use server";

import { requireUser } from "@/lib/auth/require-user";
import { AppError } from "@/lib/errors";
import { takeToken } from "@/lib/rate-limit";
import { lookupChannels } from "@/lib/youtube/channel-search";
import type { MentionSearchResult } from "@/lib/mentions";

const HOUR = 60 * 60 * 1000;

/**
 * Called by the mention picker. Handle lookups cost 1 quota unit; name
 * searches cost ~101, so they get a much smaller budget.
 */
export async function searchMentionChannels(
  rawQuery: string,
  mode: "handle" | "search" = "handle",
): Promise<MentionSearchResult> {
  const user = await requireUser();
  const query = rawQuery.trim().slice(0, 80);

  if (query.length < 2) return { ok: true, suggestions: [] };

  const budget =
    mode === "search"
      ? await takeToken(`yt-mention-search:${user.id}`, 8, HOUR)
      : await takeToken(`yt-mention-lookup:${user.id}`, 120, HOUR);

  if (!budget.ok) {
    const minutes = Math.max(1, Math.ceil(budget.retryAfterMs / 60_000));
    return {
      ok: false,
      reason: "rate_limited",
      message: `Too many lookups. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    };
  }

  try {
    const suggestions = await lookupChannels(user.id, query, mode);
    return { ok: true, suggestions };
  } catch (error) {
    if (error instanceof AppError) {
      if (error.code === "YT_NOT_CONFIGURED") {
        return {
          ok: false,
          reason: "unconfigured",
          message: "Connect a channel with Google or set YOUTUBE_API_KEY to search. You can still type a handle.",
        };
      }
      if (error.code === "YT_QUOTA") {
        return { ok: false, reason: "quota", message: "YouTube quota is exhausted for today. Type the handle instead." };
      }
    }
    console.error("[mention-search]", error);
    return { ok: false, reason: "failed", message: "Channel search failed. Type the handle instead." };
  }
}
