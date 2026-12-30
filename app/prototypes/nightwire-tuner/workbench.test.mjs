// Unit tests for the workbench: levels of style, CSS and undo. npm run test:units
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DEFAULT_LOOK } from "../../../components/nightwire/look.mjs";
import { toCss } from "./css.mjs";
import { DEFAULT_DOC, EMPTY_DESIGN, clearLevel, countAt, guessStart, read, sameDoc, sanitizeDesign, sanitizeSaved, shareOverrides, startFrom, write } from "./design.mjs";
import { ELEMENTS } from "./elements.mjs";
import { MERGE_MS, NO_HISTORY, record, redo, undo } from "./history.mjs";

const save = { part: "button", variant: "button.solid", element: "button.save" };
const remove = { part: "button", variant: "button.danger", element: "button.delete" };

describe("levels", () => {
  test("a component's change reaches every element, an override only its own", () => {
    let doc = write(DEFAULT_DOC, save, "all", { padX: 30 });
    assert.equal(read(doc, remove, "one", "padX").value, 30);
    doc = write(doc, save, "one", { padX: 8 });
    assert.deepEqual(read(doc, save, "one", "padX"), { value: 8, set: true, inner: null });
    assert.deepEqual(read(doc, save, "all", "padX"), { value: 30, set: true, inner: "one" });
    assert.deepEqual(read(doc, remove, "one", "padX"), { value: 30, set: false, inner: null });
  });
  test("shared shapes go to the look Nightwire reads, overrides don't", () => {
    const shared = write(DEFAULT_DOC, save, "all", { shape: "hexagon", size: 60 });
    assert.equal(shared.look.parts.button.shape, "hexagon");
    assert.deepEqual(shared.design, EMPTY_DESIGN);
    const own = write(DEFAULT_DOC, save, "one", { shape: "round" });
    assert.deepEqual(own.look, DEFAULT_LOOK);
    assert.equal(own.design.one["button.save"].shape, "round");
  });
  test("a shared colour stays with its variant, so Delete never turns solid", () => {
    const doc = write(DEFAULT_DOC, save, "all", { fill: "medium" });
    assert.equal(read(doc, save, "all", "fill").value, "medium");
    assert.notEqual(read(doc, remove, "all", "fill").value, "medium");
    assert.deepEqual(doc.design.all, {});
  });
  test("taking a value back, one or all, leaves nothing behind", () => {
    const doc = write(DEFAULT_DOC, save, "one", { padX: 8, caps: true });
    assert.equal(countAt(doc, save, "one"), 2);
    assert.ok(sameDoc(write(doc, save, "one", { padX: undefined, caps: undefined }), DEFAULT_DOC));
    assert.ok(sameDoc(clearLevel(doc, save, "one"), DEFAULT_DOC));
    const shared = write(DEFAULT_DOC, save, "all", { shape: "round", padX: 9 });
    assert.equal(countAt(shared, save, "all"), 2);
    assert.ok(sameDoc(clearLevel(shared, save, "all"), DEFAULT_DOC));
  });
  test("resetting a component goes back to the look it started from, not to Nightwire's own", () => {
    const round = { ...DEFAULT_LOOK, parts: { ...DEFAULT_LOOK.parts, button: { shape: "round", corner: 10, size: 52 } } };
    const preset = startFrom(round);
    assert.equal(countAt(preset, save, "all"), 0, "a preset alone is not a change");
    const changed = write(preset, save, "all", { shape: "arrow", size: 60 });
    assert.equal(countAt(changed, save, "all"), 2);
    assert.deepEqual(clearLevel(changed, save, "all").look, round);
    assert.equal(write(changed, save, "all", { shape: undefined }).look.parts.button.shape, "round");
    assert.equal(countAt(clearLevel(changed, save, "all"), save, "all"), 0);
  });
  test("a look stored without its start is recognised by everything but its components", () => {
    const ice = { ...DEFAULT_LOOK, accent: 205, font: "sans", parts: { ...DEFAULT_LOOK.parts, button: { shape: "round", corner: 10, size: 52 } } };
    const presets = [{ look: DEFAULT_LOOK }, { look: ice }];
    assert.equal(guessStart(ice, presets), ice);
    assert.equal(guessStart({ ...ice, parts: DEFAULT_LOOK.parts }, presets), ice, "a component was changed");
    assert.equal(guessStart({ ...ice, accent: 20 }, presets), DEFAULT_LOOK, "one of its colours was");
  });
  test("sharing an override gives it to the component and removes it from the element", () => {
    let doc = write(DEFAULT_DOC, save, "variant", { padX: 40 });
    doc = shareOverrides(write(doc, save, "one", { shape: "cut", padX: 9, fill: "#112233" }), save);
    assert.deepEqual(doc.design.one, {});
    assert.equal(doc.look.parts.button.shape, "cut");
    assert.equal(read(doc, save, "one", "padX").value, 9);
    assert.equal(read(doc, remove, "one", "padX").value, 9);
    assert.equal(doc.design.variant["button.solid"].fill, "#112233");
  });
});

