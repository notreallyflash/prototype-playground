// Unit tests for the look Nightwire and its tuner share. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { CORNER_RANGE, DEFAULT_LOOK, PARTS, RANGES, clipPath, sanitizeLook, toVars } from "../../../components/nightwire/look.mjs";
import { randomLook } from "./random.mjs";

const apart = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

describe("look", () => {
  test("the default look is valid as it stands", () => assert.deepEqual(sanitizeLook(DEFAULT_LOOK), DEFAULT_LOOK));
  test("sanitizing clamps, snaps and fills in", () => {
    for (const bad of [null, 5, "x", [], {}]) assert.deepEqual(sanitizeLook(bad), DEFAULT_LOOK);
    const look = sanitizeLook({ base: 999, tint: 0.52, glow: NaN, accent: "red", font: "toString", extra: 1 });
    assert.deepEqual(look, { ...DEFAULT_LOOK, base: 360, tint: 0.5 });
  });
  test("components are repaired one value at a time", () => {
    const { parts } = sanitizeLook({ parts: { button: { shape: "hexagon", corner: 99, size: "x" }, row: { shape: "triangle", size: 1 }, check: { shape: "triangle" }, chip: null } });
    assert.deepEqual(parts.button, { ...DEFAULT_LOOK.parts.button, shape: "hexagon", corner: CORNER_RANGE.max });
    // A triangle has no room for a row's text.
    assert.deepEqual(parts.row, { ...DEFAULT_LOOK.parts.row, size: PARTS.row.size.min });
    assert.equal(parts.check.shape, "triangle");
    assert.deepEqual(parts.chip, DEFAULT_LOOK.parts.chip);
  });
  test("every component stays big enough to press", () => {
    for (const id of ["row", "button", "field", "chip", "option"]) assert.ok(PARTS[id].size.min >= 44, id);
  });
  test("shapes become clip paths and radii", () => {
    assert.equal(clipPath("rounded", 8), "none");
    assert.equal(clipPath("triangle", 8), "polygon(50% 0, 100% 100%, 0 100%)");
    const vars = toVars(sanitizeLook({ parts: { block: { shape: "bevelled", corner: 24, size: 8 }, chip: { shape: "round" } } }));
    // A corner never passes the middle of a small component.
    assert.match(vars["--nw-block-clip"], /min\(4px, 50%\)/);
    assert.equal(vars["--nw-chip-radius"], "999px");
    assert.ok(Object.values(vars).every((value) => !/NaN|undefined/.test(value)));
  });
  test("random looks are valid and keep their colours apart", () => {
    for (let i = 0; i < 2000; i++) {
      const look = randomLook({ ...DEFAULT_LOOK, font: "mono" });
      assert.deepEqual(sanitizeLook(look), look);
      assert.equal(look.font, "mono");
      assert.ok(apart(look.accent, look.alert) >= 34, JSON.stringify(look));
      assert.ok(apart(look.accent, look.second) >= 59, JSON.stringify(look));
      assert.ok(apart(look.second, look.alert) >= 34, JSON.stringify(look));
      for (const [id, { shapes }] of Object.entries(PARTS)) assert.ok(shapes.includes(look.parts[id].shape));
      for (const [key, { min, max }] of Object.entries(RANGES)) assert.ok(look[key] >= min && look[key] <= max);
    }
  });
});
