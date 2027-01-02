// Which browser groups a change needs, for `npm run check:fast`. A file this
// doesn't know means the whole suite: the list says where a change is known
// to be contained, never where it is assumed to be.

/** Always in a fast run: the pages load, sign-in works, Stockroom's basic checks pass. */
export const ALWAYS = ["platform", "sign-in", "stockroom"];

const PROTOTYPES = {
  "meeting-room": ["atrium"],
  "motion-tuner": ["motion-tuner", "motion-tuner-workbench"],
  nightwire: ["nightwire", "nightwire-daily", "nightwire-tuner"],
  prism: ["prism", "review", "records"],
  "nightwire-tuner": ["nightwire-tuner", "nightwire"],
  stockroom: ["stockroom"],
};

/** First match wins. `groups` are added to ALWAYS; `null` means no browser group of its own. */
const RULES = [
  // Text nobody runs.
  [/^(docs\/|ROADMAP\.md$|README\.md$|CLAUDE\.md$|\.github\/(?!workflows\/))/, []],
  [/^app\/prototypes\/[^/]+\/HOW_IT_WORKS\.md$/, []],
  // A record is read by its page and by the gallery's cards (the stage).
  [/^app\/prototypes\/[^/]+\/RECORD\.md$/, ["records"]],
  [/^thumbnails\//, []],
  // One prototype's own folder.
  [/^app\/prototypes\/([^/]+)\//, (m) => PROTOTYPES[m[1]] ?? null],
  [/^app\/p\//, []],
  // Shared pieces with a known reach.
  [/^(components\/review\/|app\/review\/)/, ["review", "records"]],
  [/^(components\/lifecycle\/|app\/record\/)/, ["records", "identity", "gallery-links"]],
  [/^(components\/gallery\/|components\/covers\/|app\/page\.tsx$|app\/projects\/)/, ["identity", "gallery-links", "records"]],
  [/^(components\/prototype-doc\/|app\/how-it-works\/)/, ["gallery-links", "records"]],
  [/^components\/nightwire\//, ["nightwire", "nightwire-tuner", "nightwire-daily"]],
];

/**
 * @param {string[]} files changed paths, with forward slashes, from the repository's root
 * @returns {{ full: false, groups: string[] } | { full: true, because: string[] }}
 *   `because` lists the files that need the whole suite. Stockroom's API and
 *   everything shared (lib, scripts, ui, styles, access, packages) are among them.
 */
export function selectForChange(files) {
  const groups = new Set(ALWAYS);
  const because = [];
  for (const file of files) {
    const rule = RULES.find(([pattern]) => pattern.test(file));
    const found = rule && (typeof rule[1] === "function" ? rule[1](rule[0].exec(file)) : rule[1]);
    if (!found) because.push(file);
    else for (const group of found) groups.add(group);
  }
  return because.length > 0 ? { full: true, because } : { full: false, groups: [...groups] };
}
