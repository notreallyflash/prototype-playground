// Makes the two secrets the production gate needs (D-16):
//
//   npm run password
//
// Type the shared password (it isn't shown). Prints lines for .env.local, or
// for the host's environment settings. Nothing is written to disk.
import { hashPassword, newSecret } from "../lib/access/core.mjs";

const MIN_LENGTH = 16;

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

const password = await readHidden("Shared password: ");
if (password.length < MIN_LENGTH) {
  console.error(`Use at least ${MIN_LENGTH} characters. A long passphrase is best: the password is shared, and it is the only key.`);
  process.exit(1);
}
console.log(`TRAIL_PASSWORD_HASH=${await hashPassword(password)}`);
console.log(`TRAIL_SESSION_SECRET=${newSecret()}`);
console.error("\nKeep these out of Git. A new TRAIL_SESSION_SECRET signs everyone out.");
