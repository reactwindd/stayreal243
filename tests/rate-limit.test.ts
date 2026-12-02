import test from "node:test";
import assert from "node:assert/strict";
import {
  checkMemoryRateLimit,
  enforceRateLimit,
  getClientIp,
  type MemoryRateLimitEntry,
} from "../src/lib/rate-limit";

test("getClientIp extracts first forwarded IP and falls back cleanly", () => {
  const withForwarded = new Request("https://example.com/api/test", {
    headers: {
      "x-forwarded-for": "203.0.113.10, 10.0.0.1",
      "x-real-ip": "198.51.100.2",
    },
  });
  assert.equal(getClientIp(withForwarded), "203.0.113.10");

  const withRealIp = new Request("https://example.com/api/test", {
    headers: { "x-real-ip": "198.51.100.5" },
  });
  assert.equal(getClientIp(withRealIp), "198.51.100.5");

  const withCfIp = new Request("https://example.com/api/test", {
    headers: { "cf-connecting-ip": "192.0.2.44" },
  });
  assert.equal(getClientIp(withCfIp), "192.0.2.44");

  const withoutHeaders = new Request("https://example.com/api/test");
  assert.equal(getClientIp(withoutHeaders), "unknown");
});

test("checkMemoryRateLimit enforces fixed-window limits and resets after window", () => {
  const store = new Map<string, MemoryRateLimitEntry>();
  const baseTime = 1_700_000_000_000;

  const first = checkMemoryRateLimit({
    key: "auth-post:1.2.3.4",
    limit: 2,
    windowMs: 60_000,
    now: baseTime,
    store,
  });
  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 1);

  const second = checkMemoryRateLimit({
    key: "auth-post:1.2.3.4",
    limit: 2,
    windowMs: 60_000,
    now: baseTime + 5_000,
    store,
  });
  assert.equal(second.allowed, true);
  assert.equal(second.remaining, 0);

  const third = checkMemoryRateLimit({
    key: "auth-post:1.2.3.4",
    limit: 2,
    windowMs: 60_000,
    now: baseTime + 10_000,
    store,
  });
  assert.equal(third.allowed, false);
  assert.equal(third.remaining, 0);
  assert.equal(third.retryAfterSeconds, 50);

  const otherKey = checkMemoryRateLimit({
    key: "auth-post:5.6.7.8",
    limit: 2,
    windowMs: 60_000,
    now: baseTime + 10_000,
    store,
  });
  assert.equal(otherKey.allowed, true);
  assert.equal(otherKey.remaining, 1);

  const afterReset = checkMemoryRateLimit({
    key: "auth-post:1.2.3.4",
    limit: 2,
    windowMs: 60_000,
    now: baseTime + 60_001,
    store,
  });
  assert.equal(afterReset.allowed, true);
  assert.equal(afterReset.remaining, 1);
});

test("checkMemoryRateLimit bounds stored keys via oldest eviction", () => {
  const store = new Map<string, MemoryRateLimitEntry>();
  const now = 1_700_000_000_000;

  for (let i = 0; i < 5; i++) {
    checkMemoryRateLimit({
      key: `k:${i}`,
      limit: 10,
      windowMs: 60_000,
      now: now + i,
      store,
      maxKeys: 3,
    });
  }

  assert.equal(store.size, 3);
  assert.equal(store.has("k:0"), false);
  assert.equal(store.has("k:1"), false);
  assert.equal(store.has("k:4"), true);
});

test("enforceRateLimit returns 429 JSON response with Retry-After and X-RateLimit headers", async () => {
  const req1 = new Request("https://example.com/api/store/cart-sync", {
    method: "POST",
    headers: { "x-forwarded-for": "198.51.100.77" },
  });
  const req2 = new Request("https://example.com/api/store/cart-sync", {
    method: "POST",
    headers: { "x-forwarded-for": "198.51.100.77" },
  });

  const prefix = `test-enforce-${Date.now()}`;
  const first = await enforceRateLimit(req1, {
    prefix,
    limit: 1,
    windowMs: 60_000,
  });
  assert.equal(first, null);

  const second = await enforceRateLimit(req2, {
    prefix,
    limit: 1,
    windowMs: 60_000,
  });
  assert.ok(second instanceof Response);
  assert.equal(second.status, 429);
  assert.equal(second.headers.get("X-RateLimit-Limit"), "1");
  assert.equal(second.headers.get("X-RateLimit-Remaining"), "0");
  assert.ok(Number(second.headers.get("Retry-After")) >= 1);

  const body = (await second.json()) as { error?: string };
  assert.match(body.error ?? "", /Too many requests/i);
});
