import "server-only";

// The only way into Stockroom's server code (plan §5). Route files import
// this file alone; a client import of it fails the build ("server-only"),
// and ESLint forbids importing server/*.mjs from anywhere else.
import * as handlers from "./handlers.mjs";
import { getStore } from "./store.mjs";

/** Request bodies larger than this are refused (413). */
export const MAX_BODY_BYTES = 16 * 1024;

type Result = { status: number; body: unknown };
type Input = { id?: string; body?: unknown; params?: URLSearchParams };

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "cache-control": "private, no-store" } });
const failure = (status: number, code: string, message: string) => json(status, { error: { code, message } });

/**
 * Reads a JSON body: 415 unless it is JSON, 413 over 16 KB, 400 if it doesn't
 * parse. Reads in chunks, so an oversized body is refused without buffering it.
 */
async function readJson(request: Request): Promise<{ ok: true; body: unknown } | { ok: false; response: Response }> {
  const type = request.headers.get("content-type") ?? "";
  if (!/^application\/json\s*(;|$)/i.test(type)) {
    return { ok: false, response: failure(415, "unsupported_media_type", "Send JSON (Content-Type: application/json).") };
  }
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY_BYTES) return { ok: false, response: failure(413, "too_large", "The request is too large.") };
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (request.body) {
    const reader = request.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return { ok: false, response: failure(413, "too_large", "The request is too large.") };
      }
      chunks.push(value);
    }
  }
  const text = new TextDecoder().decode(Buffer.concat(chunks));
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, response: failure(400, "invalid_json", "The request isn't valid JSON.") };
  }
}

/** Runs a handler against the shared store; unexpected errors become a bare 500. */
function run(handler: (store: ReturnType<typeof getStore>, input: Input, now: number) => Result, input: Input): Response {
  try {
    const now = Date.now();
    const result = handler(getStore(now), input, now);
    return json(result.status, result.body);
  } catch (error) {
    console.error("Stockroom API error", error);
    return failure(500, "internal", "Something went wrong. Try again.");
  }
}

/** For reads. */
export function stockroomRead(name: "listProducts" | "getProduct" | "listCategories", input: Input = {}): Response {
  return run(handlers[name] as (store: ReturnType<typeof getStore>, input: Input, now: number) => Result, input);
}

/** For writes: reads the JSON body first. */
export async function stockroomWrite(
  request: Request,
  name: "createProduct" | "updateProduct" | "recordMovement" | "createCategory" | "updateCategory" | "resetDemo",
  input: Input = {},
): Promise<Response> {
  const read = await readJson(request);
  if (!read.ok) return read.response;
  return run(handlers[name] as (store: ReturnType<typeof getStore>, input: Input, now: number) => Result, { ...input, body: read.body });
}
