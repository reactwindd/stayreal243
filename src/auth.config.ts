import type { NextAuthConfig } from "next-auth";

export type AppRole = "CUSTOMER" | "ADMIN";

function getAllowedAdminEmails(): Set<string> {
  const raw = process.env.ADMIN_ALLOWED_EMAILS ?? "";
  return new Set(
    raw
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function resolveRoleForEmail(email?: string | null): AppRole {
  if (!email) return "CUSTOMER";
  const allowed = getAllowedAdminEmails();
  return allowed.has(email.trim().toLowerCase()) ? "ADMIN" : "CUSTOMER";
}

export const authConfig = {
  providers: [],
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/admin/login",
  },
  callbacks: {
    async signIn({ user }) {
      return resolveRoleForEmail(user.email) === "ADMIN";
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id ?? token.sub;
        token.role = resolveRoleForEmail(user.email);
      } else if (token.email) {
        token.role = resolveRoleForEmail(token.email);
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.sub as string) ?? "";
        session.user.role = (token.role as AppRole) ?? "CUSTOMER";
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
