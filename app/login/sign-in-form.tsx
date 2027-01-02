"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * The sign-in form. It is an ordinary form that posts to /api/auth/login, and
 * works without scripts: the server checks the origin, the limits and the
 * password, sets the session and redirects (lib/access/auth-routes.ts).
 * Scripts only add comfort: showing the password, a note when Caps Lock is
 * on, and "Signing in…" while the answer is on its way. Nothing here reads,
 * keeps or sends the password itself.
 */
export function SignInForm({ next, error }: { next: string; error?: string }) {
  const [shown, setShown] = useState(false);
  const [pending, setPending] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  // A page restored by Back must not still say "Signing in…".
  useEffect(() => {
    const restore = () => setPending(false);
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    // One attempt at a time: a second Enter waits for the first answer.
    if (pending) {
      event.preventDefault();
      return;
    }
    // The password leaves as a password field, whatever Show password was set
    // to: hidden here, in the page itself, before the browser sends the form,
    // so it is never offered back as ordinary text. Its value is not touched.
    if (field.current) field.current.type = "password";
    setShown(false);
    setPending(true);
  }

  const readCapsLock = (event: KeyboardEvent<HTMLInputElement>) => setCapsLock(event.getModifierState("CapsLock"));

  return (
    <form method="post" action="/api/auth/login" onSubmit={submit} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="password" className="text-sm font-medium">
          Password
        </Label>
        <div className="relative">
          <Input
            ref={field}
            id="password"
            name="password"
            type={shown ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            autoFocus
            readOnly={pending}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "login-error" : undefined}
            onKeyDown={readCapsLock}
            onKeyUp={readCapsLock}
            onBlur={() => setCapsLock(false)}
            className="h-12 rounded-xl pr-13 pl-3.5 text-base md:text-base"
          />
          <button
            type="button"
            aria-label="Show password"
            aria-pressed={shown}
            aria-controls="password"
            onClick={() => setShown((now) => !now)}
            className="absolute top-0.5 right-0.5 flex size-11 items-center justify-center rounded-[0.65rem] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted active:text-foreground aria-pressed:text-foreground motion-reduce:transition-none"
          >
            {shown ? <EyeOffIcon aria-hidden className="size-[1.125rem]" /> : <EyeIcon aria-hidden className="size-[1.125rem]" />}
          </button>
        </div>
        {error && (
          <p id="login-error" role="alert" className="text-sm text-pretty text-destructive">
            {error}
          </p>
        )}
        {/* Always here, so the button below never moves: a status, announced when its words appear. */}
        <p id="login-caps" role="status" className="min-h-5 text-sm text-muted-foreground">
          {capsLock ? "Caps Lock is on." : ""}
        </p>
      </div>
      <Button type="submit" aria-disabled={pending || undefined} className="h-12 rounded-xl text-base">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
