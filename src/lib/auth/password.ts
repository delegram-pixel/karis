import "server-only";
import { compare, hash } from "bcryptjs";
import { randomToken } from "@/lib/crypto";

const COST = 12;

export function hashPassword(plain: string) {
  return hash(plain, COST);
}

export function verifyPassword(plain: string, digest: string) {
  return compare(plain, digest);
}

/**
 * Comparing against a real bcrypt digest when the account does not exist keeps
 * the response time constant, so login cannot be used as an email oracle.
 */
let dummyDigest: Promise<string> | null = null;
export async function burnPasswordTime(plain: string) {
  dummyDigest ??= hash(randomToken(16), COST);
  await compare(plain, await dummyDigest);
}
