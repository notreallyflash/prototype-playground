// Unit tests for the look Nightwire and its tuner share. npm run test:units
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { DEFAULT_LOOK, RANGES, sanitizeLook, toVars } from "../../../components/nightwire/look.mjs";
import { randomLook } from "./random.mjs";

const apart = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

describe("look", () => {
  test("the stylesheet's own values are the default look", () => {
    const file = path.join(import.meta.dirname, "../../../components/nightwire/theme.module.css");
    const found = Object.fromEntries([...fs.readFileSync(file, "utf8").matchAll(/^ {2}(--nw-[a-z-]+): (.+);$/gm)].map((m) => [m[1], m[2]]));
    assert.deepEqual(found, toVars(DEFAULT_LOOK));
  });
  test("the default look is valid as it stands", () => assert.deepEqual(sanitizeLook(DEFAULT_LOOK), DEFAULT_LOOK));
  test("sanitizing clamps, snaps and fills in", () => {
    for (const bad of [null, 5, "x", [], {}]) assert.deepEqual(sanitizeLook(bad), DEFAULT_LOOK);
    const look = sanitizeLook({ base: 999, cut: -4, tint: 0.52, glow: NaN, accent: "red", font: "toString", extra: 1 });
    assert.deepEqual(look, { ...DEFAULT_LOOK, base: 360, cut: 0, tint: 0.5 });
  });
  test("random looks are valid and keep their colours apart", () => {
    for (let i = 0; i < 2000; i++) {
      const look = randomLook({ ...DEFAULT_LOOK, font: "mono" });
      assert.deepEqual(sanitizeLook(look), look);
      assert.equal(look.font, "mono");
      assert.ok(apart(look.accent, look.alert) >= 34, JSON.stringify(look));
      assert.ok(apart(look.accent, look.second) >= 59, JSON.stringify(look));
      assert.ok(apart(look.second, look.alert) >= 34, JSON.stringify(look));
      for (const [key, { min, max }] of Object.entries(RANGES)) assert.ok(look[key] >= min && look[key] <= max);
    }
  });
});
