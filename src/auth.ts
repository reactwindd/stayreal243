import NextAuth, { type DefaultSession } from "next-auth";
import Passkey from "next-auth/providers/passkey";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  accounts,
  authenticators,
  sessions,
  users,
} from "@/db/schema";
import { authConfig, type AppRole } from "@/auth.config";

export type { AppRole };

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppRole;
      tokenVersion?: number;
    } & DefaultSession["user"];
  }

  interface User {
    role?: AppRole;
    tokenVersion?: number;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async jwt(params) {
      const token = await authConfig.callbacks.jwt(params);
      if (params.user?.id && process.env.DATABASE_URL) {
        const rows = await getDb()
          .select({ tokenVersion: users.tokenVersion })
          .from(users)
          .where(eq(users.id, params.user.id));
        token.tokenVersion = rows[0]?.tokenVersion ?? 1;
      }
      return token;
    },
    async session(params) {
      const session = await authConfig.callbacks.session(params);
      if (session.user) {
        session.user.tokenVersion = Number(params.token.tokenVersion ?? 1);
      }
      return session;
    },
  },
  ...(process.env.DATABASE_URL
    ? {
        adapter: DrizzleAdapter(getDb(), {
          usersTable: users,
          accountsTable: accounts,
          sessionsTable: sessions,
          authenticatorsTable: authenticators,
        }),
      }
    : {}),
  providers: [Passkey],
  experimental: {
    enableWebAuthn: true,
  },
});
