// @ts-check
// Request ids for movements. Pure: the source of randomness is passed in.

/**
 * A random version-4 UUID for one attempt at recording a movement.
 *
 * `crypto.randomUUID()` exists only in secure contexts: HTTPS and localhost.
 * On a plain-HTTP LAN address (`npm run start:lan`, a phone on a trusted
 * network) it is undefined, and recording threw before any request was sent.
 * `crypto.getRandomValues()` works in every context, so the fallback builds
 * the same kind of id from 16 of its bytes (122 random bits, RFC 9562).
 * Never `Math.random()`: an id that can repeat would make the server replay
 * someone else's movement instead of recording this one.
 *
 * @param {{ randomUUID?: () => string, getRandomValues: (array: Uint8Array) => Uint8Array }} [source]
 * @returns {string}  36 characters, matching the server's `[A-Za-z0-9-]{8,64}`
 */
export function newRequestId(source = globalThis.crypto) {
  if (typeof source.randomUUID === "function") return source.randomUUID();
  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC variant
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
