// Thin Node-side wrapper around lib/prototype-discovery.mjs, which the app
// uses too. Keep discovery rules there, not here.
import path from "node:path";
import {
  THEMES,
  discoverPrototypes,
  prototypesDir,
  thumbnailFileName,
  thumbnailsDir,
} from "../../lib/prototype-discovery.mjs";

export const ROOT = path.resolve(import.meta.dirname, "..", "..");
export const THUMBNAILS_DIR = thumbnailsDir(ROOT);
export { THEMES };

export function discover() {
  return discoverPrototypes(ROOT);
}

export function metadataPath(slug) {
  return path.join(prototypesDir(ROOT), slug, "metadata.json");
}

/** @returns {{ light: string, dark: string }} absolute file paths */
export function thumbnailPaths(slug) {
  return Object.fromEntries(
    THEMES.map((theme) => [theme, path.join(THUMBNAILS_DIR, thumbnailFileName(slug, theme))]),
  );
}

/** Prints discovery problems and exits. Use when a script can't continue. */
export function failOnDiscoveryErrors(errors) {
  if (errors.length === 0) return;
  console.error("Fix these prototypes first:\n" + errors.map((e) => `  ✗ ${e}`).join("\n"));
  process.exit(1);
}

/**
 * Minimal argv parser. `flags` lists boolean flags, `options` lists flags
 * that need a value (`--port 3100` or `--port=3100`). Anything else that
 * starts with "--" is an error; the rest are positional.
 */
export function parseArgs(argv, { flags = [], options = [] } = {}) {
  const result = { positional: [], flags: new Set(), options: {} };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      result.positional.push(arg);
      continue;
    }
    const [name, inline] = arg.slice(2).split(/=(.*)/s, 2);
    if (flags.includes(name) && inline === undefined) {
      result.flags.add(name);
    } else if (options.includes(name)) {
      const value = inline ?? argv[i + 1];
      if (value === undefined || value === "" || (inline === undefined && value.startsWith("--"))) {
        throw new Error(`--${name} needs a value`);
      }
      if (inline === undefined) i++;
      (result.options[name] ??= []).push(value);
    } else {
      throw new Error(`Unknown option ${arg}`);
    }
  }
  return result;
}
