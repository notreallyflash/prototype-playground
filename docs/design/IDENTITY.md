# Trail identity: "Field Notes" (P-01 proposal)

**Status:** accepted by the owner, 2026-12-21 (D-19): Field Notes, Blaze, the three typefaces, ink and paper with dark as the default, and permanent entry numbers from the register, never shown on public pages. Implemented and merged (PR #10, 2026-12-22), following [FIELD_NOTES_PLAN.md](FIELD_NOTES_PLAN.md); where the build differs is listed under D-19 in [DECISIONS.md](../DECISIONS.md). The sections below are the proposal as it was written, so "now" and "current look" in them mean the look before Field Notes. Open [identity-tile.html](identity-tile.html) in a browser to see it; it has theme and signal-colour toggles.

The earlier style tile (v1) was kept in a temporary folder and has been lost, as DECISIONS.md warned. This proposal replaces it and is kept in the repository.

## The idea

Trail is where experiments are tried, compared and kept. The identity treats it as a **field notebook**: warm ink and paper rather than neutral grey, precise monospaced annotations, numbered entries, and one bright "trail blaze" colour that marks where you are. Hikers paint blazes to mark a route; Trail's signal colour does the same job for selection, focus and what is new.

It should feel deliberate and calm, and step back when a prototype is open: the prototype owns the screen.

## What is wrong with the current look

Checked against the running gallery, at 375 px and on desktop:

| Area | Now | Problem |
|---|---|---|
| Colour | shadcn's default neutral greys | Indistinguishable from any new Next.js app. No colour for focus or selection, so the active tag filter barely shows |
| Type | Geist and Geist Mono (Next's defaults) | Same: the default look. Titles and body text have no contrast in character |
| Gallery | No page heading | Weak hierarchy, and no `h1` for screen readers |
| Cards | Thumbnail, title, description | Nothing says when an entry was made, how it is tagged, or which entry it is |
| Wordmark | The word "Trail" in body type | No mark, nothing memorable |
| Tags | shadcn outline badges | Read as buttons from another product |

What works and stays: the single column with a responsive card grid, the 16:10 thumbnails, the CSS-only light/dark thumbnail switch, the view transitions when filtering, the 44 px targets, and the theme selector.

## The system

### Colour (OKLCH)

| Token | Dark (default): ink | Light: paper | Use |
|---|---|---|---|
| `background` | `0.165 0.006 70` | `0.975 0.008 85` | Page |
| `card` | `0.2 0.007 70` | `0.995 0.004 85` | Raised surfaces, inputs |
| `muted` | `0.25 0.008 70` | `0.94 0.01 85` | Hover fills, empty thumbnails |
| `border` | `0.31 0.009 70` | `0.88 0.012 80` | Lines, card frames |
| `foreground` | `0.95 0.012 85` | `0.2 0.012 70` | Text, primary buttons |
| `muted-foreground` | `0.72 0.012 80` | `0.47 0.015 70` | Secondary text, annotations |
| `signal` (new) | `0.76 0.155 55` | `0.52 0.15 42` | Selection, focus ring, entry marker, "new" |

- **Contrast (WCAG 2, measured in Chromium from the rendered colours):** body text 16.7:1 (dark) and 16.8:1 (light). Muted text at least 6.4:1 and 5.7:1 on every surface. The signal against every surface it sits on (page, card, muted, a hovered card) at least 7.1:1 in dark and 4.95:1 in light, so it passes 4.5:1 even where it is text, such as the `№` marker. Text on the signal 8.1:1 and 5.7:1. Every pair passes AA, and the body text passes AAA.
- **Why the light signal is `0.52 0.15 42` (revised 2026-12-21):** the first value, `0.555 0.16 42`, measured 4.48:1 against a hovered card and 4.28:1 against muted surfaces. An earlier note rounded the first to "at least 4.5:1", which was wrong. The new value is the same orange, slightly deeper, and inside the sRGB gamut (the first darker candidates at chroma 0.16 were not, and would have been clipped). The original light signal (`0.6 0.165 45`) had already been darkened once, for text on it.
- **The signal is used sparingly:** never for large areas, never as the only way to show state (the active tag also gets a thicker outline).
- **Alternative signal: Moss** (`0.78 0.12 150` / `0.52 0.11 150`), the recommendation from the lost v1 tile. Blaze is recommended now: it is warmer against the ink, it matches the trail metaphor, and green reads as "success", which the Operations prototype needs for its own meaning.
- Primary buttons stay ink-on-paper (foreground colour). Randomize, the one "try something" action, may use the signal.

### Type

All three are open-source Google fonts, self-hosted at build time through `next/font` (as Geist is now). No new npm dependency.

| Role | Font | Why |
|---|---|---|
| Display: page titles, card titles, wordmark | **Bricolage Grotesque** 650, optical sizes | Character without novelty; its optical sizing tightens at large sizes |
| Body and UI | **Instrument Sans** 400–600 | Very legible at 14–16 px, slightly warmer than Geist |
| Annotation: entry numbers, dates, tags, counts | **JetBrains Mono** 400–500 | The field-notes voice. Tabular figures line up |

Cost: three families instead of two. Only the weights above are loaded, Latin subset only; to be measured in the implementation.

### Motifs

- **Entry numbers:** each prototype gets `№ 001`, `№ 002`… once, when it is added, and keeps it. See [Entry numbers](#entry-numbers-how-they-stay-unique-and-stable) below.
- **The mark:** three dots and a blaze, a trail leading somewhere. Inline SVG in `currentColor`/signal; it doubles as the favicon.
- **Dashed rules** as section dividers. Used rarely.
- **Tags** in mono with `#`, as plain outlined chips.

### Entry numbers: how they stay unique and stable

**Revised 2026-12-21.** The first draft computed numbers from `createdAt` order. That is not stable: `createdAt` is a date only, so a prototype added later with the same or an earlier date (or a slug that sorts first) would push every later number up by one, and removing a prototype would pull them down.

**Proposal: a committed, append-only register**, `lib/entry-numbers.json`:

```json
{
  "next": 3,
  "entries": { "motion-tuner": 1, "purple-piano": 2 },
  "retired": {}
}
```

- **Assigned once.** A new prototype gets `next`, and `next` goes up by one. A script does it (`npm run number -- <slug>`), and `check:metadata` fails if a prototype folder has no number, with a message naming the command.
- **Never changed, never reused.** `check:metadata` compares the register with the base branch, as it already does for `updatedAt`: a number that existed must still exist, with the same value. Removing a prototype moves its entry to `retired`; the number is never given out again.
- **Renaming** a slug moves its entry to the new name in the same change. The number stays.
- **Two branches at once.** Both take `next`, so both edit the same line of the register. Git reports a conflict on the second merge, and the second branch takes the next number. CI checks that numbers are unique on the merged result as well.
- **Why not in `metadata.json`:** its keys are fixed by the brief (D-08). The register is one file beside the code, reviewed like any other.
- **Shown only behind the gate.** Public pages (`/p/<slug>`) and their og:images don't show the number: gaps between public numbers would tell visitors how many private prototypes exist.
- **Format:** `№` and at least three digits (`№ 001`, then `№ 1000` if it ever comes to that), in the mono annotation face with tabular figures.
- **Today:** Motion Tuner would be № 001. Purple Piano isn't committed yet, so it gets its number when it is. The numbers in the tile are illustrative.

### Interaction states

One rule for everything that can be focused: **focus is always a 2 px signal outline, 2 px out**, separate from hover and selection, so keyboard users never lose their place. Every state has a non-colour cue as well, and every hover style also applies on press (`active:`) for touch. The tile has a "States" section that shows them all, side by side, in both themes.

| Component | Hover / press | Focus (keyboard) | Selected | Disabled |
|---|---|---|---|---|
| Primary button (ink) | Slightly lighter fill | Signal outline | — | Muted fill, muted text, no pointer |
| Signal button (Randomize) | Fill mixed toward the text colour | Outline in the text colour (a signal ring beside a signal fill reads as a bigger button, not focus) | — | Same as primary disabled |
| Tag chip | Border tints toward the signal | Signal outline | Signal border, twice as thick, and the text goes from muted to full | Dashed border, faded |
| Theme segment | Muted tint | Signal outline | Muted fill and full text (as now) | — |
| Input | Border darkens | Signal border plus the outline | — | Muted fill, dashed border |
| Card | Card and thumbnail frame tint (200 ms) | Signal outline round the whole card | — (cards aren't selectable) | — |

**Measured** in the tile with Chromium, in both themes, with transitions off (the lowest value in either theme):

- Text on hover and selected states: at least 6.4:1.
- Disabled labels: at least 3.6:1. WCAG exempts disabled controls, but they stay readable. They use `disabled` or `aria-disabled`, and the dashed border means they don't rely on colour alone.
- The focus ring against every surface it sits on (page, card, hovered card, panel): at least 5.18:1 in light and 7.88:1 in dark, against the 3:1 that WCAG requires for non-text contrast. Around the signal button, the ring in the text colour is 16.7:1 against the page.
- `check:ui` will measure the same pairs in the app (FIELD_NOTES_PLAN.md, section 12), so the numbers can't drift from the implementation.

### Components

| Component | Change |
|---|---|
| Header | Mark and wordmark; theme selector and Sign out unchanged in behaviour |
| Gallery | Adds an `h1` "Experiments" and a mono count. On phones the count sits under the heading |
| Card (as first built; see the 2026-12-28 row) | Entry marker on the thumbnail; a mono line with tags and a relative "updated" date; title in display type. Hover and press tint the card and the thumbnail frame (`active:` too, for touch) |
| Gallery and card (2026-12-28) | An introduction above "Experiments". Cards are framed, two to a row, the number and date beside the text instead of on the image, and descriptions in full. With an odd number the first card takes a whole row |
| Gallery (2026-12-30) | Two sections, Apps and Design tools, instead of one "Experiments" list. The word is "prototype" throughout. A smaller introduction, so the first card's title and description are in view at 1280 × 800 |
| Empty thumbnail | Dotted grid with "No preview yet" instead of a flat grey box |
| Search | Unchanged behaviour; the placeholder becomes "Search experiments" |
| Prototype header | Back link, entry number, title. Stays slim, `data-thumbnail-hide` as now |
| Prototype header (2026-12-29) | A path: "← Gallery / № 003 Nightwire". Stays at the top while the page scrolls. On a phone the word "Gallery" sits under the arrow. The documentation page has the same path, ending in "How it works" |
| Sign-in | Mark and wordmark, the same form |
| Focus | A 2 px signal outline everywhere, checked on every surface in both themes (a CLAUDE.md lesson) |

Motion stays as it is: decelerating curves, no overshoot, reduced motion respected. One new transition: the card hover tint, at 200 ms.

## How it would be implemented

**Superseded by [FIELD_NOTES_PLAN.md](FIELD_NOTES_PLAN.md)**, which has the full plan. The summary below is kept for reference.

One PR, after PR #8 (it changes the header that PR #8 touches):

- `app/globals.css`: the tokens above, plus `--signal` and its Tailwind colour. The tokens shadcn uses keep their names, so components don't change.
- `app/layout.tsx`: the three fonts through `next/font/google`, and the favicon (`app/icon.svg`).
- `components/site-header.tsx`, `components/gallery/*`, `app/login/page.tsx`: as in the table.
- `lib/prototypes.ts`: the entry number. No metadata change.
- **Every thumbnail regenerated:** a global style change (CLAUDE.md). Motion Tuner now; Purple Piano when it is committed.
- **Checks:** `check:ui` gains a focus-visibility check on the gallery and a check that the gallery has one `h1`. All existing checks still apply: 375 px, 44 px targets, no overflow, both themes.
- Docs: P-01 becomes an accepted decision; CLAUDE.md "Design system" names the signal token and when to use it.

Prototypes keep using the same tokens, so they inherit the new palette. Purple Piano overrides tokens in its own scoped CSS module (C-12), so it keeps its purple.

## Decisions (Owner, 2026-12-21, D-19)

1. Field Notes is the direction.
2. Blaze is the signal colour; Moss is not used.
3. Bricolage Grotesque for headings and the wordmark, Instrument Sans for body text and controls, JetBrains Mono for annotations and numbers.
4. Light and dark themes, dark by default, on the warm ink and paper palette.
5. Permanent entry numbers in the private gallery, from the committed register, assigned once and never reused, and never shown on public pages.
