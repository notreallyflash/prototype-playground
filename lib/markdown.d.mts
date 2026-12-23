export type Inline =
  | { type: "text"; text: string }
  | { type: "code"; text: string }
  | { type: "strong"; children: Inline[] }
  | { type: "em"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

export type ListBlock = {
  type: "list";
  ordered: boolean;
  items: { content: Inline[]; children: ListBlock[] }[];
};

export type Block =
  | { type: "heading"; level: number; content: Inline[] }
  | { type: "paragraph"; content: Inline[] }
  | { type: "code"; language: string | null; text: string }
  | { type: "table"; header: Inline[][]; rows: Inline[][][] }
  | ListBlock;

export function parseInline(text: string): Inline[];
export function parseMarkdown(source: string): Block[];
export function inlineText(parts: Inline[]): string;
export function headingIds(blocks: Block[]): Map<Block, string>;
