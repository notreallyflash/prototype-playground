import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/brand/mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { gateEnabled, safeNextPath } from "@/lib/access/core.mjs";
import { hasAccess, signInAvailable } from "@/lib/access/server";

// Open to signed-out visitors by design. It shows nothing private.
export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

const MESSAGES: Record<string, string> = {
  invalid: "That password isn't right. Check it and try again.",
  rate: "Too many attempts. Wait a few minutes, then try again.",
  busy: "Too many sign-ins right now. Wait a moment, then try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (!gateEnabled() || (await hasAccess())) redirect("/");
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const error = typeof params.error === "string" ? MESSAGES[params.error] : undefined;
  const configured = await signInAvailable();

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="flex flex-col gap-6">
        <Wordmark />
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-3xl leading-none font-[650]">Sign in</h1>
          {configured && <p className="text-pretty text-muted-foreground">This gallery is private. Enter the password you were given, or ask the person who shared this link for access.</p>}
        </div>
      </div>
      {configured ? (
        <form method="post" action="/api/auth/login" className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              autoFocus
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "login-error" : undefined}
              className="h-11 rounded-xl"
            />
            {error && (
              <p id="login-error" role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </div>
          <Button type="submit" className="h-11 rounded-xl">
            Sign in
          </Button>
        </form>
      ) : (
        <p role="alert" className="text-pretty text-muted-foreground">
          Trail is closed because sign-in isn&apos;t set up on this server. Ask the person who runs it.
        </p>
      )}
    </main>
  );
}
