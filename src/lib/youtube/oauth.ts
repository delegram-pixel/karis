import "server-only";
import { env } from "@/lib/config";

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/youtube/v3";

export const COMMUNITY_POSTS_WRITE_SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl";
export const BASE_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/youtube.readonly"];

export type GoogleTokens = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope: string;
  token_type: string;
};

export type YoutubeChannel = {
  id: string;
  title: string;
  handle: string | null;
  thumbnail: string | null;
};

export function youtubeOAuthConfigured() {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

function redirectUri() {
  return env.GOOGLE_REDIRECT_URI ?? `${env.appUrl}/api/youtube/callback`;
}

export function buildConsentUrl(state: string) {
  if (!env.GOOGLE_CLIENT_ID) throw new Error("GOOGLE_CLIENT_ID is not configured");
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: BASE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `${AUTH_ENDPOINT}?${params.toString()}`;
}

async function tokenRequest(body: Record<string, string>): Promise<GoogleTokens> {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new Error("YouTube OAuth is not configured");
  }
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      ...body,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    const err = new Error(`Google token endpoint ${res.status}: ${detail.slice(0, 300)}`);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  return (await res.json()) as GoogleTokens;
}

export function exchangeCode(code: string) {
  return tokenRequest({
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri(),
  });
}

export function refreshTokens(refreshToken: string) {
  return tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" });
}

export async function fetchMyChannel(accessToken: string): Promise<YoutubeChannel> {
  const url = `${API}/channels?part=snippet,contentDetails&mine=true`;
  const res = await fetch(url, {
    headers: { authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(15_000),
  });

  if (res.status === 401) throw new Error("YOUTUBE_UNAUTHORIZED");
  if (res.status === 403) throw new Error("YOUTUBE_FORBIDDEN");
  if (!res.ok) throw new Error(`YouTube API ${res.status}`);

  const json = (await res.json()) as {
    items?: {
      id: string;
      snippet: { title: string; customUrl?: string; thumbnails?: { default?: { url?: string } } };
    }[];
  };

  const item = json.items?.[0];
  if (!item) throw new Error("YOUTUBE_NO_CHANNEL");

  return {
    id: item.id,
    title: item.snippet.title,
    handle: item.snippet.customUrl ?? null,
    thumbnail: item.snippet.thumbnails?.default?.url ?? null,
  };
}

/** Revokes a granted token pair at Google. Best-effort on disconnect. */
export async function revokeToken(token: string) {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => {});
}
