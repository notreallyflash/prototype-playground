type Limit = { max: number; windowMs: number };
export const LIMITS: { perClient: Limit; overall: Limit };

export class MemoryRateLimiter {
  constructor(options?: { limits?: typeof LIMITS; now?: () => number; maxKeys?: number });
  hit(clientKey: string): { allowed: boolean; retryAfterSeconds: number };
  reset(clientKey: string): void;
}

export function clientKey(headers: Headers): string;
