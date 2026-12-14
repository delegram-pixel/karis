import "server-only";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { absoluteUrl } from "@/lib/config";
import { hashToken, randomToken } from "@/lib/crypto";
import { sendMail } from "@/lib/email/send";
import { audit } from "@/services/audit";

const INVITE_TTL_MS = 1000 * 60 * 60 * 24 * 7;

export type InvitationState = "VALID" | "EXPIRED" | "REDEEMED" | "REVOKED" | "UNKNOWN";

export function invitationState(inv: {
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
} | null): InvitationState {
  if (!inv) return "UNKNOWN";
  if (inv.revokedAt) return "REVOKED";
  if (inv.acceptedAt) return "REDEEMED";
  if (inv.expiresAt.getTime() <= Date.now()) return "EXPIRED";
  return "VALID";
}

export async function createInvitation(input: {
  invitedById: string;
  email: string;
  note?: string;
}) {
  const email = input.email.trim().toLowerCase();

  const existingUser = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existingUser) throw new AppError("EMAIL_TAKEN", "An account with this email already exists.", "email");

  const pending = await db.invitation.findFirst({
    where: { email, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true, expiresAt: true },
  });
  if (pending) {
    throw new AppError(
      "INVITE_PENDING",
      `An invitation for ${email} is already pending until ${pending.expiresAt.toISOString().slice(0, 10)}.`,
      "email",
    );
  }

  const token = randomToken(32);
  const invitation = await db.invitation.create({
    data: {
      email,
      tokenHash: hashToken(token),
      invitedById: input.invitedById,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      note: input.note || null,
    },
  });

  await audit({
    userId: input.invitedById,
    entity: "invitation",
    entityId: invitation.id,
    action: "invitation.create",
    metadata: { email },
  });

  const link = absoluteUrl(`/register?token=${token}`);
  await sendMail({
    to: email,
    subject: "You're invited to Karis",
    text: [
      "You've been invited to Karis — invite-only tooling for YouTube community posts.",
      "",
      "Set up your account (the link expires in 7 days):",
      link,
      "",
      "If you weren't expecting this, ignore the email.",
    ].join("\n"),
  });

  return { invitation, token, link };
}

export function listInvitations() {
  return db.invitation.findMany({
    orderBy: { createdAt: "desc" },
    include: { invitedBy: { select: { username: true } }, acceptedBy: { select: { username: true } } },
    take: 200,
  });
}

export async function revokeInvitation(id: string, actorId: string) {
  const updated = await db.invitation.updateMany({
    where: { id, acceptedAt: null, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (updated.count !== 1) throw new AppError("INVITE_NOT_REVOCABLE", "That invitation can no longer be revoked.");
  await audit({ userId: actorId, entity: "invitation", entityId: id, action: "invitation.revoke" });
}

export function getInvitationByToken(token: string) {
  return db.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { id: true, email: true, expiresAt: true, acceptedAt: true, revokedAt: true },
  });
}
