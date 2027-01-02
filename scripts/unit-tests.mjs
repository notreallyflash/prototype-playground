// Runs the prototypes' unit tests (app/prototypes/**/*.test.mjs), and those of
// the shared code they and the gallery use, with Node's test runner. Node 20's
// `--test` doesn't expand globs, so this finds the files and passes their
// paths. Uses nothing newer than Node 20.11: the minimum this repository
// supports, which CI tests too.
//
//   npm run test:units
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SHARED = [path.join("lib", "region.test.mjs"), path.join("lib", "records.test.mjs"), path.join("components", "gallery", "dates.test.mjs")];
const dir = path.join(ROOT, "app", "prototypes");
const files = fs
  .readdirSync(dir, { recursive: true })
  .map(String)
  .filter((file) => file.endsWith(".test.mjs"))
  .sort()
  .map((file) => path.join("app", "prototypes", file));

if (files.length === 0) {
  console.error("No unit tests found under app/prototypes.");
  process.exit(1);
}
const result = spawnSync(process.execPath, ["--test", ...SHARED, ...files], { cwd: ROOT, stdio: "inherit" });
process.exit(result.status ?? 1);
