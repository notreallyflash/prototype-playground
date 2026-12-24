// Unit tests for search. npm run test:units
import assert from "node:assert/strict";
import { test } from "node:test";
import { markMatches, matchesSearch, notesExcerpt, searchTerms } from "./search.mjs";

const task = { id: "a", title: "Book Café Zoë", notes: "", project: "launch", priority: "low", due: null, status: "todo", createdAt: "" };
const finds = (query, over = {}) => matchesSearch({ ...task, ...over }, searchTerms(query));

test("every word must be somewhere, in any order, case or accent", () => {
  for (const query of ["", "zoe cafe", "BOOK", "#launch book", "caf"]) assert.ok(finds(query), query);
  for (const query of ["book hotel", "#infra"]) assert.ok(!finds(query), query);
  assert.ok(finds("table four", { notes: "Table for\nfour" }));
});
test("marks what was found, in the original letters", () => {
  assert.deepEqual(markMatches("Book Café Zoë", searchTerms("cafe zoe")).filter((p) => p.hit).map((p) => p.text), ["Café", "Zoë"]);
  for (const text of ["", "İstanbul straße 👍 é", "aaa"]) assert.equal(markMatches(text, searchTerms("a i é")).map((p) => p.text).join(""), text);
  assert.deepEqual(markMatches("a.b", searchTerms(".")), [{ text: "a", hit: false }, { text: ".", hit: true }, { text: "b", hit: false }]);
});
test("shows notes only when they are why it was found", () => {
  const notes = `${"lorem ipsum ".repeat(20)}needle ${"dolor sit ".repeat(20)}`;
  const excerpt = notesExcerpt({ ...task, notes }, searchTerms("needle"));
  assert.match(excerpt, /^….*needle.*…$/);
  assert.ok(excerpt.length <= 92);
  assert.equal(notesExcerpt({ ...task, notes: "book" }, searchTerms("book")), null);
  assert.equal(notesExcerpt({ ...task, notes: "x".repeat(300) + "needle" }, searchTerms("needle")).includes("needle"), true);
});
