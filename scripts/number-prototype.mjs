#!/usr/bin/env node
// Gives a prototype its permanent entry number, or records a removal or a
// rename, in lib/entry-numbers.json (D-19). Never edit that file by hand.
//
//   npm run number -- <slug>                    a new prototype gets the next number
//   npm run number -- --retire <slug>           a removed prototype keeps its number, out of use
//   npm run number -- --rename <old> <new>      a renamed prototype keeps its number
import fs from "node:fs";
import {
  assignNumber,
  formatEntry,
  readRegister,
  registerPath,
  renameEntry,
  retireNumber,
  serializeRegister,
} from "../lib/entry-numbers.mjs";
import { ROOT, discover, failOnDiscoveryErrors, parseArgs } from "./lib/prototypes.mjs";

try {
  const args = parseArgs(process.argv.slice(2), { flags: ["retire", "rename"] });
  const [first, second, ...rest] = args.positional;
  const mode = args.flags.has("retire") ? "retire" : args.flags.has("rename") ? "rename" : "assign";
  if (args.flags.size > 1 || !first || rest.length > 0 || (mode === "rename") !== Boolean(second)) {
    throw new Error("Usage: npm run number -- <slug> | --retire <slug> | --rename <old> <new>");
  }
  const { prototypes, errors } = discover();
  failOnDiscoveryErrors(errors);
  const folders = new Set(prototypes.map((p) => p.slug));
  const register = readRegister(ROOT);
  let next;
  let message;
  if (mode === "assign") {
    if (!folders.has(first)) throw new Error(`No prototype "${first}" in app/prototypes. Create it first.`);
    next = assignNumber(register, first);
    message = `${first}: № ${formatEntry(next.entries[first])}`;
  } else if (mode === "retire") {
    if (folders.has(first)) throw new Error(`app/prototypes/${first} still exists. Remove the folder first, or rename instead.`);
    next = retireNumber(register, first);
    message = `${first}: № ${formatEntry(next.retired[first])} retired; it won't be given out again`;
  } else {
    if (!folders.has(second)) throw new Error(`No prototype "${second}" in app/prototypes. Rename the folder first.`);
    next = renameEntry(register, first, second);
    message = `${first} → ${second}: keeps № ${formatEntry(next.entries[second])}`;
  }
  fs.writeFileSync(registerPath(ROOT), serializeRegister(next));
  console.log(`✓ ${message}`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
