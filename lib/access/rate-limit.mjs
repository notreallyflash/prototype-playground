// Sign-in rate limiting (C-15). Types: rate-limit.d.mts.
//
// Two mechanisms, chosen so that no one can lock real users out:
//
// 1. A global throttle on password checks: a token bucket that refills a few
//    tokens a second. It caps guessing and scrypt's CPU cost. When it is
//    empty, a sign-in waits a second or two; it is never a long lockout.
//    The real defence against guessing is the password itself: the one from
//    `npm run password` has about 120 bits of entropy.
// 2. A per-client failure limit, only when a trusted proxy identifies the
//    client (TRAIL_CLIENT_IP_HEADER). Next.js keeps any X-Forwarded-For a
//    client sends, so without such a proxy the address is the client's own
//    claim. Keying on it would let anyone lock out a victim by sending the
//    victim's address.
//
// Both live in memory, so they hold on one long-running server only. A host
// with several instances needs a shared store or a firewall rule (P-02).

export const LIMITS = {
  /** Password checks across all clients: `burst` at once, `perSecond` after. */
  global: { burst: 10, perSecond: 5 },
  /** Failed sign-ins per identified client. */
  perClient: { maxFailures: 10, windowMs: 15 * 60 * 1000 },
};

export class SignInLimiter {
  /** @param {{ limits?: typeof LIMITS, now?: () => number, maxClients?: number }} [options] */
  constructor({ limits = LIMITS, now = Date.now, maxClients = 10_000 } = {}) {
    this.limits = limits;
    this.now = now;
    this.maxClients = maxClients;
    this.tokens = limits.global.burst;
    this.refilledAt = now();
    /** @type {Map<string, { failures: number, resetAt: number }>} */
    this.clients = new Map();
  }

  /**
   * Before a password check. `client` is a trusted client key, or null.
   * @returns {{ allowed: true } | { allowed: false, reason: "client" | "busy", retryAfterSeconds: number }}
   */
  begin(client) {
    const now = this.now();
    if (client !== null) {
      const entry = this.clients.get(client);
      if (entry && entry.resetAt > now && entry.failures >= this.limits.perClient.maxFailures) {
        return { allowed: false, reason: "client", retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000) };
      }
    }
    const { burst, perSecond } = this.limits.global;
    this.tokens = Math.min(burst, this.tokens + ((now - this.refilledAt) / 1000) * perSecond);
    this.refilledAt = now;
    if (this.tokens < 1) {
      return { allowed: false, reason: "busy", retryAfterSeconds: Math.ceil((1 - this.tokens) / perSecond) };
    }
    this.tokens -= 1;
    return { allowed: true };
  }

  /** After a wrong password. */
  fail(client) {
    if (client === null) return;
    const now = this.now();
    let entry = this.clients.get(client);
    if (!entry || entry.resetAt <= now) {
      if (!this.clients.has(client) && this.clients.size >= this.maxClients) {
        for (const [key, value] of this.clients) if (value.resetAt <= now) this.clients.delete(key);
        // Still full: this client goes uncounted rather than evicting another
        // one's record. The global throttle still applies to it.
        if (this.clients.size >= this.maxClients) return;
      }
      entry = { failures: 0, resetAt: now + this.limits.perClient.windowMs };
      this.clients.set(client, entry);
    }
    entry.failures += 1;
  }

  /** After a right password: that client starts again. */
  succeed(client) {
    if (client !== null) this.clients.delete(client);
  }
}

/**
 * The trusted client key, or null when there is none.
 *
 * Set TRAIL_CLIENT_IP_HEADER only behind a proxy that sets that header itself
 * and overwrites anything the client sent. For `x-forwarded-for`, the last
 * entry is used: the address the nearest proxy appended.
 */
export function clientKey(headers, env = process.env) {
  const name = env.TRAIL_CLIENT_IP_HEADER?.trim().toLowerCase();
  if (!name) return null;
  const value = headers.get(name);
  if (!value) return null;
  const key = name === "x-forwarded-for" ? value.split(",").at(-1).trim() : value.trim();
  return key ? key.slice(0, 64) : null;
}
