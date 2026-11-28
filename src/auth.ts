import NextAuth, { type DefaultSession } from "next-auth";
import Passkey from "next-auth/providers/passkey";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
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
    } & DefaultSession["user"];
  }

  interface User {
    role?: AppRole;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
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
