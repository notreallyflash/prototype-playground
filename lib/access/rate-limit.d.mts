export const LIMITS: {
  global: { burst: number; perSecond: number };
  perClient: { maxFailures: number; windowMs: number };
};

export type BeginResult = { allowed: true } | { allowed: false; reason: "client" | "busy"; retryAfterSeconds: number };

export class SignInLimiter {
  constructor(options?: { limits?: typeof LIMITS; now?: () => number; maxClients?: number });
  clients: Map<string, { failures: number; resetAt: number }>;
  begin(client: string | null): BeginResult;
  fail(client: string | null): void;
  succeed(client: string | null): void;
}

export function clientKey(headers: Headers, env?: NodeJS.ProcessEnv): string | null;
