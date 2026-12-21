// Sign-in rate limiting. Two fixed windows: one per client, and one for all
// clients together, because the client key comes from a header that only a
// host's proxy makes trustworthy. Types: rate-limit.d.mts.
//
// The store is in memory, so limits hold on one long-running server
// (`next start`). A host that runs several instances or short-lived functions
// needs a shared store or the host's firewall rule instead (P-02). The
// interface stays the same: `hit(key)`.

export const LIMITS = {
  perClient: { max: 10, windowMs: 15 * 60 * 1000 },
  overall: { max: 100, windowMs: 15 * 60 * 1000 },
};

export class MemoryRateLimiter {
  /** @param {{ limits?: typeof LIMITS, now?: () => number, maxKeys?: number }} [options] */
  constructor({ limits = LIMITS, now = Date.now, maxKeys = 10_000 } = {}) {
    this.limits = limits;
    this.now = now;
    this.maxKeys = maxKeys;
    /** Per-client windows. Bounded by maxKeys. */
    this.windows = new Map();
    // Kept apart from the per-client map, so no flood of new keys can ever
    // evict it and start it again from zero.
    this.overall = undefined;
  }

  static #count(window, { max, windowMs }, now) {
    const current = window && window.resetAt > now ? window : { count: 0, resetAt: now + windowMs };
    current.count += 1;
    return { window: current, allowed: current.count <= max, retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000) };
  }

  #client(key, now) {
    if (!this.windows.has(key) && this.windows.size >= this.maxKeys) {
      for (const [k, w] of this.windows) if (w.resetAt <= now) this.windows.delete(k);
    }
    // Still full of live windows: a new client gets no window of its own, so
    // only the overall limit applies to it. Nothing is evicted.
    if (!this.windows.has(key) && this.windows.size >= this.maxKeys) return { allowed: true, retryAfterSeconds: 0 };
    const result = MemoryRateLimiter.#count(this.windows.get(key), this.limits.perClient, now);
    this.windows.set(key, result.window);
    return result;
  }

  /**
   * Counts one sign-in attempt for `clientKey`, successful or not.
   * @returns {{ allowed: boolean, retryAfterSeconds: number }}
   */
  hit(clientKey) {
    const now = this.now();
    const client = this.#client(clientKey, now);
    const overall = MemoryRateLimiter.#count(this.overall, this.limits.overall, now);
    this.overall = overall.window;
    if (client.allowed && overall.allowed) return { allowed: true, retryAfterSeconds: 0 };
    return {
      allowed: false,
      retryAfterSeconds: Math.max(client.allowed ? 0 : client.retryAfterSeconds, overall.allowed ? 0 : overall.retryAfterSeconds),
    };
  }

  /** After a successful sign-in, that client starts again. */
  reset(clientKey) {
    this.windows.delete(clientKey);
  }
}

/**
 * The client key: the first address in X-Forwarded-For, which a host's proxy
 * sets. Without a proxy anyone can send it, which is why `overall` exists.
 */
export function clientKey(headers) {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (forwarded || headers.get("x-real-ip") || "unknown").slice(0, 64);
}