describe("stored values", () => {
  test("anything stale, unknown or unsafe is dropped", () => {
    for (const bad of [null, 5, "x", [], {}]) assert.deepEqual(sanitizeDesign(bad), EMPTY_DESIGN);
    const design = sanitizeDesign({
      all: { button: { padX: 999, fill: "red;}", shape: "round", nope: 1 }, block: { fontSize: 20 }, __proto__: { padX: 1 } },
      variant: { "button.nope": { padX: 4 } },
      one: { "button.save": { fill: "#a1b2c3", text: "toString", weight: 600 }, "block.high": { glow: 4 } },
    });
    assert.deepEqual(design, { all: { button: { padX: 48 } }, variant: {}, one: { "button.save": { fill: "#a1b2c3" } } });
  });
  test("saved looks are repaired, named once and limited", () => {
    const saved = sanitizeSaved([{ name: "  My   look " }, { name: "My look", doc: { look: { base: 5 } } }, { name: "" }, 4]);
    assert.deepEqual(saved.map(({ name }) => name), ["My look"]);
    assert.equal(sanitizeSaved(Array.from({ length: 40 }, (_, i) => ({ name: `n${i}` }))).length, 12);
  });
});

describe("css", () => {
  test("an untouched design adds none", () => assert.equal(toCss(DEFAULT_DOC), ""));
  test("nearer levels weigh more, and an export leaves samples out", () => {
    let doc = write(DEFAULT_DOC, save, "all", { padX: 30 });
    doc = write(doc, save, "variant", { padX: 31 });
    doc = write(doc, save, "one", { padX: 32 });
    const css = toCss(doc, { prefix: ".x" });
    assert.match(css, /^\.x\.x :where\(\[data-part="button"\]\)/);
    assert.match(css, /^\.x\.x\.x :where/m);
    assert.match(css, /^\.x\.x\.x\.x :where\(\[data-zone="actions"\]/m);
    assert.doesNotMatch(toCss(doc, { elements: false }), /data-zone/);
  });
  test("every property a component has reaches its CSS", () => {
    const style = { shape: "round", corner: 9, size: 50, minWidth: 100, fontSize: 18, tracking: 1, padX: 9, gap: 9, lineWidth: 3, glow: 9, shadow: 9, fill: "medium", text: "ink", line: "#123456", font: "mono", weight: 700, caps: true };
    for (const { id, part, variant } of ELEMENTS) {
      if (variant) continue;
      const target = { part, variant: null, element: id };
      for (const [prop, value] of Object.entries(style)) {
        const doc = write(DEFAULT_DOC, target, "one", { [prop]: value });
        assert.equal(toCss(doc) !== "", doc.design.one[id] !== undefined, `${id} ${prop}`);
      }
    }
  });
});

describe("history", () => {
  const docs = [10, 20, 30].map((padX) => write(DEFAULT_DOC, save, "one", { padX }));
  test("a drag is one step, a pause or another property starts a new one", () => {
    let history = record(NO_HISTORY, DEFAULT_DOC, "Padding", "padX", 0);
    history = record(history, docs[0], "Padding", "padX", MERGE_MS - 1);
    assert.equal(history.past.length, 1);
    assert.equal(history.past[0].doc, DEFAULT_DOC);
    assert.equal(record(history, docs[1], "Gap", "gap", MERGE_MS).past.length, 2);
    assert.equal(record(history, docs[1], "Padding", "padX", MERGE_MS * 3).past.length, 2);
  });
  test("undo and redo walk the same documents, and a new change drops redo", () => {
    let history = record(NO_HISTORY, DEFAULT_DOC, "a", null, 0);
    history = record(history, docs[0], "b", null, 1);
    const back = undo(history, docs[1]);
    assert.equal(back.doc, docs[0]);
    const start = undo(back.history, back.doc);
    assert.equal(start.doc, DEFAULT_DOC);
    assert.equal(undo(start.history, start.doc), null);
    const again = redo(start.history, start.doc);
    assert.equal(again.doc, docs[0]);
    assert.equal(redo(again.history, again.doc).doc, docs[1]);
    assert.equal(record(again.history, again.doc, "c", null, 2).future.length, 0);
  });
  test("a change right after undo is its own step", () => {
    let history = record(NO_HISTORY, DEFAULT_DOC, "a", "k", 0);
    history = record(history, docs[0], "b", "j", 1);
    const back = undo(history, docs[1]);
    assert.equal(record(back.history, back.doc, "a", "k", 2).past.length, 2);
  });
});
