/**
 * End-to-end HTTP smoke test. Runs only when SMOKE_BASE_URL is set, e.g.
 *   SMOKE_BASE_URL=http://localhost:3100 yarn test
 * It creates a disposable user, signs in through Auth.js, and deletes the user.
 */
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { hashContent } from "@/lib/crypto";
import { createManualChannel } from "@/services/channels";
import { youtubeOAuthConfigured } from "@/lib/youtube/oauth";

const base = process.env["SMOKE_BASE_URL"];
const suite = base ? describe : describe.skip;
const suffix = randomUUID().slice(0, 8);
const email = `smoke-${suffix}@test.local`;
const password = "smoke-test-password-1";

let userId = "";
const cookies = new Map<string, string>();

function absorb(response: Response) {
  for (const raw of response.headers.getSetCookie?.() ?? []) {
    const [pair] = raw.split(";");
    const eq = pair?.indexOf("=") ?? -1;
    if (!pair || eq <= 0) continue;
    cookies.set(pair.slice(0, eq), pair.slice(eq + 1));
  }
}

function cookieHeader() {
  return [...cookies].map(([k, v]) => `${k}=${v}`).join("; ");
}

async function get(path: string, withCookies = true) {
  return fetch(`${base}${path}`, {
    redirect: "manual",
    headers: withCookies ? { cookie: cookieHeader() } : {},
  });
}

suite("http smoke", () => {
  beforeAll(async () => {
    const user = await db.user.create({
      data: {
        email,
        username: `smoke_${suffix}`.slice(0, 24),
        passwordHash: await hashPassword(password),
        emailVerified: new Date(),
        emailOnPostReady: false,
        emailOnPublish: false,
        emailOnFailure: false,
      },
      select: { id: true },
    });
    userId = user.id;

    const channel = await createManualChannel(userId, {
      channelName: "Smoke Channel",
      handle: `smoke${suffix}`,
    });
    const content = `Smoke test post ${suffix} — approved text that must be visible in review.`;
    await db.post.create({
      data: {
        userId,
        channelId: channel.id,
        channelLabel: channel.channelHandle ?? "smoke",
        content,
        contentHash: hashContent(content),
        status: "APPROVED",
        approvedAt: new Date(),
        approvedByUserId: userId,
        approvedContentHash: hashContent(content),
      },
    });
  });

  afterAll(async () => {
    if (userId) await db.user.deleteMany({ where: { id: userId } });
    await db.$disconnect();
  });

  it("redirects anonymous visitors to sign-in", async () => {
    const response = await get("/overview", false);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/login");
  });

  it("signs in with credentials", async () => {
    const csrfResponse = await fetch(`${base}/api/auth/csrf`);
    absorb(csrfResponse);
    const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };

    const response = await fetch(`${base}/api/auth/callback/credentials`, {
      method: "POST",
      redirect: "manual",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        cookie: cookieHeader(),
      },
      body: new URLSearchParams({
        csrfToken,
        email,
        password,
        callbackUrl: `${base}/overview`,
      }),
    });
    absorb(response);

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).not.toContain("error=");
    expect([...cookies.keys()].some((k) => k.includes("session-token"))).toBe(true);
  });

  it("renders the authenticated workspace", async () => {
    const overview = await get("/overview");
    expect(overview.status).toBe(200);
    const html = await overview.text();
    expect(html).toContain("Overview");
    expect(html).toContain("Smoke Channel");
  });

  it("shows the manual channel as manual-only", async () => {
    const response = await get("/channels");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("Smoke Channel");
    expect(html).toContain("manual");
    expect(html).toContain("Add a channel manually");
  });

  it("lists the approved post in the review queue", async () => {
    const response = await get("/review?status=approved");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain("Smoke test post");
    expect(html).toContain("Approved");
  });

  it("renders every workspace page", async () => {
    for (const path of ["/strategies", "/generator", "/schedule", "/settings"]) {
      const response = await get(path);
      expect(response.status, path).toBe(200);
    }
  });

  it("hides admin pages from non-admins", async () => {
    const response = await get("/admin/users");
    expect(response.status).toBe(404);
  });

  it("only starts Google OAuth when credentials exist", async () => {
    const response = await get("/api/youtube/connect");
    expect(response.status).toBe(307);
    const location = response.headers.get("location") ?? "";

    if (youtubeOAuthConfigured()) {
      expect(location).toContain("accounts.google.com");
      expect(location).toContain("youtube.readonly");
      expect(location).toContain("state=");
    } else {
      expect(location).toContain("oauth_not_configured");
    }
  });
});
