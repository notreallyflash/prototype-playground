# Field Notes: implementation plan

**Status:** implemented on `feat/field-notes`, 2026-12-21, awaiting the owner's review. Where the build differs from this plan is listed under D-19 in [DECISIONS.md](../DECISIONS.md). The design reference is [IDENTITY.md](IDENTITY.md) and [identity-tile.html](identity-tile.html).

**Goal:** Trail should feel like one deliberate product, not shadcn with new colours. Every screen a visitor sees (sign-in, gallery, a prototype page, the 404, the browser tab) carries the same voice: ink and paper, the Blaze signal, the three typefaces, numbered entries, and annotations in mono.

**Limits:** no new npm dependency; no change to how any prototype works; the access rules (C-15) and public routes (C-14) unchanged; Stockroom not started.

## 1. Delivery

One branch and one PR, `feat/field-notes`, from main after PR #9 is merged. Seven commits, each passing `verify` on its own, so a review can follow them in order and any one can be reverted alone:

1. Tokens, fonts and the global focus style (no layout changes yet).
2. The entry-number register: data, script, validation and tests.
3. Shared components: header, wordmark and favicon, theme selector, buttons, inputs, tags.
4. The gallery and its cards.
5. Sign-in, prototype page header, 404 page, control panel chrome.
6. Tests: the new `check:ui` checks and the visual review script.
7. Thumbnails regenerated, docs (CLAUDE.md, DECISIONS, ROADMAP, HOW_IT_WORKS where touched).

The PR description will carry before/after screenshots at 375 px and 1280 px in both themes.

## 2. Design tokens (`app/globals.css`)

