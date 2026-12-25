type RateLimitInfo = { count: number; resetTime: number }

// Kept in memory, per server process. The self-hosted setup runs one process, so
// this is exact there; sign-in codes are limited in the database as well.
const windows = new Map<string, RateLimitInfo>()
const WINDOW_MS = 60 * 1000

/** Counts one request for `key` and says whether it is within `limit` per minute. */
export function checkRateLimit(key: string, limit = 5): { limit: number; remaining: number; success: boolean } {
  const now = Date.now()
  if (windows.size > 1_000) {
    windows.forEach((info, known) => {
      if (now > info.resetTime) windows.delete(known)
    })
  }
  const info = windows.get(key)
  if (!info || now > info.resetTime) {
    windows.set(key, { count: 1, resetTime: now + WINDOW_MS })
    return { limit, remaining: limit - 1, success: true }
  }
  if (info.count >= limit) return { limit, remaining: 0, success: false }
  info.count += 1
  return { limit, remaining: limit - info.count, success: true }
}
