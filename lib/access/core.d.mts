export const SESSION_COOKIE: string;
export const SESSION_MAX_AGE_SECONDS: number;
export const MIN_SECRET_LENGTH: number;

export function gateEnabled(env?: NodeJS.ProcessEnv): boolean;

export type AccessConfig =
  | { ok: true; secret: string; passwordHash: string; origin: string | null }
  | { ok: false; problems: string[] };
export function readAccessConfig(env?: NodeJS.ProcessEnv): AccessConfig;

export function hashPassword(password: string): Promise<string>;
export function verifyPassword(password: unknown, stored: string | undefined): Promise<boolean>;

export function signSession(secret: string, now?: number): string;
export function verifySession(secret: string, value: unknown, now?: number): { expiresAt: number } | null;

export function newSecret(): string;
export function safeNextPath(value: unknown): string;
