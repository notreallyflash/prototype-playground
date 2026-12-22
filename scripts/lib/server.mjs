// Starts a production server (`next start`) with the access gate on, for the
// scripts that drive a browser: check-ui and capture-thumbnails. Each run
// makes throwaway secrets and a session, so no real password is needed and
// none is written anywhere.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { hashPassword, newSecret, SESSION_COOKIE, signSession } from "../../lib/access/core.mjs";

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");

/** Same host as `npm start`: this computer only. */
export const LOCAL_HOST = "127.0.0.1";

/**
 * TRAIL_ORIGIN is the server's own address, so the browser can sign in and
 * make changes (D-21); pass `TRAIL_ORIGIN: ""` to test without it.
 * `env` can override anything, the secrets included. The session cookie is
 * signed with the secret and hash the server really gets; `password` only
 * matches when the hash isn't overridden.
 *
 * @param {{ root: string, port: number | string, env?: Record<string, string> }} options
 * @returns {Promise<{ server: import("node:child_process").ChildProcess, url: string,
 *   cookie: { name: string, value: string, url: string }, password: string }>}
 */
export async function startGatedServer({ root, port, env = {} }) {
  const password = newSecret();
  const url = `http://${LOCAL_HOST}:${port}`;
  const effective = {
    TRAIL_PASSWORD_HASH: await hashPassword(password),
    TRAIL_SESSION_SECRET: newSecret(),
    TRAIL_ORIGIN: url,
    ...env,
  };
  const server = spawn(process.execPath, [nextBin, "start", "-H", LOCAL_HOST, "-p", String(port)], {
    cwd: root,
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, ...effective },
  });
  const session = signSession(effective.TRAIL_SESSION_SECRET ?? "", effective.TRAIL_PASSWORD_HASH ?? "");
  for (const deadline = Date.now() + 60_000; Date.now() < deadline; ) {
    if (server.exitCode !== null) throw new Error("next start exited early");
    try {
      // Any answer means it is up: without secrets every answer is a 503.
      if ((await fetch(`${url}/login`, { redirect: "manual" })).status > 0) {
        return { server, url, cookie: { name: SESSION_COOKIE, value: session, url }, password };
      }
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  server.kill();
  throw new Error(`Server did not start on ${url}`);
}
