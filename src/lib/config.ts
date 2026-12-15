import "server-only";
import { z } from "zod";

const emptyToUndefined = (v: unknown) => (v === "" ? undefined : v);

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.preprocess(emptyToUndefined, z.url().default("http://localhost:3000")),

  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 chars"),
  AUTH_URL: z.preprocess(emptyToUndefined, z.url().optional()),
  TOKEN_ENCRYPTION_KEY: z.string().min(1, "TOKEN_ENCRYPTION_KEY is required"),

  EMAIL_FROM: z.preprocess(emptyToUndefined, z.string().default("Karis <noreply@example.com>")),
  RESEND_API_KEY: optionalString,

  GEMINI_API_KEY: optionalString,
  GEMINI_MODEL: z.preprocess(emptyToUndefined, z.string().default("gemini-3.5-flash-lite")),
  MAX_POST_CHARS: z.coerce.number().int().min(100).max(5000).default(1000),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).default(30_000),

  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  GOOGLE_REDIRECT_URI: optionalString,
  // Optional: channel search for the mention picker. Without it, a connected
  // channel's OAuth token is used; without either, handles are typed by hand.
  YOUTUBE_API_KEY: optionalString,

  INNGEST_EVENT_KEY: optionalString,
  INNGEST_SIGNING_KEY: optionalString,
  INNGEST_DEV: optionalString,

  ADMIN_EMAILS: z.preprocess(emptyToUndefined, z.string().default("")),
  LOG_LEVEL: z.preprocess(emptyToUndefined, z.string().default("info")),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const detail = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("\n  ");
  throw new Error(`Invalid environment configuration:\n  ${detail}`);
}

const raw = parsed.data;

const flag = (v: string | undefined, fallback = false) =>
  v === undefined ? fallback : v === "true" || v === "1";

export const env = {
  ...raw,
  isProd: raw.NODE_ENV === "production",
  isDev: raw.NODE_ENV === "development",
  youtubeCommunityPostsEnabled: flag(process.env["YOUTUBE_COMMUNITY_POSTS_ENABLED"]),
  adminEmails: raw.ADMIN_EMAILS.split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  appUrl: raw.APP_URL.replace(/\/$/, ""),
} as const;

export type Env = typeof env;

/** Absolute URL on the deployment's canonical origin. */
export function absoluteUrl(path: string) {
  return `${env.appUrl}${path.startsWith("/") ? path : `/${path}`}`;
}
