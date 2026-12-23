// Unit tests for request ids, in plain Node. npm run test:units
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { describe, test } from "node:test";
import { newRequestId } from "./request-id.mjs";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** What a browser gives a page on a plain-HTTP LAN address: no randomUUID. */
const insecure = () => {
  let calls = 0;
  return {
    source: { getRandomValues: (array) => (calls++, webcrypto.getRandomValues(array)) },
    calls: () => calls,
  };
};

describe("newRequestId", () => {
  test("uses crypto.randomUUID() where it exists", () => {
    const source = { randomUUID: () => "from-random-uuid", getRandomValues: () => assert.fail("not needed") };
    assert.equal(newRequestId(source), "from-random-uuid");
    assert.match(newRequestId(), UUID_V4);
  });

  test("without randomUUID, builds a version-4 UUID from getRandomValues", () => {
    const { source, calls } = insecure();
    const id = newRequestId(source);
    assert.match(id, UUID_V4);
    assert.equal(calls(), 1);
    // The server's own rule for a request id (server/validate.mjs).
    assert.match(id, /^[A-Za-z0-9-]{8,64}$/);
  });

  test("the fallback sets only the version and variant bits", () => {
    const fill = (value) => ({ getRandomValues: (array) => array.fill(value) });
    assert.equal(newRequestId(fill(0x00)), "00000000-0000-4000-8000-000000000000");
    assert.equal(newRequestId(fill(0xff)), "ffffffff-ffff-4fff-bfff-ffffffffffff");
  });

  test("the fallback never uses Math.random and doesn't repeat", () => {
    const original = Math.random;
    Math.random = () => assert.fail("Math.random must not be used for request ids");
    try {
      const { source } = insecure();
      const ids = new Set(Array.from({ length: 10_000 }, () => newRequestId(source)));
      assert.equal(ids.size, 10_000);
    } finally {
      Math.random = original;
    }
  });
});
