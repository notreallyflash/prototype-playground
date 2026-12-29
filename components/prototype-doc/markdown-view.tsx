import type { ReactNode } from "react";
import { headingIds, inlineText } from "@/lib/markdown.mjs";
import type { Block, Inline, ListBlock } from "@/lib/markdown.mjs";

// JetBrains Mono's web files have no box-drawing characters or arrowheads. In
// `font-mono` they come from next/font's fallback, a widened Arial, and the
// lines miss each other. Courier New has them, as wide as JetBrains Mono's
// letters (0.6em).
const DIAGRAM_FONT = "[font-family:'JetBrains_Mono','Courier_New',monospace]";

const FOCUS = "outline-hidden focus-visible:ring-2 focus-visible:ring-foreground/60";

function inline(parts: Inline[]): ReactNode[] {
  return parts.map((part, index) => {
    switch (part.type) {
      case "text":
        return part.text;
      case "code":
        return (
          <code key={index} className="rounded-md bg-muted px-1 py-0.5 font-mono text-[0.85em]">
            {part.text}
          </code>
        );
      case "strong":
        return <strong key={index} className="font-semibold text-foreground">{inline(part.children)}</strong>;
      case "em":
        return <em key={index}>{inline(part.children)}</em>;
      case "link":
        return (
          <a key={index} href={part.href} target="_blank" rel="noreferrer noopener" className={`rounded underline underline-offset-4 ${FOCUS}`}>
            {inline(part.children)}
          </a>
        );
    }
  });
}

function List({ list, nested = false }: { list: ListBlock; nested?: boolean }) {
  const Tag = list.ordered ? "ol" : "ul";
  return (
    <Tag className={`flex flex-col gap-2 pl-5 ${list.ordered ? "list-decimal" : "list-disc"} ${nested ? "mt-2" : "mt-4"} marker:text-muted-foreground`}>
      {list.items.map((item, index) => (
        <li key={index} className="pl-1">
          {inline(item.content)}
          {item.children.map((child, childIndex) => (
            <List key={childIndex} list={child} nested />
          ))}
        </li>
      ))}
    </Tag>
  );
}

/**
 * HOW_IT_WORKS.md as elements. Diagrams and file trees keep their line
 * breaks and scroll sideways inside their own box (wrapping would break the
 * drawing); the page itself never scrolls sideways. A scrolling box can be
 * focused, so it can be scrolled from the keyboard.
 */
export function MarkdownView({ blocks }: { blocks: Block[] }) {
  const ids = headingIds(blocks);
  // The heading each block sits under, to name the scrolling boxes.
  const sections: string[] = [];
  for (const block of blocks) sections.push(block.type === "heading" ? inlineText(block.content) : (sections.at(-1) ?? ""));
  return (
    <article data-prose className="mt-10 text-[0.95rem] leading-7 [overflow-wrap:anywhere]">
      {blocks.map((block, index) => {
        const section = sections[index];
        switch (block.type) {
          case "heading": {
            // The page title is the h1, so the document's headings start at h2.
            if (block.level <= 2) {
              return (
                <h2 key={index} id={ids.get(block)} className="mt-10 scroll-mt-4 border-t pt-6 font-display text-xl font-[650] first:mt-0">
                  {inline(block.content)}
                </h2>
              );
            }
            return (
              <h3 key={index} id={ids.get(block)} className="mt-6 scroll-mt-4 font-semibold">
                {inline(block.content)}
              </h3>
            );
          }
          case "paragraph":
            return <p key={index} className="mt-4">{inline(block.content)}</p>;
          case "list":
            return <List key={index} list={block} />;
          case "code":
            return (
              <pre
                key={index}
                tabIndex={0}
                role="region"
                aria-label={section ? `${section}: diagram or code` : "Diagram or code"}
                className={`mt-4 overflow-x-auto rounded-xl border bg-muted/40 p-4 font-mono text-xs leading-5 [overflow-wrap:normal] ${FOCUS}`}
              >
                <code className={DIAGRAM_FONT}>{block.text}</code>
              </pre>
            );
          case "table":
            return (
              <div
                key={index}
                tabIndex={0}
                role="region"
                aria-label={section ? `${section}: table` : "Table"}
                className={`mt-4 overflow-x-auto rounded-xl border ${FOCUS}`}
              >
                <table className="w-full border-collapse text-left text-sm [overflow-wrap:normal]">
                  <thead>
                    <tr className="border-b bg-muted/40">
                      {block.header.map((cell, column) => (
                        <th key={column} scope="col" className="annotation px-3 py-2 font-normal whitespace-nowrap text-muted-foreground">
                          {inline(cell)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rowIndex) => (
                      <tr key={rowIndex} className="border-b last:border-b-0">
                        {row.map((cell, column) => (
                          <td key={column} className="min-w-28 px-3 py-2 align-top">
                            {inline(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
        }
      })}
    </article>
  );
}
