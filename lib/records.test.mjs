// The record reader, and every prototype's own RECORD.md: each must have the
// ten sections in order, a stage from the one lifecycle and dated iterations.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { STAGES, STAGE_MEANING, isStage, stageIndex } from "./lifecycle.mjs";
import { discoverPrototypes, prototypesDir } from "./prototype-discovery.mjs";
import { RECORD_FILE, RECORD_SECTIONS, recordProblems, recordSection, recordStage } from "./records.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const sound = (stage = "Working prototype") =>
  ["# Thing: record", ...RECORD_SECTIONS.map((title) => `## ${title}\n${title === "Stage" ? `**${stage}**\n\nSince a day.` : title === "Iterations" ? "### 2027-01-01 Began\n- Built." : "Words."}`)].join("\n\n");

test("the lifecycle has five stages in order, each with a meaning", () => {
  assert.deepEqual(STAGES, ["Research", "Concept", "In development", "Working prototype", "Deployed"]);
  for (const stage of STAGES) assert.ok(STAGE_MEANING[stage].length > 10, stage);
  assert.equal(Object.keys(STAGE_MEANING).length, STAGES.length);
  assert.equal(stageIndex("Working prototype"), 3);
  assert.equal(stageIndex("Paused"), -1);
  assert.equal(isStage("working prototype"), false);
  assert.equal(isStage(undefined), false);
});

test("a working prototype is never described as deployed", () => {
  assert.match(STAGE_MEANING["Working prototype"], /not deployed/);
});

test("a sound record has no problems and gives its stage", () => {
  assert.deepEqual(recordProblems(sound()), []);
  assert.equal(recordStage(sound()), "Working prototype");
  assert.equal(recordStage(sound("In development").replaceAll("**", "")), "In development");
  assert.equal(recordSection(sound(), "Purpose"), "Words.");
  assert.equal(recordSection(sound(), "No such section"), null);
});

test("the stage must be one of the lifecycle's, alone on the first line", () => {
  for (const stage of ["Production", "Working prototype, nearly deployed", "working prototype", "Paused", ""]) {
    const source = sound().replace("**Working prototype**", stage);
    assert.equal(recordStage(source), null, stage);
    assert.ok(recordProblems(source).some((p) => p.includes('"## Stage"')), stage);
  }
});

test("a missing, empty or misplaced section is reported by name", () => {
  for (const title of RECORD_SECTIONS) {
    const without = sound().replace(new RegExp(`## ${title}\\n[^#]*(### [^#]*)?`), "");
    assert.ok(recordProblems(without).some((p) => p.includes(`"## ${title}" is missing`)), title);
  }
  assert.ok(recordProblems(sound().replace("## Purpose\nWords.", "## Purpose\n")).some((p) => p.includes('"## Purpose" is empty')));
  const swapped = sound().replace("## Purpose", "## X").replace("## Next action", "## Purpose").replace("## X", "## Next action");
  assert.ok(recordProblems(swapped).some((p) => p.includes("in this order")));
  assert.ok(recordProblems(sound().replace("# Thing: record", "Thing")).some((p) => p.includes("title line")));
});

test("iterations are dated with real dates", () => {
  assert.ok(recordProblems(sound().replace("### 2027-01-01 Began", "Began in January.")).some((p) => p.includes("dated entry")));
  assert.ok(recordProblems(sound().replace("### 2027-01-01", "### January")).some((p) => p.includes('"January"')));
  assert.ok(recordProblems(sound().replace("### 2027-01-01", "### 2027-13-45")).some((p) => p.includes("real date")));
});

test("every prototype has a sound record", () => {
  const { prototypes, errors } = discoverPrototypes(ROOT);
  assert.deepEqual(errors, []);
  assert.ok(prototypes.length > 0);
  for (const { slug } of prototypes) {
    const file = path.join(prototypesDir(ROOT), slug, RECORD_FILE);
    assert.ok(fs.existsSync(file), `${slug} has no ${RECORD_FILE}`);
    const source = fs.readFileSync(file, "utf8");
    assert.deepEqual(recordProblems(source), [], slug);
    // Nothing runs anywhere but on its builder's computer until hosting is approved (D-05, M4).
    assert.notEqual(recordStage(source), "Deployed", `${slug} claims to be deployed`);
  }
});
