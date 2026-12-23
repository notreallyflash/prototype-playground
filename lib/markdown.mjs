// A small Markdown reader for HOW_IT_WORKS.md, so a prototype's
// documentation can be shown in the app without a dependency. It returns
// plain data (blocks and inline parts), never HTML: components/prototype-doc
// turns that into elements, so nothing in a document can become markup.
//
// It covers what CLAUDE.md asks those files to contain: headings,
// paragraphs, nested lists, fenced code (the ASCII diagrams and file trees),
// tables, `code`, **bold**, *emphasis* and links. Anything else is shown as
// the text it is. Types: markdown.d.mts.

const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const FENCE = /^\s*(`{3,}|~{3,})\s*([\w-]*)\s*$/;
const LIST_ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;

/** Only web links become links. Relative paths point into the repository, which the reader may not have. */
const isWebLink = (href) => /^https?:\/\/[^\s<>"]+$/i.test(href);

/**
 * `code`, **bold**, *emphasis* and [text](https://…). Code is never looked
 * inside; bold and emphasis can hold code and each other.
 * @param {string} text
 * @returns {import("./markdown.d.mts").Inline[]}
 */
export function parseInline(text) {
  /** @type {import("./markdown.d.mts").Inline[]} */
  const parts = [];
  let plain = "";
  const flush = () => {
    if (plain) parts.push({ type: "text", text: plain });
    plain = "";
  };
  let i = 0;
  while (i < text.length) {
    const rest = text.slice(i);
    const code = /^(`+)([^]*?[^`])\1(?!`)/.exec(rest);
    if (code) {
      flush();
      parts.push({ type: "code", text: code[2].trim() });
      i += code[0].length;
      continue;
    }
    const strong = /^\*\*(?=\S)([^]*?\S)\*\*/.exec(rest);
    if (strong) {
      flush();
      parts.push({ type: "strong", children: parseInline(strong[1]) });
      i += strong[0].length;
      continue;
    }
    // Emphasis needs a letter or digit just inside each star, so "2 * 3 * 4"
    // and a lone "*" stay as written.
    const em = /^\*(?=[^\s*])([^*]*?[^\s*])\*(?![*\w])/.exec(rest);
    if (em && (i === 0 || !/\w/.test(text[i - 1]))) {
      flush();
      parts.push({ type: "em", children: parseInline(em[1]) });
      i += em[0].length;
      continue;
    }
    // The address may hold one level of brackets, as in "…/Curve_(a)".
    const link = /^\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/.exec(rest);
    if (link) {
      flush();
      if (isWebLink(link[2])) parts.push({ type: "link", href: link[2], children: parseInline(link[1]) });
      else parts.push(...parseInline(link[1]));
      i += link[0].length;
      continue;
    }
    if (rest.startsWith("\\") && /^\\[\\`*_[\]|#]/.test(rest)) {
      plain += rest[1];
      i += 2;
      continue;
    }
    plain += text[i];
    i += 1;
  }
  flush();
  return parts;
}

/** Splits a table row on "|", leaving the bars inside `code` and "\|" alone. */
function splitRow(line) {
  const cells = [];
  let cell = "";
  let ticks = 0;
  const body = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (char === "\\" && body[i + 1] === "|") {
      cell += "|";
      i += 1;
    } else if (char === "`") {
      ticks += 1;
      cell += char;
    } else if (char === "|" && ticks % 2 === 0) {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += char;
    }
  }
  cells.push(cell.trim());
  return cells;
}

/**
 * Nests list items by how far they are indented. Each entry of `items` is
 * { indent, ordered, text }, in document order.
 */
function buildList(items, from, indent) {
  /** @type {import("./markdown.d.mts").ListBlock} */
  const list = { type: "list", ordered: items[from].ordered, items: [] };
  let i = from;
  while (i < items.length && items[i].indent >= indent) {
    if (items[i].indent > indent) {
      // Deeper than this list: it belongs to the item before it.
      const nested = buildList(items, i, items[i].indent);
      list.items.at(-1).children.push(nested.list);
      i = nested.next;
    } else {
      list.items.push({ content: parseInline(items[i].text), children: [] });
      i += 1;
    }
  }
  return { list, next: i };
}

/**
 * @param {string} source
 * @returns {import("./markdown.d.mts").Block[]}
 */
export function parseMarkdown(source) {
  const lines = String(source).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
  /** @type {import("./markdown.d.mts").Block[]} */
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      i += 1;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      const close = new RegExp(`^\\s*${fence[1][0]}{${fence[1].length},}\\s*$`);
      const body = [];
      i += 1;
      while (i < lines.length && !close.test(lines[i])) body.push(lines[i++]);
      i += 1; // the closing fence, or the end of an unclosed block
      blocks.push({ type: "code", language: fence[2] || null, text: body.join("\n") });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, content: parseInline(heading[2]) });
      i += 1;
      continue;
    }

    if (TABLE_ROW.test(line) && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1])) {
      const header = splitRow(line);
      const rows = [];
      i += 2;
      while (i < lines.length && TABLE_ROW.test(lines[i])) {
        const cells = splitRow(lines[i++]);
        // Every row has the header's width: short rows are padded, extra cells dropped.
        rows.push(header.map((_, column) => parseInline(cells[column] ?? "")));
      }
      blocks.push({ type: "table", header: header.map(parseInline), rows });
      continue;
    }

    if (LIST_ITEM.test(line)) {
      const items = [];
      while (i < lines.length) {
        const item = LIST_ITEM.exec(lines[i]);
        if (item) {
          items.push({ indent: item[1].length, ordered: /\d/.test(item[2]), text: item[3] });
        } else if (lines[i].trim() !== "" && /^\s+/.test(lines[i]) && !FENCE.test(lines[i])) {
          // An indented line continues the item above it.
          items.at(-1).text += ` ${lines[i].trim()}`;
        } else {
          break;
        }
        i += 1;
      }
      // The first item sets the list's margin, so a list that starts indented still nests correctly.
      const base = Math.min(...items.map((item) => item.indent));
      blocks.push(buildList(items.map((item) => ({ ...item, indent: item.indent - base })), 0, 0).list);
      continue;
    }

    const paragraph = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !FENCE.test(lines[i]) &&
      !HEADING.test(lines[i]) &&
      !LIST_ITEM.test(lines[i]) &&
      !(TABLE_ROW.test(lines[i]) && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1]))
    ) {
      paragraph.push(lines[i++].trim().replace(/^>\s?/, ""));
    }
    blocks.push({ type: "paragraph", content: parseInline(paragraph.join(" ")) });
  }
  return blocks;
}

/** The text of inline parts, without formatting: for titles and ids. */
export function inlineText(parts) {
  return parts.map((part) => ("text" in part ? part.text : inlineText(part.children))).join("");
}

/**
 * Each heading's id, in document order: the heading in lower case with
 * dashes, numbered when two headings read the same.
 * @param {import("./markdown.d.mts").Block[]} blocks
 * @returns {Map<import("./markdown.d.mts").Block, string>}
 */
export function headingIds(blocks) {
  const ids = new Map();
  const seen = new Map();
  for (const block of blocks) {
    if (block.type !== "heading") continue;
    const base =
      inlineText(block.content)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || "section";
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    ids.set(block, count === 0 ? base : `${base}-${count + 1}`);
  }
  return ids;
}
