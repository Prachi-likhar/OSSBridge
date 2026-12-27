const buckets = new Map();

/**
 * Lightweight per-IP sliding-window rate limiter for AI and GitHub routes.
 */
export function createRateLimiter({
  windowMs = 60_000,
  max = 20,
  message = 'Too many requests in a short time. Please wait a minute and retry.',
} = {}) {
  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const entry = buckets.get(key);

    if (!entry || now >= entry.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      // Bound map size in long-running processes
      if (buckets.size > 1000) {
        for (const [k, v] of buckets) {
          if (now >= v.resetAt) buckets.delete(k);
        }
      }
      return next();
    }

    if (entry.count >= max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({
        error: `${message} (Retry in about ${retryAfterSeconds}s.)`,
      });
    }

    entry.count += 1;
    return next();
  };
}
