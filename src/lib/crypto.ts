import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/config";

/** URL-safe random token (default 32 bytes → 43 chars). */
export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

/** Deterministic hash for storing lookup tokens. Never store the raw token. */
export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function hashContent(content: string) {
  return createHash("sha256").update(content.normalize("NFKC")).digest("hex");
}

export function constantTimeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

function key(): Buffer {
  // Accept base64 (preferred) or raw 32+ chars, always derive 32 bytes.
  const raw = env.TOKEN_ENCRYPTION_KEY;
  const decoded = Buffer.from(raw, "base64");
  if (decoded.length === 32) return decoded;
  return createHash("sha256").update(raw).digest();
}

/**
 * AES-256-GCM. Output: v1.<iv>.<tag>.<ciphertext> (base64url parts).
 * Used for YouTube access/refresh tokens at rest.
 */
export function seal(plaintext: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), ct.toString("base64url")].join(".");
}

export function open(sealed: string) {
  const [version, iv, tag, ct] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !ct) throw new Error("Malformed sealed value");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ct, "base64url")), decipher.final()]).toString("utf8");
}
