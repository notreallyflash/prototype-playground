import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Placeholder rows with the real layout while the list loads. */
export function ListSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex h-16 items-center gap-4 rounded-xl border bg-card px-3 md:h-14 md:rounded-none md:border-x-0 md:border-t-0 md:bg-transparent">
          <div className="h-3 w-2/5 animate-pulse rounded bg-muted motion-reduce:animate-none" />
          <div className="ml-auto h-3 w-16 animate-pulse rounded bg-muted motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-14 text-center">
      <p className="annotation text-muted-foreground">{message}</p>
      {children}
    </div>
  );
}

export function LoadError({ message, onRetry, retrying }: { message: string; onRetry: () => void; retrying: boolean }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
      <p className="text-sm">
        Couldn&apos;t load stock. <span className="text-muted-foreground">{message}</span>
      </p>
      <Button variant="outline" className="h-11" onClick={onRetry} disabled={retrying}>
        {retrying ? "Trying…" : "Try again"}
      </Button>
    </div>
  );
}

export function SignedOut() {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
      <p className="text-sm">You&apos;ve been signed out.</p>
      <Link href="/login?next=%2Fprototypes%2Fstockroom" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium underline-offset-4 hover:underline active:underline">
        Sign in
      </Link>
    </div>
  );
}
