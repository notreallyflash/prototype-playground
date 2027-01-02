"use client";

import { useEffect } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { Wordmark } from "@/components/brand/mark";
import { Button } from "@/components/ui/button";

/**
 * Shown when a page crashes, instead of the framework's own message. It can
 * appear signed out too (the sign-in page), so, like the 404, it names
 * nothing. Both ways out load the page afresh: what crashed is still in memory.
 */
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <Wordmark />
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-4xl leading-none font-[650]">Something went wrong</h1>
        <p className="text-muted-foreground">This page stopped working. Reloading it usually helps.</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button className="h-11 rounded-xl px-5" onClick={() => window.location.reload()}>
          Reload page
        </Button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load, see above */}
        <a href="/" className="flex min-h-11 w-fit items-center gap-2 rounded-lg text-sm font-medium underline-offset-4 hover:underline active:underline">
          <ArrowLeftIcon className="size-4" aria-hidden />
          Back to Trail
        </a>
      </div>
    </main>
  );
}
