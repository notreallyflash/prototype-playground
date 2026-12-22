import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { Wordmark } from "@/components/brand/mark";

// Open by design (check:access): unknown and private addresses get this same
// page, so it reads no prototype data and names nothing. It doesn't read the
// session either: it stays static, byte for byte the same for every address
// and every visitor. Its one link goes to the site root, which a signed-out
// visitor sees as the sign-in page, so it exposes no private navigation.
export const metadata: Metadata = { title: "Not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <Wordmark />
      <div className="flex flex-col gap-2">
        <p className="annotation text-muted-foreground">404</p>
        <h1 className="font-display text-4xl leading-none font-[650]">Off the trail</h1>
        <p className="text-muted-foreground">This page doesn&apos;t exist, or isn&apos;t shared.</p>
      </div>
      <Link
        href="/"
        className="flex min-h-11 w-fit items-center gap-2 rounded-lg text-sm font-medium underline-offset-4 hover:underline active:underline"
      >
        <ArrowLeftIcon className="size-4" aria-hidden />
        Back to Trail
      </Link>
    </main>
  );
}
