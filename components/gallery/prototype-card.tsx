/* eslint-disable @next/next/no-img-element -- thumbnails are pre-sized WebP files
   with a cache-busting query; the image optimizer adds nothing here. */
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { GalleryPrototype } from "@/lib/prototypes";

export function PrototypeCard({ prototype }: { prototype: GalleryPrototype }) {
  const { slug, title, description, thumbnails, hidden } = prototype;

  return (
    <Link
      href={`/prototypes/${slug}`}
      className="group flex flex-col gap-3 rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div className="relative aspect-[16/10] overflow-hidden rounded-xl border bg-muted">
        {thumbnails ? (
          <>
            {/* Light/dark switch is pure CSS, so there's no flash on load. */}
            <img
              src={thumbnails.light}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover dark:hidden"
            />
            <img
              src={thumbnails.dark}
              alt=""
              loading="lazy"
              decoding="async"
              className="hidden size-full object-cover dark:block"
            />
          </>
        ) : (
          <div className="flex size-full items-center justify-center text-sm text-muted-foreground">
            No preview yet
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1 px-1">
        <div className="flex items-center gap-2">
          <h2 className="truncate font-medium group-hover:underline group-active:underline">
            {title}
          </h2>
          {hidden && <Badge variant="outline">Hidden</Badge>}
        </div>
        {description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {description}
          </p>
        )}
      </div>
    </Link>
  );
}
