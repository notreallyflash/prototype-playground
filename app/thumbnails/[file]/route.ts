import fs from "node:fs/promises";
import path from "node:path";
import { hasAccess } from "@/lib/access/server";
import { parseThumbnailFile, thumbnailsDir } from "@/lib/prototype-discovery.mjs";
import { isPublicPrototype } from "@/lib/prototypes";

/**
 * Thumbnails live outside public/, so they are never open static files.
 * Signed in: any prototype's. Signed out: only a prototype that is public
 * right now (its og:image needs one). Everything else is the same 404.
 */
export async function GET(_request: Request, { params }: RouteContext<"/thumbnails/[file]">) {
  const { file } = await params;
  const parsed = parseThumbnailFile(file);
  const notFound = () => new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
  if (!parsed) return notFound();

  const signedIn = await hasAccess();
  const isPublic = isPublicPrototype(parsed.slug);
  if (!signedIn && !isPublic) return notFound();

  let body: Buffer;
  try {
    body = await fs.readFile(path.join(thumbnailsDir(process.cwd()), file));
  } catch {
    return notFound();
  }
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": "image/webp",
      // Public ones briefly, so making a prototype private takes effect soon.
      "cache-control": isPublic ? "public, max-age=300" : "private, max-age=3600",
      "x-content-type-options": "nosniff",
    },
  });
}
