// node --test lib/markdown.test.mjs   (part of npm run test:tools)
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { headingIds, inlineText, parseInline, parseMarkdown } from "./markdown.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const text = (value) => ({ type: "text", text: value });

test("headings, with their level and trailing hashes removed", () => {
  assert.deepEqual(parseMarkdown("# One\n\n### Three ###"), [
    { type: "heading", level: 1, content: [text("One")] },
    { type: "heading", level: 3, content: [text("Three")] },
  ]);
  // No space after the hashes: not a heading.
  assert.equal(parseMarkdown("#hashtag")[0].type, "paragraph");
});

test("a paragraph's lines are joined, and a blank line ends it", () => {
  assert.deepEqual(parseMarkdown("one\ntwo\n\nthree"), [
    { type: "paragraph", content: [text("one two")] },
    { type: "paragraph", content: [text("three")] },
  ]);
});

test("inline code, bold, emphasis and web links", () => {
  assert.deepEqual(parseInline("Use `npm run dev`, **never** *that* [one](https://example.com/a)."), [
    text("Use "),
    { type: "code", text: "npm run dev" },
    text(", "),
    { type: "strong", children: [text("never")] },
    text(" "),
    { type: "em", children: [text("that")] },
    text(" "),
    { type: "link", href: "https://example.com/a", children: [text("one")] },
    text("."),
  ]);
});

test("code is never looked inside, and bold can hold code", () => {
  assert.deepEqual(parseInline("`**not bold**`"), [{ type: "code", text: "**not bold**" }]);
  assert.deepEqual(parseInline("**`page.tsx`**: thin"), [
    { type: "strong", children: [{ type: "code", text: "page.tsx" }] },
    text(": thin"),
  ]);
  assert.deepEqual(parseInline("``a ` b``"), [{ type: "code", text: "a ` b" }]);
});

test("stars and underscores in ordinary text stay as written", () => {
  for (const plain of ["2 * 3 * 4", "HOW_IT_WORKS.md and metadata_json", "a * b", "5*6*7", "unclosed **bold", "one `tick"]) {
    assert.deepEqual(parseInline(plain), [text(plain)], plain);
  }
});

test("only http and https links become links; others keep their text", () => {
  for (const href of ["javascript:alert(1)", "data:text/html,x", "../README.md", "/prototypes/x", "//evil.example", "mailto:a@b.c"]) {
    assert.deepEqual(parseInline(`[label](${href})`), [text("label")], href);
  }
  assert.equal(parseInline("[x](HTTPS://example.com)")[0].type, "link");
});

test("HTML in a document is text, never markup", () => {
  const blocks = parseMarkdown('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">');
  assert.deepEqual(
    blocks.map((block) => [block.type, inlineText(block.content)]),
    [
      ["paragraph", "<script>alert(1)</script>"],
      ["paragraph", '<img src=x onerror="alert(1)">'],
    ],
  );
});

test("fenced code keeps every character, including Markdown and blank lines", () => {
  const source = "```\nUser ──► [panel]\n\n  # not a heading\n  - not a list | not a table\n```\nafter";
  assert.deepEqual(parseMarkdown(source), [
    { type: "code", language: null, text: "User ──► [panel]\n\n  # not a heading\n  - not a list | not a table" },
    { type: "paragraph", content: [text("after")] },
  ]);
  assert.equal(parseMarkdown("```ts\nconst a = 1;\n```")[0].language, "ts");
  // An unclosed block runs to the end of the document, not into an error.
  assert.deepEqual(parseMarkdown("```\nleft open"), [{ type: "code", language: null, text: "left open" }]);
});

test("lists nest by indentation, and an indented line continues its item", () => {
  const [list, ...rest] = parseMarkdown("- one\n  continued\n  - inner a\n  - inner b\n    - deepest\n- two\n\nafter");
  assert.equal(rest.length, 1);
  assert.equal(list.ordered, false);
  assert.deepEqual(list.items.map((item) => inlineText(item.content)), ["one continued", "two"]);
  const [inner] = list.items[0].children;
  assert.deepEqual(inner.items.map((item) => inlineText(item.content)), ["inner a", "inner b"]);
  assert.deepEqual(inner.items[1].children[0].items.map((item) => inlineText(item.content)), ["deepest"]);
  assert.deepEqual(list.items[1].children, []);
});

test("numbered lists are ordered", () => {
  const [list] = parseMarkdown("1. first\n2. second");
  assert.equal(list.ordered, true);
  assert.equal(list.items.length, 2);
});

test("tables: header, rows of the header's width, bars inside code kept", () => {
  const [table] = parseMarkdown("| Method | Path | Notes |\n|---|---|---|\n| `GET` | `/a` | `x | y` or a \\| b |\n| POST | /b |\n| a | b | c | extra |");
  assert.equal(table.type, "table");
  assert.deepEqual(table.header.map(inlineText), ["Method", "Path", "Notes"]);
  assert.deepEqual(table.rows.map((row) => row.map(inlineText)), [
    ["GET", "/a", "x | y or a | b"],
    ["POST", "/b", ""],
    ["a", "b", "c"],
  ]);
  // A line of bars with no rule under it is a paragraph.
  assert.equal(parseMarkdown("| not | a table |")[0].type, "paragraph");
});

test("heading ids are readable and unique", () => {
  const blocks = parseMarkdown("# Motion Tuner — How It Works\n## API\n## API\n## `code` & more\n## ???");
  assert.deepEqual([...headingIds(blocks).values()], ["motion-tuner-how-it-works", "api", "api-2", "code-more", "section"]);
});

test("Windows line endings and tabs are handled", () => {
  const [heading, list] = parseMarkdown("# Title\r\n\r\n- a\r\n\t- b\r\n");
  assert.equal(inlineText(heading.content), "Title");
  assert.equal(list.items[0].children[0].items.length, 1);
});

test("every prototype's HOW_IT_WORKS.md reads without losing text", () => {
  const dir = path.join(ROOT, "app", "prototypes");
  const slugs = fs.readdirSync(dir).filter((name) => fs.existsSync(path.join(dir, name, "HOW_IT_WORKS.md")));
  assert.ok(slugs.length >= 2, "expected the prototypes' documents");
  const allText = (blocks) =>
    blocks
      .map((block) => {
        if (block.type === "code") return block.text;
        if (block.type === "table") return [block.header, ...block.rows].flat().map(inlineText).join(" ");
        if (block.type === "list") return block.items.map((item) => `${inlineText(item.content)} ${allText(item.children)}`).join(" ");
        return inlineText(block.content);
      })
      .join(" ");
  for (const slug of slugs) {
    const source = fs.readFileSync(path.join(dir, slug, "HOW_IT_WORKS.md"), "utf8");
    const blocks = parseMarkdown(source);
    assert.equal(blocks[0].type, "heading", `${slug}: starts with its title`);
    assert.ok(blocks.some((block) => block.type === "heading" && inlineText(block.content) === "What It Does"), `${slug}: What It Does`);
    // Every character of the source survives, in order (spaces, formatting
    // marks and table rules aside).
    const bare = (value) => value.replace(/[`*|#>\\\-\s]/g, "");
    assert.equal(bare(allText(blocks)), bare(source), slug);
  }
});
