// Unit tests for the code Motion Tuner hands over. npm run test:units
import assert from "node:assert/strict";
import { test } from "node:test";
import { cssFor, scriptFor, tailwindFor, USES, valuesFor } from "./snippets.mjs";

const settings = { duration: 420, curve: [0.175, 0.885, 0.32, 1.275] };
const EASING = "cubic-bezier(0.175, 0.885, 0.32, 1.275)";

test("every place gets the exact easing and duration, and respects reduced motion", () => {
  for (const { id } of USES) {
    const css = cssFor(id, settings);
    assert.ok(css.includes(`420ms ${EASING}`), id);
    assert.match(css, /prefers-reduced-motion: reduce/, id);
    assert.equal(css.split("{").length, css.split("}").length, `${id}: braces match`);
  }
});
test("the values on their own are ready to paste", () => {
  assert.deepEqual(valuesFor(settings).map((value) => value.code), [EASING, "420ms", `transition: transform 420ms ${EASING};`]);
});
test("JavaScript and Tailwind carry the same values", () => {
  assert.ok(scriptFor(settings).includes("duration: lessMotion ? 0 : 420,") && scriptFor(settings).includes(`easing: "${EASING}"`));
  assert.ok(tailwindFor(settings).includes(`--ease-custom: ${EASING};`) && tailwindFor(settings).includes("duration-420 ease-custom"));
});
