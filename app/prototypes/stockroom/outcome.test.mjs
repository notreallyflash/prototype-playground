// What an answer says about a change. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { isFinal, isRecorded, isUnanswered, readAnswer } from "./outcome.mjs";

const read = (status, text, isExpected = isRecorded) => {
  const answer = readAnswer(status, text, isExpected);
  return answer.ok ? "saved" : answer.code;
};
const PRODUCT = { id: "p_001", name: "Box", version: 2, level: 5 };
const RECORDED = JSON.stringify({ data: { product: PRODUCT, movement: { id: "m_1", quantity: 5 } } });
const REFUSED = JSON.stringify({ error: { code: "insufficient_stock", message: "Only 5 on hand." } });

describe("reading an answer", () => {
  test("the server's own answers are read", () => {
    assert.equal(read(201, RECORDED), "saved");
    assert.equal(read(409, REFUSED), "insufficient_stock");
    assert.deepEqual([read(401, "Sign in to Trail first."), read(401, JSON.stringify({ error: "Sign in to Trail first." }))], ["signed_out", "signed_out"]);
  });

  test("anything cut off, malformed or from something in between says nothing, whatever its status", () => {
    const texts = ["", "<!DOCTYPE html><h1>Bad gateway</h1>", RECORDED.slice(0, -1), RECORDED.slice(0, 20), REFUSED.slice(0, -2), "null", "5", "[]", "{}", '{"data":null}', '{"data":{}}', '{"data":{"product":{"id":"p_001"}}}', '{"error":null}', '{"error":"Bad request"}', '{"error":{}}', '{"error":{"code":"insufficient_stock"}}', '{"message":"Request timeout"}'];
    for (const status of [200, 201, 204, 400, 401, 403, 404, 408, 409, 413, 429, 500, 502, 503, 504]) {
      for (const text of texts) {
        const code = read(status, text);
        assert.ok(code === "unreadable" && isUnanswered({ status, code }), `${status} ${text}`);
      }
    }
    assert.equal(read(200, REFUSED), "unreadable", "a refusal isn't a 200");
    assert.equal(read(500, RECORDED), "unreadable", "nor is something saved a 500");
  });

  test("that an earlier one was recorded is only an answer if it says which", () => {
    const already = (recorded) => read(409, JSON.stringify({ error: { code: "already_recorded", message: "Recorded.", recorded } }));
    assert.equal(already(["id-1"]), "already_recorded");
    for (const recorded of [undefined, null, [], "id-1", [5]]) assert.equal(already(recorded), "unreadable");
  });

  test("a refusal counts only with the status the server gives it", () => {
    assert.ok(isFinal({ status: 409, code: "insufficient_stock" }) && !isFinal({ status: 408, code: "insufficient_stock" }));
    assert.ok(isUnanswered({ status: 500, code: "internal" }) && isUnanswered({ status: 0, code: "network" }) && isUnanswered({ status: 409, code: "constructor" }));
    for (const code of ["signed_out", "cross_origin", "invalid_json"]) assert.ok(!isUnanswered({ status: 401, code }) && !isFinal({ status: 401, code }));
  });
});
