// Makes the shared password and the two secrets the production gate needs
// (D-16, C-15):
//
//   npm run password
//
// Prints the password once, then lines for .env.local or the host's
// environment settings. Nothing is written to disk. Share the password
// privately.
//
// There is deliberately no way to type your own. A strong-looking password
// of any length can still be a phrase that guessing tries early, and the gate
// relies on the password being unguessable: rate limits can't depend on a
// trustworthy client address (rate-limit.mjs), and anyone who reads
// TRAIL_PASSWORD_HASH can guess offline at full speed.
import crypto from "node:crypto";
import { hashPassword, newSecret } from "../lib/access/core.mjs";

// No 0/o, 1/l/i: easy to read aloud and type on a phone. 31 symbols.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const GROUPS = 6;
const GROUP_LENGTH = 4;

/** Bits of entropy in a generated password: 24 symbols from 31, about 119. */
export const PASSWORD_BITS = GROUPS * GROUP_LENGTH * Math.log2(ALPHABET.length);

/** Six groups of four, from crypto.randomInt (uniform, no modulo bias). */
export function generatePassword() {
  const groups = [];
  for (let g = 0; g < GROUPS; g++) {
    let group = "";
    for (let i = 0; i < GROUP_LENGTH; i++) group += ALPHABET[crypto.randomInt(ALPHABET.length)];
    groups.push(group);
  }
  return groups.join("-");
}

if (process.argv[1]?.endsWith("hash-password.mjs")) {
  if (process.argv.length > 2) {
    console.error("npm run password takes no options: it always generates the password.");
    process.exit(1);
  }
  const password = generatePassword();
  console.error(`Shared password (shown once; share it privately): ${password}\n`);
  console.log(`TRAIL_PASSWORD_HASH=${await hashPassword(password)}`);
  console.log(`TRAIL_SESSION_SECRET=${newSecret()}`);
  console.error("\nKeep these out of Git. A new TRAIL_SESSION_SECRET signs everyone out; a new password needs a new hash.");
}
