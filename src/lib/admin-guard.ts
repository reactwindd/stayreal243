import { auth } from "@/auth";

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
  return session.user;
}
