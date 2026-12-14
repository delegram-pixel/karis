import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";

export type SessionUser = {
  id: string;
  email: string;
  username: string;
  role: Role;
  emailVerified: Date | null;
  timezone: string;
  sessionVersion: number;
};

/**
 * Data-access boundary. Re-reads the user on every request and rejects the
 * session if the row is gone, suspended, or the sessionVersion was bumped
 * (password change / suspension / role change).
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
      status: true,
      emailVerified: true,
      timezone: true,
      sessionVersion: true,
    },
  });

  if (!user || user.status !== "ACTIVE") return null;
  if (user.sessionVersion !== session.user.sv) return null;

  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    emailVerified: user.emailVerified,
    timezone: user.timezone,
    sessionVersion: user.sessionVersion,
  };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.emailVerified) redirect("/verify-email");
  return user;
}

export async function requireVerifiedUser(): Promise<SessionUser> {
  return requireUser();
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") notFound();
  return user;
}

/** For auth pages: bounce already-signed-in users into the app. */
export async function redirectIfSignedIn() {
  const user = await getSessionUser();
  if (user) redirect(user.emailVerified ? "/overview" : "/verify-email");
}
