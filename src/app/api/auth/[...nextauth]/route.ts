import { type NextRequest } from "next/server";
import { handlers } from "@/auth";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const limited = await enforceRateLimit(req, {
    prefix: "auth-get",
    limit: 120,
    windowMs: 60_000,
  });
  if (limited) return limited;
  return handlers.GET(req);
}

export async function POST(req: NextRequest) {
  const limited = await enforceRateLimit(req, {
    prefix: "auth-post",
    limit: 25,
    windowMs: 60_000,
  });
  if (limited) return limited;
  return handlers.POST(req);
}
