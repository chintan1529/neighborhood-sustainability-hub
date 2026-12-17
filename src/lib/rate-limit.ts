/**
 * Simple in-memory rate limiter using token bucket algorithm.
 *
 * LIMITATIONS (by design, no external dependency):
 * - Buckets live in process memory, so each server instance has its own counter.
 *   A multi-instance deployment gets an effective limit of N x maxTokens.
 * - Buckets are lost on restart/redeploy and are not shared between regions.
 * - This is a best-effort abuse brake, not a billing or security guarantee.
 * - If strict global limits are required, configure a shared store (e.g. Redis)
 *   out of band. This module intentionally does not assume one.
 */

interface RateLimitEntry {
  tokens: number;
  lastRefill: number;
}

interface RateLimitConfig {
  /** Maximum number of tokens (requests) in the bucket */
  maxTokens: number;
  /** Time window in milliseconds to fully refill the bucket */
  refillWindowMs: number;
}

const buckets = new Map<string, RateLimitEntry>();

// Cleanup stale entries every 5 minutes to prevent memory leaks
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup() {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;

  const staleThreshold = now - 10 * 60 * 1000; // 10 minutes
  Array.from(buckets.entries()).forEach(([key, entry]) => {
    if (entry.lastRefill < staleThreshold) {
      buckets.delete(key);
    }
  });
}

/**
 * Check if a request should be rate-limited.
 * @param identifier - Unique identifier (e.g., IP address or user ID)
 * @param config - Rate limit configuration
 * @returns { allowed: boolean, remaining: number, resetMs: number }
 */
export function checkRateLimit(
  identifier: string,
  config: RateLimitConfig,
): { allowed: boolean; remaining: number; resetMs: number } {
  cleanup();

  const now = Date.now();
  let entry = buckets.get(identifier);

  if (!entry) {
    entry = { tokens: config.maxTokens, lastRefill: now };
    buckets.set(identifier, entry);
  }

  // Refill tokens based on elapsed time
  const elapsed = now - entry.lastRefill;
  const refillRate = config.maxTokens / config.refillWindowMs;
  const tokensToAdd = elapsed * refillRate;
  entry.tokens = Math.min(config.maxTokens, entry.tokens + tokensToAdd);
  entry.lastRefill = now;

  if (entry.tokens >= 1) {
    entry.tokens -= 1;
    return {
      allowed: true,
      remaining: Math.floor(entry.tokens),
      resetMs: Math.ceil((config.maxTokens - entry.tokens) / refillRate),
    };
  }

  // Calculate when the next token will be available
  const waitMs = Math.ceil((1 - entry.tokens) / refillRate);

  return {
    allowed: false,
    remaining: 0,
    resetMs: waitMs,
  };
}

// Pre-configured rate limiters for different endpoints
export const RATE_LIMITS = {
  /** AI classification: 10 requests per minute per IP */
  classify: { maxTokens: 10, refillWindowMs: 60 * 1000 },
  /** Eco Guide chat: 15 requests per minute per IP */
  ecoGuide: { maxTokens: 15, refillWindowMs: 60 * 1000 },
  /** Route optimization: 10 requests per minute per authenticated user */
  routeOptimize: { maxTokens: 10, refillWindowMs: 60 * 1000 },
} as const;

export interface RateLimitRequestLike {
  /** Server-populated client address (Next.js `NextRequest.ip`). */
  ip?: string | null;
  headers?: Headers;
}

/**
 * Derive a rate-limit identity from server-controlled request metadata.
 *
 * Next.js populates `request.ip` from the hosting platform / socket, not from
 * client headers. We deliberately do NOT fall back to `x-forwarded-for` by
 * default: that header is client-controlled unless a trusted proxy rewrites it,
 * so reading it blindly lets a caller rotate their bucket on every request.
 *
 * Deployments that sit behind a reverse proxy they control can opt in to
 * trusting `x-forwarded-for` / `x-real-ip` by setting
 * `TRUST_PROXY_HEADERS=true`. Without that explicit opt-in, unidentified
 * callers share one conservative bucket instead of receiving spoofable keys.
 */
export function getRateLimitIdentity(
  request: RateLimitRequestLike,
): string {
  const platformIp = request.ip?.trim();
  if (platformIp) return `ip:${platformIp}`;

  if (process.env.TRUST_PROXY_HEADERS === "true" && request.headers) {
    const forwarded = request.headers.get("x-forwarded-for");
    const first = forwarded?.split(",")[0]?.trim();
    if (first) return `ip:${first}`;

    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp) return `ip:${realIp}`;
  }

  return "ip:unidentified";
}