- **Replace the shadcn neutrals** in `:root` (paper) and `.dark` (ink) with the values in IDENTITY.md. The token names shadcn components read stay the same, so `components/ui/*` keeps working unchanged:

  | shadcn token | Becomes |
  |---|---|
  | `background`, `foreground`, `card`, `muted`, `muted-foreground`, `border` | The Field Notes values directly |
  | `card-foreground`, `popover`, `popover-foreground` | `foreground`, `card`, `foreground` |
  | `primary` / `primary-foreground` | `foreground` / `background` (ink-on-paper buttons) |
  | `secondary`, `accent` (+ foregrounds) | `muted` / `foreground` |
  | `input` | `border` |
  | `ring` | `signal` |
  | `destructive` | A warm red tuned to pass 4.5:1 on every surface in both themes (to be measured; the shadcn value isn't checked against paper) |

- **New tokens:** `--signal` and `--signal-foreground`, exposed to Tailwind as `bg-signal`, `text-signal`, `border-signal`, `outline-signal`. CLAUDE.md gets one rule for them: signal marks selection, focus, the entry marker and "new", never large areas, never the only cue.
- **Remove** the unused `chart-*` and `sidebar-*` tokens (nothing uses them; checked with grep before removing).
- **`--radius`** to `0.75rem`, as in the tile.
- **`color-scheme`**: `light` on `:root`, `dark` on `.dark`, so scrollbars and native controls match. next-themes already sets it; the CSS makes it hold before hydration.
- **Browser chrome colour:** `viewport.themeColor` in `app/layout.tsx`, one value per `prefers-color-scheme`, so the phone's address bar is ink or paper, not white.

## 3. Typography (`app/layout.tsx`)

- Three `next/font/google` families, replacing Geist and Geist Mono. Fonts are downloaded at build time and served from Trail itself (as Geist is now); no request goes to Google from a visitor's browser, and no dependency is added.

  | Variable | Font | Loaded as |
  |---|---|---|
  | `--font-display` | Bricolage Grotesque | Variable, `opsz` axis, weights 500–650 |
  | `--font-sans` | Instrument Sans | Variable, weights 400–600 |
  | `--font-mono` | JetBrains Mono | Variable, weights 400–500 |

- Latin subset only, `display: "swap"`, and next/font's metric-matched fallback (`adjustFontFallback`) so swapping doesn't shift the layout.
- Tailwind: `font-display`, `font-sans`, `font-mono`. `font-heading` (used by `components/ui/sheet.tsx`) maps to the display face.
- Mono gets `font-variant-numeric: tabular-nums` through a small `annotation` utility (`@utility` in globals.css): mono, 12–13 px, muted, slight tracking. Every number, date, tag and count uses it.
- **Budget:** the plan is three variable files, about 150 KB of woff2 together. The PR reports the real sizes from the build output. If they are much larger, the display face drops to static weights.

## 4. Shared components

| File | Change |
|---|---|
| `components/brand/mark.tsx` (new) | The mark from the tile (three dots and a blaze) as an inline SVG in `currentColor`; `aria-hidden` |
| `components/site-header.tsx` | Gallery: mark plus "Trail" in the display face. Prototype pages: back link "← Experiments", then the entry number as an annotation, then the title. Same 64 px height, `data-thumbnail-hide` as now. Sign out keeps its behaviour |
| `app/icon.svg` (new) | Favicon from the mark, with a `prefers-color-scheme` style inside the SVG so it reads in both browser themes. Static metadata files directly in `app/` are allowed by `check:access` |
| `components/theme-selector.tsx` | Same three buttons and behaviour; Field Notes states (section 7); focus via the global style |
| `components/gallery/tag-filter.tsx` | Mono `#tag` chips; selected uses the signal border (double weight) and full-strength text instead of a filled primary pill |
| `components/ui/button.tsx`, `input.tsx` | Only their focus classes change (to the shared focus style) and their sizes where a variant is under 44 px and used. Behaviour and props unchanged |
| `components/control-panel/control-panel.tsx` | Panel title in the display face, values as annotations, Randomize as the one signal button, Reset as ink. Behaviour unchanged |
| `components/ui/slider.tsx` | Thumb and range keep `primary` (ink), so the tuning controls stay quiet; the focus ring becomes the shared one |

**Icons:** lucide stays for functional icons (search, back, sign out, theme). No decorative icons.

## 5. Gallery and cards

- **Heading row:** `h1` "Experiments" in the display face (`clamp(2rem, 6vw, 3.25rem)`), and a count annotation, "2 entries · recently updated first" (it sorts by `updatedAt`, so "newest" would read as creation order). The count sits under the heading below `sm:`, and beside it from `sm:` up. The page gains its first `h1`.
- **Search:** same behaviour, placeholder "Search experiments", accessible name unchanged so tests and screen readers don't change.
- **Card** (`prototype-card.tsx`):
  - Thumbnail frame 16:10 as now, with the **entry marker** `№ 001` top-left on a translucent paper/ink chip.
  - An annotation line: tags on the left, a relative "updated" date on the right (the full date in a `<time>` element with `dateTime`, and in its `title`).
  - Title in the display face, description as now (two lines).
  - "Hidden" becomes an annotation ("hidden") instead of a badge.
  - Hover and press tint the card and the thumbnail frame (200 ms, decelerating). The underline on hover goes, since the tint already shows it.
  - The focus outline wraps the whole card.
- **Empty thumbnail:** the dotted grid with "No preview yet" in mono.
- **No matches / no prototypes:** a short annotation and a "Clear filters" text button, instead of grey text only.
- **View transitions:** unchanged; cards keep their `view-transition-name`.
- **Sort order stays newest `updatedAt` first.** Numbers are identifiers, not the order.

## 6. Other pages

- **Sign-in** (`app/login/page.tsx`): mark and wordmark, "Sign in" in the display face, the same form, field and error. The closed message as an annotation.
- **Prototype pages:** only the header changes (section 4). The page below the header belongs to the prototype.
- **404** (`app/not-found.tsx`, new): "Off the trail" in the display face, a back link to the gallery when signed in, a plain message otherwise. It must not show anything private, so it reads no data. `check:access` treats `not-found` as open (it has no data); the PR adds that rule and a test for it.
- **Public pages (`/p/<slug>`):** unchanged. They render the prototype without the site header, so they show neither the number nor the gallery.
- **Browser titles:** unchanged ("Motion Tuner · Trail"). No number in titles, which can end up in bookmarks and shared tabs.

## 7. Interaction states

As specified in IDENTITY.md ("Interaction states"), implemented once:

- **Focus:** a base-layer rule, `:focus-visible { outline: 2px solid var(--signal); outline-offset: 2px }`. The current per-component `focus-visible:ring-3 ring-ring/50` classes (a half-transparent ring) are removed, so there is one focus style everywhere. The signal button uses the text colour instead. Outlines also show in Windows High Contrast (a CLAUDE.md lesson).
- **Hover and press** in the same class list (`hover:… active:…`), as CLAUDE.md requires.
- **Selected:** `aria-pressed` styles in CSS (`aria-pressed:border-signal`), so state and style can't drift apart.
- **Disabled:** `disabled:` and `aria-disabled:` variants: muted fill or dashed border, faded text at no less than 3.5:1, `cursor-not-allowed`.

## 8. Responsive layout

- The gallery keeps its current column and grid (one column, two from `sm:`, three from `lg:`) and its `max-w-5xl`. The header keeps icon-only buttons below `sm:`.
- At 375 px the heading row stacks, tags wrap, the card annotation line truncates the tags before the date.
- Checked at 375, 768 and 1280 px in both themes. No horizontal overflow, 44 px targets (existing `check:ui` checks).

## 9. Theme switching and persistence

Already correct and kept: next-themes with the class strategy, dark by default, Light / Dark / System, the choice stored in `localStorage` by next-themes, `disableTransitionOnChange` so the theme never animates. Changes:
- `color-scheme` and `themeColor` as in section 2.
- Thumbnails keep the CSS-only switch, so the right one shows before hydration.
- `check:ui` already tests the three choices and persistence. It gains: no flash of the light theme on a dark load (the first painted background is ink).

## 10. Entry numbers and the register

- **`lib/entry-numbers.json`**: `{ "next": 2, "entries": { "motion-tuner": 1 }, "retired": {} }`.
- **`lib/entry-numbers.mjs`**: pure functions shared by the app and scripts: read and validate the register; validate it against the prototype folders; compare it with an older version. Tested without git or the file system.
- **`npm run number -- <slug>`** (`scripts/number-prototype.mjs`): gives a new prototype the next number; refuses a slug that already has one. `--retire <slug>` and `--rename <old> <new>` for the other two cases, so nobody edits the JSON by hand.
- **`check:metadata`** (runs in `verify` and CI) adds:
  - every prototype folder has a number; every entry has a folder;
  - numbers are positive integers, unique across `entries` and `retired`, and below `next`;
  - compared with the base branch: no number changed or disappeared, and `next` never went down.

  Each failure names the command that fixes it.
- **Parallel branches:** both change the `next` line, so Git reports a conflict; CI checks the merged result again.
- **App:** `getPrototypes()` (signed in) adds `entry: number` to each prototype. `requirePublicPrototype()` and `isPublicPrototype()` don't read the register at all, so nothing public can carry it.
- **Display:** `№` plus at least three digits, as an annotation, the `№` in signal colour. A screen reader reads "Entry 1" (`aria-label`), not "numero zero zero one".
- **CLAUDE.md** "Creating a new prototype" gains a step: `npm run number -- <slug>`.
- **Purple Piano** isn't committed, so it isn't numbered. It gets the next number when it is committed (№ 002 if that's before Stockroom).

## 11. Thumbnails

- A global style change: every committed prototype's thumbnails are regenerated in the same PR (`npm run thumbnails`), and both images are looked at before committing.
- The capture keeps hiding `data-thumbnail-hide` chrome and emulating reduced motion, so thumbnails show the prototype, not the new header.
- The card frame, marker and empty-state grid are drawn by the gallery around the image, not baked into it, so a later style change doesn't need new thumbnails.

## 12. Tests

**Existing suites must all still pass unchanged in meaning:** `verify`, `check:ui` (full build), `test:access`, `test:routes`, `test:metadata`.

**New checks in `check:ui`**, in both themes, at 375 px and 1280 px, on a production build:
- Fonts: the three families are loaded (`document.fonts`), and headings, body and annotations use the right one (computed `font-family`).
- Tokens: computed colours of the page, card, text and signal match the expected values, so a broken token can't pass silently.
- Contrast, computed in the browser (the method used for IDENTITY.md): text pairs at least 4.5:1, the focus ring at least 3:1 against what is behind it, disabled labels at least 3.5:1.
- Focus: tabbing reaches the header, search, tags, theme buttons and every card, and each has a visible 2 px signal outline (computed `outline-style` and `outline-color`).
- States: a selected tag and the selected theme button show the selected style; `aria-pressed` matches.
- Structure: one `h1` on the gallery; the count matches the number of cards; every card shows a number in the `№ 000` format.
- Privacy: no `/p/<slug>` response (HTML and router data) contains `№` or an entry number. In the public-routes fixture build, the same check runs on a real public prototype.
- No flash: the first painted background of a dark load is ink.

**New unit tests** (`test:metadata`): the register rules, each failure message, and the base-branch comparison (changed number, removed entry, lower `next`, rename, retire).

**Visual review, without a new dependency:** `npm run check:visual` captures the gallery, a card's states, sign-in, a prototype page and the 404 at 375 and 1280 px in both themes. It compares them with committed baselines using pixel comparison in Chromium itself (two images drawn to a canvas), and fails when more than a small share of pixels differ. It prints the paths of the new and old images to look at. Font rendering differs between Windows and Linux, so the baselines are per platform and this check runs locally, not in CI; CI runs the structural checks above. `--update` rewrites the baselines, and the PR shows the new images for review.

## 13. Migration strategy

- **Prototypes keep working unchanged.** They use the shared tokens, so they get the new palette and fonts automatically. Motion Tuner uses `bg-primary` and `stroke-primary`, which become ink; its own checks in `check:ui` still run. Purple Piano scopes its own tokens (C-12), so it keeps its purple when it is committed.
- **No metadata change** (D-08): numbers live in the register.
- **Rollback:** each commit is self-contained; reverting the PR restores the current look, and the register is unused by anything else.
- **Order:** this PR before Stockroom (D-20), so Stockroom is built and thumbnailed once, in the final style.

## 14. Risks

| Risk | Mitigation |
|---|---|
| Three font families slow the first load | Variable fonts, Latin only, metric-matched fallbacks; sizes reported in the PR; drop to static weights if needed |
| Contrast regresses as components change | Contrast measured in the browser in `check:ui`, not only in docs |
| A shadcn component added later keeps its own focus ring or a hardcoded colour | One global focus rule; CLAUDE.md names the signal rule; the token check catches a missing token |
| The entry number leaks on public pages | Public code paths never read the register; `check:ui` and the fixture build check public responses |
| Two branches assign the same number | Git conflict on `next`, and the uniqueness check in CI on the merged result |
| Visual baselines differ between machines | Visual comparison runs locally per platform; CI relies on structural checks |
| next/font needs network access at build time | Same as Geist today; CI already builds with it |
| The new look makes Motion Tuner's thumbnails stale | Regenerated and checked in the same PR |
| Scope creep into Stockroom | Not in this PR (D-20) |

## 15. Done when

- Every page and state in the tile exists in the app, in both themes, at 375 and 1280 px.
- All suites pass, the new checks included, and CI is green on the PR.
- Thumbnails regenerated and reviewed.
- CLAUDE.md (design system, creating a prototype, lessons), DECISIONS (D-19 implemented) and ROADMAP updated.
- Screenshots in the PR for the owner's review. Nothing merged without approval.
