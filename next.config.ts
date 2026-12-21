import type { NextConfig } from "next";
import { writePublicFiles } from "./lib/access/public-files.mjs";
import { assertPublicRoutesCurrent } from "./lib/public-routes.mjs";

const nextConfig: NextConfig = {
  // Source maps contain the original source, comments included. They must
  // stay off in production (ACCESS_ARCHITECTURE.md, weakness 6).
  productionBrowserSourceMaps: false,
  // No image optimizer: it fetches images without the visitor's session, and
  // its cache was a side door in the experiments. proxy.ts refuses
  // /_next/image too.
  images: { unoptimized: true },
  compiler: {
    // The gate's allowlist of built files signed-out visitors may load.
    runAfterProductionCompile: async ({ distDir, projectDir }) => {
      // Out-of-date public routes fail here first, with the clearest message.
      assertPublicRoutesCurrent(projectDir);
      writePublicFiles({ distDir, projectDir });
    },
  },
  // Thumbnails are read from disk by their route; hosts that trace files
  // need to be told.
  outputFileTracingIncludes: {
    "/thumbnails/[file]": ["./thumbnails/**"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
