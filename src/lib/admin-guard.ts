import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { getDb } from "@/db";
import { users } from "@/db/schema";

export class AdminUnauthorizedError extends Error {
  constructor(message = "Unauthorized: ADMIN session required.") {
    super(message);
    this.name = "AdminUnauthorizedError";
  }
}

/**
 * Second-layer server RBAC guard.
 * Must be called at the start of every Server Action, Server Component query,
 * and API route that reads or mutates admin data.
 */
export async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    throw new AdminUnauthorizedError();
  }

  const rows = await getDb()
    .select({ tokenVersion: users.tokenVersion })
    .from(users)
    .where(eq(users.id, session.user.id));

  const dbUser = rows[0];
  if (!dbUser || dbUser.tokenVersion !== (session.user.tokenVersion ?? 1)) {
    throw new AdminUnauthorizedError("Session expired or revoked.");
  }

  return session.user;
}
