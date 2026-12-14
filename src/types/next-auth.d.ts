import type { Role } from "@/generated/prisma/enums";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      role: Role;
      sv: number;
      emailVerified: Date | null;
    } & DefaultSession["user"];
  }

  interface User {
    username: string;
    role: Role;
    sv: number;
    emailVerified: Date | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role: Role;
    sv: number;
    username: string;
    emailVerified: number | null;
  }
}
