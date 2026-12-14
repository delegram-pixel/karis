import "server-only";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { env, absoluteUrl } from "@/lib/config";
import { hashToken, randomToken } from "@/lib/crypto";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { sendMail } from "@/lib/email/send";
import { audit } from "@/services/audit";
import { invitationState } from "@/services/invitations";
import { takeToken } from "@/lib/rate-limit";

const VERIFY_TTL_MS = 1000 * 60 * 60 * 24;
const RESET_TTL_MS = 1000 * 60 * 60;

function isUniqueViolation(error: unknown) {
  const code = (error as { code?: string }).code;
  return code === "P2002" || (error instanceof Error && /unique constraint/i.test(error.message));
}

// ---------------------------------------------------------------- registration

export async function registerUser(input: { token: string; username: string; password: string }) {
  const invitation = await db.invitation.findUnique({
    where: { tokenHash: hashToken(input.token) },
    select: { id: true, email: true, expiresAt: true, acceptedAt: true, revokedAt: true },
  });

  const state = invitationState(invitation);
  if (state === "UNKNOWN") throw new AppError("INVITE_INVALID", "This invitation link is not valid.");
  if (state === "REVOKED") throw new AppError("INVITE_REVOKED", "This invitation was revoked.");
  if (state === "REDEEMED") throw new AppError("INVITE_REDEEMED", "This invitation has already been used.");
  if (state === "EXPIRED") throw new AppError("INVITE_EXPIRED", "This invitation has expired. Ask for a new one.");
  if (!invitation) throw new AppError("INVITE_INVALID", "This invitation link is not valid.");

  const email = invitation.email;
  const passwordHash = await hashPassword(input.password);
  const verifyToken = randomToken(32);
  const role = env.adminEmails.includes(email) ? "ADMIN" : "USER";

  try {
    const user = await db.$transaction(async (tx) => {
      // Claim the invitation atomically — the only place a race can occur.
      const claimed = await tx.invitation.updateMany({
        where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { acceptedAt: new Date() },
      });
      if (claimed.count !== 1) throw new AppError("INVITE_REDEEMED", "This invitation has already been used.");

      const conflict = await tx.user.findFirst({
        where: { OR: [{ email }, { username: input.username }] },
        select: { email: true },
      });
      if (conflict) {
        throw conflict.email === email
          ? new AppError("EMAIL_TAKEN", "An account with this email already exists.", "email")
          : new AppError("USERNAME_TAKEN", "That username is taken.", "username");
      }

      const created = await tx.user.create({
        data: {
          email,
          username: input.username,
          passwordHash,
          role,
        },
      });
      await tx.emailVerificationToken.create({
        data: {
          userId: created.id,
          tokenHash: hashToken(verifyToken),
          expiresAt: new Date(Date.now() + VERIFY_TTL_MS),
        },
      });

      await tx.invitation.update({ where: { id: invitation.id }, data: { acceptedByUserId: created.id } });
      return created;
    });

    await sendVerificationEmail(user.email, user.username, verifyToken);
    await audit({ userId: user.id, entity: "user", entityId: user.id, action: "user.register" });

    return { userId: user.id, email: user.email };
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError("USERNAME_TAKEN", "That username or email is already taken.", "username");
    }
    throw error;
  }
}

async function sendVerificationEmail(email: string, username: string, token: string) {
  const link = absoluteUrl(`/verify-email?token=${token}`);
  await sendMail({
    to: email,
    subject: "Confirm your Karis email",
    text: [
      `Welcome, ${username}.`,
      "",
      "Confirm your email address to activate your account (link valid for 24 hours):",
      link,
    ].join("\n"),
  });
}

// ---------------------------------------------------------------- verification

export async function verifyEmail(token: string) {
  const row = await db.emailVerificationToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!row) throw new AppError("TOKEN_INVALID", "This verification link is not valid.");
  if (row.usedAt) throw new AppError("TOKEN_USED", "This email is already verified. You can sign in.");
  if (row.expiresAt.getTime() <= Date.now()) {
    throw new AppError("TOKEN_EXPIRED", "This link has expired. Request a new verification email.");
  }

  await db.$transaction(async (tx) => {
    const claimed = await tx.emailVerificationToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw new AppError("TOKEN_USED", "This email is already verified. You can sign in.");
    await tx.user.update({ where: { id: row.userId }, data: { emailVerified: new Date() } });
    await tx.emailVerificationToken.updateMany({
      where: { userId: row.userId, usedAt: null },
      data: { usedAt: new Date() },
    });
  });

  await audit({ userId: row.userId, entity: "user", entityId: row.userId, action: "user.email_verified" });
}

