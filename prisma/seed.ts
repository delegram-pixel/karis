/**
 * Development seed: one admin account + one pending invitation.
 * Run with `yarn db:seed`. Never run against production.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hash } from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";

const url = process.env["DATABASE_URL"];
if (!url) throw new Error("DATABASE_URL is required");

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
const appUrl = (process.env["APP_URL"] ?? "http://localhost:3000").replace(/\/$/, "");

async function main() {
  const adminEmail = (process.env["ADMIN_EMAILS"] ?? "admin@karis.local").split(",")[0]!.trim().toLowerCase();
  const password = process.env["SEED_PASSWORD"] ?? "karis-dev-password-1";

  const admin = await db.user.upsert({
    where: { email: adminEmail },
    update: { role: "ADMIN", emailVerified: new Date() },
    create: {
      email: adminEmail,
      username: "admin",
      passwordHash: await hash(password, 12),
      role: "ADMIN",
      emailVerified: new Date(),
      timezone: "UTC",
    },
  });
  console.log(`admin: ${admin.email} / ${password}`);

  const inviteEmail = process.env["SEED_INVITE_EMAIL"] ?? "creator@karis.local";
  const existing = await db.invitation.findFirst({
    where: { email: inviteEmail, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
  });
  if (existing) {
    console.log(`invitation for ${inviteEmail} is already pending — revoke it first to get a new link.`);
    return;
  }

  const token = randomBytes(32).toString("base64url");
  await db.invitation.create({
    data: {
      email: inviteEmail,
      tokenHash: sha256(token),
      invitedById: admin.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 3600_000),
      note: "seed",
    },
  });

  console.log(`invite:  ${appUrl}/register?token=${token}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
