// A simple fixed-window rate limiter held in process memory.
// Good enough for one Node process (local dev, a single server). On serverless or several instances each instance
// keeps its own counters, so the effective limit is per instance; put a shared store (e.g. Redis) behind this
// function if that matters.
type Bucket = { count: number; resetAt: number }

const globalForLimits = globalThis as unknown as { __adminRateLimits?: Map<string, Bucket> }
const buckets = (globalForLimits.__adminRateLimits ??= new Map())

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now()
  const bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    if (buckets.size > 10_000) for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k)
    return { ok: true, remaining: limit - 1, retryAfter: 0 }
  }
  bucket.count += 1
  if (bucket.count > limit) return { ok: false, remaining: 0, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) }
  return { ok: true, remaining: limit - bucket.count, retryAfter: 0 }
}

export function clientIp(headers: Headers) {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip') || 'unknown'
}
