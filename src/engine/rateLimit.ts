interface BucketEntry {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, BucketEntry>();
let lastPruneAt = 0;

function extractClientIp(req: Request): string {
  // The proxy writes X-Real-IP itself and appends the real address to X-Forwarded-For.
  // Anything before that last entry was typed by the visitor.
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'unknown';
}

function pruneExpired(now: number): void {
  if (now - lastPruneAt < 60_000 && buckets.size < 2000) return;
  lastPruneAt = now;
  for (const [k, v] of buckets.entries()) {
    if (v.resetAt <= now) buckets.delete(k);
  }
}

/**
 * Lightweight per-IP fixed-window rate limiter to protect LLM API credits
 * and PvP endpoints from automated abuse/flooding.
 */
export function checkApiRateLimit(
  req: Request,
  scope: string,
  maxRequests = 30,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  return hitRateLimit(`${scope}:${extractClientIp(req)}`, maxRequests, windowMs);
}

/** The same counter for any other key, such as one account. */
export function hitRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  pruneExpired(now);
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSec: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}
