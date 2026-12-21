// Makes the two secrets the production gate needs (D-16, C-15):
//
//   npm run password              generate a strong shared password (recommended)
//   npm run password -- --choose  type your own instead (at least 20 characters)
//
// Prints lines for .env.local, or for the host's environment settings.
// Nothing is written to disk. Share the password itself privately.
//
// The generated password is the main defence against guessing: rate limits
// can't key on a trustworthy address without a proxy (rate-limit.mjs), so
// the password must be too strong to guess.
import crypto from "node:crypto";
import { hashPassword, newSecret } from "../lib/access/core.mjs";

const MIN_CHOSEN_LENGTH = 20;
// No 0/o, 1/l/i: easy to read aloud and type on a phone. 31 symbols.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Six groups of four: about 119 bits. */
export function generatePassword() {
  const groups = [];
  for (let g = 0; g < 6; g++) {
    let group = "";
    for (let i = 0; i < 4; i++) group += ALPHABET[crypto.randomInt(ALPHABET.length)];
    groups.push(group);
  }
  return groups.join("-");
}

function readHidden(prompt) {
  return new Promise((resolve) => {
    const { stdin, stderr } = process;
    stderr.write(prompt);
    let value = "";
    if (!stdin.isTTY) {
      stdin.setEncoding("utf8");
      stdin.on("data", (chunk) => (value += chunk));
      stdin.on("end", () => resolve(value.replace(/\r?\n$/, "")));
      return;
    }
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    const onData = (char) => {
      if (char === "\r" || char === "\n" || char === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        stderr.write("\n");
        resolve(value);
      } else if (char === "\u0003") {
        process.exit(130);
      } else if (char === "\u007f" || char === "\b") {
        value = value.slice(0, -1);
      } else {
        value += char;
      }
    };
    stdin.on("data", onData);
    stdin.resume();
  });
}

if (process.argv[1]?.endsWith("hash-password.mjs")) {
  const args = process.argv.slice(2);
  const unknown = args.filter((a) => a !== "--choose");
  if (unknown.length > 0) {
    console.error(`Unknown option ${unknown[0]}. Use --choose to type your own password.`);
    process.exit(1);
  }
  let password;
  if (args.includes("--choose")) {
    password = await readHidden("Shared password: ");
    if (password.length < MIN_CHOSEN_LENGTH) {
      console.error(`Use at least ${MIN_CHOSEN_LENGTH} characters, or run without --choose to generate one.`);
      process.exit(1);
    }
  } else {
    password = generatePassword();
    console.error(`Shared password (shown once; share it privately): ${password}\n`);
  }
  console.log(`TRAIL_PASSWORD_HASH=${await hashPassword(password)}`);
  console.log(`TRAIL_SESSION_SECRET=${newSecret()}`);
  console.error("\nKeep these out of Git. A new TRAIL_SESSION_SECRET signs everyone out.");
}
