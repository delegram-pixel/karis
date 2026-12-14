import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/require-user";
import { env } from "@/lib/config";
import { constantTimeEqual, open } from "@/lib/crypto";
import { exchangeCode } from "@/lib/youtube/oauth";
import { connectChannel } from "@/services/channels";
import { AppError } from "@/lib/errors";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await requireUser();
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const denied = url.searchParams.get("error");

  const jar = await cookies();
  const sealedState = jar.get("yt_oauth_state")?.value;
  jar.delete("yt_oauth_state");

  if (denied) {
    return NextResponse.redirect(new URL("/channels?error=access_denied", env.appUrl));
  }
  if (!code || !state || !sealedState) {
    return NextResponse.redirect(new URL("/channels?error=bad_request", env.appUrl));
  }

  let expected: string;
  try {
    expected = open(sealedState);
  } catch {
    return NextResponse.redirect(new URL("/channels?error=bad_state", env.appUrl));
  }
  // CSRF: the state must match the sealed cookie set when we started the flow.
  if (!constantTimeEqual(expected, state)) {
    return NextResponse.redirect(new URL("/channels?error=bad_state", env.appUrl));
  }

  try {
    const tokens = await exchangeCode(code);
    const channel = await connectChannel(user.id, tokens);
    return NextResponse.redirect(
      new URL(`/channels?connected=${encodeURIComponent(channel.channelHandle ?? channel.channelName)}`, env.appUrl),
    );
  } catch (error) {
    const code = error instanceof AppError ? error.code.toLowerCase() : "connect_failed";
    return NextResponse.redirect(new URL(`/channels?error=${code}`, env.appUrl));
  }
}