export async function resendVerification(userId: string) {
  const limit = await takeToken(`verify:${userId}`, 3, 1000 * 60 * 60);
  if (!limit.ok) throw new AppError("RATE_LIMITED", "Too many requests. Try again in an hour.");

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, username: true, emailVerified: true },
  });
  if (!user) throw new AppError("USER_NOT_FOUND", "Account not found.");
  if (user.emailVerified) throw new AppError("ALREADY_VERIFIED", "Your email is already verified.");

  const token = randomToken(32);
  await db.$transaction([
    db.emailVerificationToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } }),
    db.emailVerificationToken.create({
      data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + VERIFY_TTL_MS) },
    }),
  ]);
  await sendVerificationEmail(user.email, user.username, token);
}

// ---------------------------------------------------------------- passwords

export async function requestPasswordReset(email: string) {
  const limit = await takeToken(`reset:${email}`, 3, 1000 * 60 * 60);
  if (!limit.ok) return; // same silent response — no enumeration, no retry hint

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, email: true, username: true, status: true },
  });
  if (!user || user.status !== "ACTIVE") return;

  const token = randomToken(32);
  await db.$transaction([
    db.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
    db.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
    }),
  ]);

  await sendMail({
    to: user.email,
    subject: "Reset your Karis password",
    text: [
      `Hi ${user.username},`,
      "",
      "Set a new password (link valid for 1 hour):",
      absoluteUrl(`/reset-password?token=${token}`),
      "",
      "If you didn't ask for this, ignore the email — your password is unchanged.",
    ].join("\n"),
  });
}

export async function resetPassword(token: string, newPassword: string) {
  const row = await db.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!row) throw new AppError("TOKEN_INVALID", "This reset link is not valid.");
  if (row.usedAt) throw new AppError("TOKEN_USED", "This reset link has already been used.");
  if (row.expiresAt.getTime() <= Date.now()) throw new AppError("TOKEN_EXPIRED", "This link has expired.");

  const passwordHash = await hashPassword(newPassword);

  await db.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw new AppError("TOKEN_USED", "This reset link has already been used.");

    await tx.user.update({
      where: { id: row.userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    await tx.passwordResetToken.updateMany({
      where: { userId: row.userId, usedAt: null },
      data: { usedAt: new Date() },
    });
  });

  await audit({ userId: row.userId, entity: "user", entityId: row.userId, action: "user.password_reset" });
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user) throw new AppError("USER_NOT_FOUND", "Account not found.");

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw new AppError("PASSWORD_INVALID", "Current password is incorrect.", "currentPassword");

  const passwordHash = await hashPassword(newPassword);
  await db.user.update({
    where: { id: userId },
    data: { passwordHash, sessionVersion: { increment: 1 } },
  });
  await audit({ userId, entity: "user", entityId: userId, action: "user.password_change" });
}

// ---------------------------------------------------------------- profile

export async function updateProfile(
  userId: string,
  input: {
    username: string;
    timezone: string;
    emailOnPostReady: boolean;
    emailOnPublish: boolean;
    emailOnFailure: boolean;
  },
) {
  try {
    await db.user.update({ where: { id: userId }, data: input });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("USERNAME_TAKEN", "That username is taken.", "username");
    throw error;
  }
  await audit({ userId, entity: "user", entityId: userId, action: "user.profile_update" });
}

export async function deleteAccount(userId: string, password: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true, email: true } });
  if (!user) throw new AppError("USER_NOT_FOUND", "Account not found.");
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) throw new AppError("PASSWORD_INVALID", "Password is incorrect.", "password");

  await audit({
    userId: null,
    entity: "user",
    entityId: userId,
    action: "user.delete",
    metadata: { email: user.email },
  });
  await db.user.delete({ where: { id: userId } });
}
