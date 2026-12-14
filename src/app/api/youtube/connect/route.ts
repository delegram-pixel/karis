import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/require-user";
import { env } from "@/lib/config";
import { randomToken, seal } from "@/lib/crypto";
import { buildConsentUrl, youtubeOAuthConfigured } from "@/lib/youtube/oauth";

export const runtime = "nodejs";

export async function GET() {
  await requireUser();

  if (!youtubeOAuthConfigured()) {
    return NextResponse.redirect(new URL("/channels?error=oauth_not_configured", env.appUrl));
  }

  const state = randomToken(24);
  const jar = await cookies();
  jar.set("yt_oauth_state", seal(state), {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProd,
    path: "/api/youtube",
    maxAge: 600,
  });

  return NextResponse.redirect(buildConsentUrl(state));
}
