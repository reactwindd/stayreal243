import { NextResponse } from "next/server";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export interface MemoryRateLimitEntry {
  count: number;
  resetAt: number;
}

export interface EnforceRateLimitOptions {
  prefix: string;
  limit: number;
  windowMs: number;
}

const MAX_MEMORY_KEYS = 5000;
const defaultMemoryStore = new Map<string, MemoryRateLimitEntry>();

/**
 * Extracts the best-effort client IP address from standard proxy/CDN headers.
 */
export function getClientIp(req: Request): string {
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor
      .split(",")
      .map((part) => part.trim())
      .find(Boolean);
    if (firstIp) {
      return firstIp.slice(0, 64);
    }
  }

  const realIp =
    req.headers.get("x-real-ip") ?? req.headers.get("cf-connecting-ip");
  if (realIp && realIp.trim()) {
    return realIp.trim().slice(0, 64);
  }

  return "unknown";
}

function pruneMemoryStore(
  store: Map<string, MemoryRateLimitEntry>,
  now: number,
  maxKeys: number
): void {
  if (store.size < maxKeys) return;

  for (const [k, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(k);
    }
  }

  // Evict oldest insertion entries if still at capacity
  while (store.size >= maxKeys) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

/**
 * Pure fixed-window in-memory rate limiter with bounded key capacity.
 */
export function checkMemoryRateLimit(options: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
  store?: Map<string, MemoryRateLimitEntry>;
  maxKeys?: number;
}): RateLimitResult {
  const now = options.now ?? Date.now();
  const store = options.store ?? defaultMemoryStore;
  const maxKeys = options.maxKeys ?? MAX_MEMORY_KEYS;
  const limit = Math.max(1, Math.floor(options.limit));
  const windowMs = Math.max(1000, Math.floor(options.windowMs));

  const existing = store.get(options.key);

  if (!existing || existing.resetAt <= now) {
    if (existing) {
      store.delete(options.key);
    }
    pruneMemoryStore(store, now, maxKeys);

    const resetAt = now + windowMs;
    store.set(options.key, { count: 1, resetAt });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      resetAt,
      retryAfterSeconds: Math.max(1, Math.ceil(windowMs / 1000)),
    };
  }

  // Refresh insertion order on active key hit
  store.delete(options.key);
  existing.count += 1;
  store.set(options.key, existing);

  const remaining = Math.max(0, limit - existing.count);
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((existing.resetAt - now) / 1000)
  );

  return {
    allowed: existing.count <= limit,
    limit,
    remaining,
    resetAt: existing.resetAt,
    retryAfterSeconds,
  };
}

async function checkUpstashRateLimit(options: {
  key: string;
  limit: number;
  windowMs: number;
  url: string;
  token: string;
}): Promise<RateLimitResult | null> {
  const baseUrl = options.url.replace(/\/+$/, "");
  const limit = Math.max(1, Math.floor(options.limit));
  const windowMs = Math.max(1000, Math.floor(options.windowMs));
  const redisKey = `ratelimit:${options.key}`;

  try {
    const res = await fetch(`${baseUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${options.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PEXPIRE", redisKey, windowMs, "NX"],
        ["PTTL", redisKey],
      ]),
      cache: "no-store",
    });

    if (!res.ok) {
      return null;
    }

    const payload = (await res.json()) as Array<{
      result?: unknown;
      error?: string;
    }>;

    if (!Array.isArray(payload) || payload.length < 3) {
      return null;
    }

    const count = Number(payload[0]?.result);
    if (!Number.isFinite(count) || count < 1) {
      return null;
    }

    let ttlMs = Number(payload[2]?.result);
    if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
      ttlMs = windowMs;
    }

    const now = Date.now();
    return {
      allowed: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      resetAt: now + ttlMs,
      retryAfterSeconds: Math.max(1, Math.ceil(ttlMs / 1000)),
    };
  } catch {
    return null;
  }
}

/**
 * Checks rate limit using Upstash Redis REST API when configured,
 * falling back to the local in-memory limiter if unconfigured or unreachable.
 */
export async function checkRateLimit(options: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<RateLimitResult> {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (upstashUrl && upstashToken) {
    const distributed = await checkUpstashRateLimit({
      ...options,
      url: upstashUrl,
      token: upstashToken,
    });
    if (distributed) {
      return distributed;
    }
  }

  return checkMemoryRateLimit(options);
}

/**
 * Builds a standardized 429 JSON response with rate-limit headers.
 */
export function rateLimitResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    { error: "Too many requests. Please try again shortly." },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
      },
    }
  );
}

/**
 * Enforces a per-IP rate limit on a Next.js Route Handler request.
 * Returns a 429 NextResponse when blocked, or null when allowed.
 */
export async function enforceRateLimit(
  req: Request,
  options: EnforceRateLimitOptions
): Promise<NextResponse | null> {
  const ip = getClientIp(req);
  const result = await checkRateLimit({
    key: `${options.prefix}:${ip}`,
    limit: options.limit,
    windowMs: options.windowMs,
  });

  if (!result.allowed) {
    return rateLimitResponse(result);
  }

  return null;
}
