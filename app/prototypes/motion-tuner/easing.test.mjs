// Unit tests for Motion Tuner's logic, in plain Node. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DEFAULT_SETTINGS, DURATION_RANGE, PRESET_GROUPS, X_RANGE, Y_RANGE } from "./data.mjs";
import { curveName, describeCurve, describeDifference, describeDuration, findPreset, nudgeSize, parseNumber, parseWhole, progressAt, randomSettings, refine, sanitizeCurve, sanitizeSaved, sanitizeSettings, setCurvePoint, setHandle, snap, toCssEasing } from "./easing.mjs";

const presets = PRESET_GROUPS.flatMap((group) => group.presets);

describe("values", () => {
  test("dragging snaps to 0.01, typing keeps 0.001, both clamp", () => {
    assert.equal(snap(0.3049, X_RANGE), 0.3);
    assert.equal(refine(0.3049, X_RANGE), 0.305);
    assert.equal(refine(7, X_RANGE), 1);
    assert.equal(refine(-7, Y_RANGE), -0.5);
    assert.ok(Object.is(refine(-0.0001, Y_RANGE), 0), "no negative zero");
  });
  test("parseNumber accepts finished numbers only", () => {
    assert.deepEqual(["0.25", " -.5 ", "0,4", "−0.2", "1."].map(parseNumber), [0.25, -0.5, 0.4, -0.2, 1]);
    for (const bad of ["", "-", ".", "0.2x", "1e3", "NaN", "Infinity"]) assert.equal(parseNumber(bad), null, bad);
  });
  test("a curve value takes a comma or a point as its decimal", () => {
    assert.deepEqual(["0,25", "0.25", "-0,2", "−0.2", "1,200"].map(parseNumber), [0.25, 0.25, -0.2, -0.2, 1.2]);
    assert.equal(toCssEasing([parseNumber("0,25"), 1, 0.5, 1]), "cubic-bezier(0.25, 1, 0.5, 1)");
  });
  test("a duration takes commas between thousands only", () => {
    const typed = (text) => {
      const value = parseWhole(text);
      return value === null ? null : refine(value, DURATION_RANGE);
    };
    for (const [text, ms] of [["1200", 1200], ["1,200", 1200], ["+1,200", 1200], [" 3,000 ", 3000], ["250.5", 251], ["250.", 250], ["50", 100], ["-5", 100], ["12,000", 3000]]) assert.equal(typed(text), ms, text);
    for (const bad of ["1,20", "1,2", "1,", ",200", "0,500", "12,00", "1,2000", "1,,200", "150,5", "1.200", "1.200.000", "1.200,5", "1 200", "1e3", "abc", "-", ""]) assert.equal(typed(bad), null, bad);
  });
  test("arrow keys: 0.01, Shift 0.1, Alt 0.001; durations 10, 100, 1", () => {
    const sizes = (range) => [{}, { shiftKey: true }, { altKey: true }].map((keys) => Number(nudgeSize(range, keys).toFixed(3)));
    assert.deepEqual(sizes(X_RANGE), [0.01, 0.1, 0.001]);
    assert.deepEqual(sizes(DURATION_RANGE), [10, 100, 1]);
  });
});

describe("curves", () => {
  test("a handle moves its own two values, x within 0–1 and y within the graph", () => {
    assert.deepEqual(setHandle([0, 0, 1, 1], 0, -1, 2), [0, 1.5, 1, 1]);
    assert.deepEqual(setHandle([0, 0, 1, 1], 1, 0.4, -3), [0, 0, 0.4, -0.5]);
    assert.deepEqual(setCurvePoint([0, 0, 1, 1], 2, 0.1234), [0, 0, 0.123, 1]);
  });
  test("CSS keeps three decimals and no trailing zeros", () => {
    assert.equal(toCssEasing([0.175, 0.885, 0.32, 1.275]), "cubic-bezier(0.175, 0.885, 0.32, 1.275)");
    assert.equal(toCssEasing([0.1, 0, 1, -0.5]), "cubic-bezier(0.1, 0, 1, -0.5)");
  });
  test("every preset is unique, survives being stored and is found again", () => {
    assert.equal(new Set(presets.map((p) => p.id)).size, presets.length);
    for (const preset of presets) {
      assert.deepEqual(sanitizeCurve(preset.curve), preset.curve);
      assert.equal(findPreset(preset.curve)?.id, preset.id);
    }
    assert.equal(findPreset([0.251, 1, 0.5, 1]), undefined);
  });
  test("random curves never overshoot", () => {
    for (let i = 0; i < 500; i++) assert.ok(randomSettings().curve.every((n) => n >= 0 && n <= 1));
  });
});

