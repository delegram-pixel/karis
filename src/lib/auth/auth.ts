import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/lib/db";
import { burnPasswordTime, verifyPassword } from "@/lib/auth/password";
import { loginSchema } from "@/lib/validation/schemas";
import type { Role } from "@/generated/prisma/enums";

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env["AUTH_SECRET"],
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;

        const user = await db.user.findUnique({
          where: { email: parsed.data.email },
          select: {
            id: true,
            email: true,
            username: true,
            passwordHash: true,
            role: true,
            status: true,
            emailVerified: true,
            sessionVersion: true,
          },
        });

        if (!user || user.status !== "ACTIVE") {
          await burnPasswordTime(parsed.data.password);
          return null;
        }

        const valid = await verifyPassword(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.username,
          username: user.username,
          role: user.role,
          sv: user.sessionVersion,
          emailVerified: user.emailVerified,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.sv = user.sv;
        token.username = user.username;
        token.emailVerified = user.emailVerified ? user.emailVerified.getTime() : null;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub ?? "";
      session.user.role = token.role as Role;
      session.user.sv = token.sv as number;
      session.user.username = token.username as string;
      session.user.emailVerified =
        typeof token.emailVerified === "number" ? new Date(token.emailVerified) : null;
      return session;
    },
  },
});
