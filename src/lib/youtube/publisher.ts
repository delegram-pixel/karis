import "server-only";

export type PublishOutcome =
  | { ok: true; youtubePostId: string }
  | { ok: false; kind: "RETRYABLE" | "PERMANENT" | "UNAVAILABLE"; code: string; message: string };

/**
 * Attempts a real community-post publish through the YouTube Data API.
 *
 * Community post creation is NOT part of the public Data API v3 surface; only
 * projects with explicit partner access have it. We therefore treat 400/403/404
 * as "this project cannot publish via API" rather than inventing success, and
 * the caller falls back to the manual flow.
 */
export async function publishViaApi(
  accessToken: string,
  youtubeChannelId: string,
  text: string,
): Promise<PublishOutcome> {
  let res: Response;
  try {
    res = await fetch("https://www.googleapis.com/youtube/v3/communityPosts?part=snippet", {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ snippet: { channelId: youtubeChannelId, textOriginal: text } }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { ok: false, kind: "RETRYABLE", code: "NETWORK", message: "Could not reach the YouTube API." };
  }

  if (res.ok) {
    const json = (await res.json().catch(() => ({}))) as { id?: string };
    if (!json.id) {
      return {
        ok: false,
        kind: "RETRYABLE",
        code: "NO_ID",
        message: "YouTube accepted the request but returned no post id.",
      };
    }
    return { ok: true, youtubePostId: json.id };
  }

  const detail = await res.text().catch(() => "");
  const message = detail.slice(0, 300);

  if (res.status === 401) {
    return { ok: false, kind: "PERMANENT", code: "TOKEN_INVALID", message: "YouTube rejected the access token." };
  }
  if (res.status === 429) {
    return { ok: false, kind: "RETRYABLE", code: "QUOTA", message: "YouTube quota exhausted for today." };
  }
  if (res.status >= 500) {
    return { ok: false, kind: "RETRYABLE", code: `HTTP_${res.status}`, message };
  }
  return {
    ok: false,
    kind: "UNAVAILABLE",
    code: `HTTP_${res.status}`,
    message: "This project does not have community-post write access.",
  };
}
