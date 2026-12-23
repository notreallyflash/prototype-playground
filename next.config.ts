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
  // Every API response is for one signed-in person (or a refusal), so no
  // shared cache may keep it. This holds even without proxy.ts, which also
  // marks all signed-in pages and router data `private, no-store` (C-15).
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Vary", value: "Cookie" },
        ],
      },
    ];
  },
  // Thumbnails are read from disk by their route; hosts that trace files
  // need to be told.
  outputFileTracingIncludes: {
    "/thumbnails/[file]": ["./thumbnails/**"],
    // Each prototype's documentation is read from its folder the same way.
    "/how-it-works/[slug]": ["./app/prototypes/*/HOW_IT_WORKS.md"],
  },
  // `next dev` would write an AGENTS.md with its own agent instructions,
  // including following Next's upgrade reminders. CLAUDE.md is Trail's one
  // rules file, and upgrades need the owner's approval, so both are off.
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// The gate is compiled into production builds (gateEnabled in
// lib/access/core.mjs). This option would compile a build as development and
// so turn the gate off: never allow it.
if ((nextConfig.experimental as { allowDevelopmentBuild?: unknown } | undefined)?.allowDevelopmentBuild) {
  throw new Error("experimental.allowDevelopmentBuild would build Trail without its access gate (C-15). Remove it.");
}

export default nextConfig;
