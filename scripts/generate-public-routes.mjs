#!/usr/bin/env node
// Writes app/p/<slug>/page.tsx for every prototype with "public": true, and
// removes generated routes that no longer belong. Rules: lib/public-routes.mjs.
//
//   npm run routes          update app/p
//   npm run check:routes    change nothing, fail if app/p is out of date
import { assertPublicRoutesCurrent, generatePublicRoutes } from "../lib/public-routes.mjs";
import { ROOT, parseArgs } from "./lib/prototypes.mjs";

try {
  const args = parseArgs(process.argv.slice(2), { flags: ["check"] });
  if (args.positional.length > 0) throw new Error(`Unexpected argument ${args.positional[0]}`);

  let slugs;
  if (args.flags.has("check")) {
    slugs = assertPublicRoutesCurrent(ROOT);
  } else {
    const plan = generatePublicRoutes(ROOT);
    slugs = plan.slugs;
    for (const slug of plan.write) console.log(`  + /p/${slug}`);
    for (const name of plan.remove) console.log(`  - /p/${name}`);
  }
  console.log(`✓ public routes OK (${slugs.length} public)`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