describe("two curves", () => {
  test("the difference is given where it is largest, not always halfway", () => {
    assert.equal(describeDifference([0, 0, 1, 1], [0.32, 0, 0.67, 0]), "After 50% of the time, solid is 50% there and dashed is 13%.");
    assert.match(describeDifference([0, 0, 1, 1], [0, 0, 1, 1]), /^Both are the same/);
  });
  test("a saved curve is called by its name, and a preset keeps its own", () => {
    const saved = [{ id: 3, duration: 200, curve: [0.1, 0.2, 0.3, 0.4] }];
    assert.equal(curveName([0.1, 0.2, 0.3, 0.4], saved), "Curve 3");
    assert.equal(curveName([0.1, 0.2, 0.3, 0.5], saved), "Your curve");
    assert.equal(curveName([0, 0, 1, 1], saved), "Steady (Linear)");
  });
});

describe("stored values", () => {
  test("saved curves: whole ones are kept, the rest dropped", () => {
    const good = { id: 1, duration: 300, curve: [0.1, 0.2, 0.3, 0.4] };
    assert.deepEqual(sanitizeSaved([good, null, 5, { ...good }, { ...good, id: 2, curve: [1] }, { ...good, id: 0 }, { ...good, id: 4, duration: "x" }]), [good]);
    for (const bad of [null, {}, "x"]) assert.deepEqual(sanitizeSaved(bad), []);
    assert.equal(sanitizeSaved(Array.from({ length: 40 }, (_, i) => ({ ...good, id: i + 1 }))).length, 12);
  });
  test("anything malformed falls back", () => {
    for (const bad of [null, 5, {}, { duration: 1 }, { duration: "1", curve: [0, 0, 1, 1] }, { duration: 1, curve: [0, 0, 1] }, { duration: 1, curve: [0, null, 1, 1] }])
      assert.deepEqual(sanitizeSettings(bad), DEFAULT_SETTINGS);
    for (const bad of [null, "x", [1, 2, 3], [0, 0, 1, "1"]]) assert.equal(sanitizeCurve(bad), null);
  });
  test("settings saved by the first version still load", () => {
    const old = { duration: 650, curve: [0.16, 1, 0.3, 1] };
    assert.deepEqual(sanitizeSettings(old), old);
  });
  test("out-of-range values are clamped", () => {
    assert.deepEqual(sanitizeSettings({ duration: 99999, curve: [-1, -9, 2, 9] }), { duration: 3000, curve: [0, -0.5, 1, 1.5] });
  });
});

describe("in plain words", () => {
  const words = (id) => describeCurve(presets.find((preset) => preset.id === id).curve);
  test("progressAt solves the curve for time", () => {
    assert.ok(Math.abs(progressAt([0, 0, 1, 1], 0.3) - 0.3) < 1e-6);
    // CSS `ease` at half its time, a well-known value.
    assert.ok(Math.abs(progressAt([0.25, 0.1, 0.25, 1], 0.5) - 0.8024) < 0.001);
  });
  test("each group of presets is described by its job", () => {
    assert.equal(words("linear"), "The same speed all the way.");
    for (const id of ["ease", "ease-out", "out-cubic", "out-quart", "out-expo"]) assert.equal(words(id), "Starts fast, then settles.", id);
    for (const id of ["ease-in", "in-cubic", "in-quart", "in-expo"]) assert.equal(words(id), "Starts slowly, then rushes off.", id);
    for (const id of ["ease-in-out", "in-out-sine", "in-out-cubic", "in-out-quart"]) assert.equal(words(id), "Starts gently and stops gently.", id);
  });
  test("leaving the ends is said, on the side where it happens", () => {
    assert.match(words("out-back"), /^Starts fast.* Goes past the end and comes back\.$/);
    assert.match(words("in-back"), /Pulls back first\.$/);
    assert.match(words("in-out-back"), /Pulls back first\. Goes past the end/);
  });
  test("every duration has advice", () => {
    for (const ms of [100, 200, 400, 800, 3000]) assert.match(describeDuration(ms), /\.$/);
    assert.match(describeDuration(200), /pointing/);
  });
});
