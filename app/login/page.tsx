import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Wordmark } from "@/components/brand/mark";
import { gateEnabled, safeNextPath } from "@/lib/access/core.mjs";
import { hasAccess, signInAvailable } from "@/lib/access/server";
import { SignInForm } from "./sign-in-form";
import { TrailArt } from "./trail-art";

// Open to signed-out visitors by design. It shows nothing private: no
// prototype, no count, no name. What it says about Trail is what anyone
// holding the address already knows.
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
    <main className="flex flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* The artwork: a short band above the form on a phone, half the page on a desktop. */}
      <div className="relative h-28 shrink-0 overflow-hidden border-b bg-card sm:h-40 md:h-56 lg:h-auto lg:border-r lg:border-b-0">
        <TrailArt className="absolute inset-0" />
        {/* Quiet ground under the words, and the plate's corner marks, as on every cover. */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 hidden h-1/2 bg-linear-to-t from-card from-35% to-transparent lg:block" />
        <div aria-hidden className="absolute inset-6 hidden lg:block">
          <span className="absolute top-0 left-0 size-4 border-t-2 border-l-2 border-muted-foreground" />
          <span className="absolute top-0 right-0 size-4 border-t-2 border-r-2 border-muted-foreground" />
          <span className="absolute right-0 bottom-0 size-4 border-r-2 border-b-2 border-muted-foreground" />
          <span className="absolute bottom-0 left-0 size-4 border-b-2 border-l-2 border-muted-foreground" />
        </div>
        <div className="relative hidden h-full flex-col justify-between p-14 lg:flex xl:p-16">
          <Wordmark className="text-2xl" />
          <div className="flex flex-col gap-5">
            <p className="font-display text-[1.875rem] leading-[1.1] font-[650] whitespace-nowrap xl:text-[2.5rem] 2xl:text-[2.75rem]">
              <span className="block">Ideas become prototypes.</span>
              <span className="block">Prototypes are tested.</span>
              <span className="block">Findings become decisions.</span>
            </p>
            <p className="max-w-sm text-pretty text-muted-foreground">A private prototype lab. Everything past this page needs the shared password.</p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-start px-6 pt-8 pb-10 sm:pt-14 lg:justify-center lg:px-12 lg:py-14">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-8">
          <Wordmark className="lg:hidden" />
          <div className="flex flex-col gap-3">
            <h1 className="font-display text-4xl leading-none font-[650]">Sign in</h1>
            {configured && (
              <p className="text-pretty text-muted-foreground">
                Trail is private. Enter the password you were given, or ask the person who shared this address for it.
              </p>
            )}
          </div>
          {configured ? (
            <SignInForm next={next} error={error} />
          ) : (
            <p role="alert" className="rounded-xl border border-dashed bg-muted p-4 text-pretty text-muted-foreground">
              Trail is closed because sign-in isn&apos;t set up on this server. Ask the person who runs it.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
