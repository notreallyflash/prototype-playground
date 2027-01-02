# Trail — rules for coding agents

Trail is the company's prototype playground: one Next.js app that holds many small, self-contained prototypes (apps, games, simulations, tools). Prototypes are created by coding agents, often from a phone, so every rule here exists to make a new prototype fast to build, consistent and hard to break.

Read this whole file before working. The rules in "Rules for every prototype" and "Workflow" are non-negotiable.

## Stack

- Next.js 16 (App Router, Turbopack) with TypeScript and React 19. `middleware.ts` is now `proxy.ts` in Next 16.
- Tailwind CSS v4. Tokens live in `app/globals.css`; there is no tailwind.config.
- shadcn/ui (`base-nova` style, built on **Base UI** rather than Radix) in `components/ui/`. `cn` comes from the `cn` package via `@/lib/utils`.
- `next-themes`: class strategy, dark by default. The header's theme menu (Light, Dark, Match device; stored as `system`) is `components/theme-selector.tsx`.
- npm, Node ≥ 20.11.

## Commands

```
npm run dev                      local dev server, this computer only (127.0.0.1), no gate
npm run finish -- <slug>         finish a prototype, new or edited: every step below, in order (see "Finishing a prototype")
npm run verify                   check:metadata + check:routes + check:access + lint + typecheck + build (run before finishing)
npm start                        production server, this computer only; needs the two secrets and TRAIL_ORIGIN (.env.example)
npm run start:lan                the same, reachable from other devices (needs TRAIL_ORIGIN=http://<LAN address>:3000): trusted networks only
npm run password                 generate the shared password, TRAIL_PASSWORD_HASH and TRAIL_SESSION_SECRET
npm run check:access             fail if a page or API route lacks its own access check
npm run test:access              gate tests: units, plus leak tests on real fixture builds (about a minute)
npm run check:fast               while working: static checks, unit and tool tests, a build, and the browser groups the change reaches. PARTIAL, never evidence
npm run check:full               before a release or after a shared change: CI's commands in CI's order, with the whole browser suite (-- --base <branch>, default origin/main). Not CI's system or its Node 20.11.0 run
npm run check:ui                 the whole browser suite on a production build (add -- --no-build to reuse the last build)
npm run check:ui -- --only <groups>   only those groups, or -- --skip-reliability: a PARTIAL run, labelled so
npm run touch -- <slug>          bump updatedAt for a prototype
npm run number -- <slug>         give a new prototype its permanent entry number (also --retire <slug>, --rename <old> <new>)
npm run routes                   write app/p from metadata.json (dev and build run it too)
npm run check:routes             fail if app/p is out of date
npm run test:routes              public route tests, with real builds of fixtures (about 30 s)
npm run check:metadata           validate every metadata.json + updatedAt bump check (add -- --base origin/main for the whole branch)
npm run test:metadata            tests for check:metadata, in throwaway git repos
npm run test:tools               tests for the finish command, the HOW_IT_WORKS.md reader and the browser checks' selection and summary
npm run test:units               every prototype's *.test.mjs (node --test); CI also runs it on Node 20.11
npm run thumbnails -- <slug>     capture light/dark thumbnails (also: several slugs, --only a,b, --missing, --no-build, --port)
```

## Structure

```
app/
├── prototypes/<slug>/        one folder per prototype (kebab-case slug)
│   ├── prototype.tsx         the entry point: default export renders the whole prototype
│   ├── page.tsx              thin internal page: metadata + <Prototype header={…} />
│   ├── metadata.json
│   ├── HOW_IT_WORKS.md
│   ├── RECORD.md             why it exists, its stage, decisions, iterations, next action (C-40)
│   └── ...                   types.ts, data.ts, pure logic, one file per component
├── p/<slug>/page.tsx         GENERATED public routes, one per public prototype; never edit
├── login/                    sign-in page (open): the page, its form and its artwork (C-41)
├── api/auth/                 sign-in and sign-out (open)
├── thumbnails/[file]/        serves thumbnails after an access check
├── how-it-works/[slug]/      shows a prototype's HOW_IT_WORKS.md, signed in only
├── record/[slug]/            shows a prototype's RECORD.md and its stage, signed in only (C-40)
├── review/[slug]/            Review Mode for one prototype, signed in only; kept in the browser (C-38)
├── projects/[slug]/          describes one project from More projects, signed in only; it runs nothing (C-36)
├── page.tsx                  gallery
└── layout.tsx                root layout + ThemeProvider
components/ui/                shadcn components (only the ones in use)
components/control-panel/     shared ControlPanelLayout, SliderControl, usePersistentState
components/gallery/           gallery UI; more-projects/ is the hand-written list of work outside Trail, and the page about each
components/review/            Review Mode: the test plans (plans.ts), the session logic and the screens (C-38)
components/lifecycle/         the stage on a card and on a record's page: one drawing for prototypes and projects
components/covers/            the cover of every prototype and project: drawn SVG, one per slug (C-37)
components/nightwire/         Nightwire's theme and components, shared with Nightwire Tuner
components/prototype-doc/     the HOW_IT_WORKS.md page and its Markdown elements
components/theme-selector.tsx the theme menu: Light, Dark, Match device
components/sign-out-watch.tsx on every page: forgets unsaved input once someone has signed out
lib/prototype-discovery.mjs   THE discovery rules + thumbnail names, shared by app and scripts
lib/public-routes.mjs         the rules for generated public routes
lib/prototype-props.ts        props every prototype.tsx takes
lib/region.mjs                Trail's region: Kuwait's days and times, dinars, reading typed numbers (C-34)
lib/metadata.mjs              the metadata rules, shared by app and scripts
lib/lifecycle.mjs             Trail's one lifecycle: the five stages and what each means (C-40)
lib/records.mjs               the rules for RECORD.md, and how its stage is read
lib/markdown.mjs              the small Markdown reader for HOW_IT_WORKS.md (no dependency)
lib/prototypes.ts             app-side wrapper: getPrototypes() (signed in) / requirePublicPrototype()
lib/unsaved.ts                unsaved input kept in a tab (`trail:<slug>:draft:…`), forgotten after any sign-out
lib/access/                   the gate: sessions, passwords, rate limit, allowlist, requireAccess()
proxy.ts                      the gate's first layer: deny by default, every request
thumbnails/                   <slug>-light.webp, <slug>-dark.webp (outside public/: served by a route)
scripts/                      finish, thumbnails, metadata check, touch, check-ui
docs/showcase/                a static page about Trail for the owner's public portfolio, and the script that makes it (C-43)
```

## Creating a new prototype

Prototypes are only ever created by an agent, never from inside the app. Never build a "new prototype" button or a create API.

How a prototype enters Trail:

```
idea (owner) → agent creates app/prototypes/<slug>/ → Trail discovers metadata.json
            → gallery card + /prototypes/<slug> → checks → PR → owner reviews and merges
```

The folder is the prototype. The one thing to register is its permanent entry number (D-19), which `check:metadata` requires: `npm run number -- <slug>` when it is added, `npm run number -- --retire <slug>` when its folder is deleted, `--rename <old> <new>` when its slug changes. Never edit `lib/entry-numbers.json` by hand: numbers are never changed or reused. A renamed prototype's old slug can't be numbered again in the same PR.

1. Pick a kebab-case slug and create `app/prototypes/<slug>/`. Every folder there must be a valid prototype: a non-kebab name, a missing `metadata.json` or invalid metadata fails the build. Next's reserved folders (`_private`, `(group)`, `[dynamic]`) are skipped.
2. Add `metadata.json` (exact shape below), `prototype.tsx`, `page.tsx` (see "Entry point"), `HOW_IT_WORKS.md` and `RECORD.md` (see "Records"), plus any assets the prototype imports.
3. Split the code as described under "Self-contained and decomposed".
4. If it has tunable parameters, use `ControlPanelLayout` + `SliderControl` + `usePersistentState`.
5. Check it at 375px and at desktop width, in light and dark.
6. Run `npm run finish -- <slug>` (below) and **look at both thumbnails**. Platform checks (overflow, 44px targets, console errors) run on every prototype automatically.
7. Stop and report: what you built, the files changed, and anything you're unsure about. See "Workflow" for git.

### Finishing a prototype

`npm run finish -- <slug>` is the one command to run when a prototype is ready, whether it is new or edited. It stops at the first step that fails and says which; fix that and run it again. Finished steps are safe to repeat.

1. Checks the folder has `metadata.json`, `prototype.tsx`, `page.tsx` and a `HOW_IT_WORKS.md` with every required section.
2. Gives a new prototype its entry number. A number that exists is never changed.
3. Bumps `updatedAt` if the prototype's files changed since the last commit, once.
4. Regenerates the public routes, then runs the metadata, route and access checks, lint, typecheck, the unit tests and a production build.
5. Captures both thumbnails, then runs the browser checks.

- `--check` does steps 1–3 as a dry run: it reports what is missing and what it would change, and writes nothing. Run it early.
- `--no-thumbnails` keeps the existing images, for a change that altered nothing visible. It fails if they don't exist.
- `--base origin/main` compares with the branch, not the last commit: use it if you already committed the edit.
- It writes only that prototype's `metadata.json`, its line in `lib/entry-numbers.json`, its two thumbnails and the generated `app/p` routes. If step 1 finds a problem, it writes nothing. It never commits.
- It does not replace looking: open the prototype at 375px and desktop, in both themes, and look at both thumbnails.
- Removing or renaming a prototype is still `npm run number -- --retire <slug>` or `--rename <old> <new>`.

## Rules for every prototype

### Metadata

Every prototype has a `metadata.json` with exactly these keys and no others:

```json
{
  "title": "My Prototype",
  "description": "What it does",
  "tags": ["tag1"],
  "createdAt": "YYYY-MM-DD",
  "updatedAt": "ISO timestamp",
  "hidden": false,
  "public": false
}
```

- **Bump `updatedAt` on every edit** to anything in the prototype's folder: run `npm run touch -- <slug>`. The gallery sorts each section by it, and `npm run check:metadata` fails if files changed since HEAD without a newer `updatedAt`. CI makes the same check against the PR's base branch.
- `updatedAt` is a full ISO timestamp (`new Date().toISOString()`); `createdAt` is a date only.
- New prototypes start with `"hidden": false, "public": false`.
- The tags also choose the gallery section: `design system`, `theming`, `motion` or `easing` puts a prototype under Design tools, `game` under Games, anything else under Apps (`components/gallery/groups.ts`).
- Everywhere a visitor reads, call it a **prototype**, not an experiment or an entry.
- Invalid metadata fails the build on purpose.

### Entry point

Every prototype has a `prototype.tsx`; the build fails without one. Its default export renders the whole prototype, layout included:

```tsx
import type { PrototypeProps } from "@/lib/prototype-props";

export default function MyPrototype({ header }: PrototypeProps) {
  return (
    <>
      {header}
      <main>…</main>
    </>
  );
}
```

- `page.tsx` is the internal page at `/prototypes/<slug>`. Both its `generateMetadata` and the page call `await requireAccess()` first, then set the title and description from `metadata.json` and render `<Prototype header={<PrototypeHeader slug="<slug>" />} />`, which shows the link to the gallery, the entry number and the title. It stays at the top while the page scrolls; anything else that sticks starts at `top-(--trail-header)`, which is 0 on the public page. Copy Motion Tuner's. Never use a `metadata` export there: titles are private too. `npm run check:access` enforces this.
- The public page at `/p/<slug>` renders `<Prototype />` with no header, because the header links to the private gallery and shows the private entry number. The prototype must look right without it. Nothing public may read `lib/entry-numbers.json`; `test:routes` checks that no number reaches a public page.
- Put nothing the prototype needs in `page.tsx`: the public page never loads it.
- The prototype renders the page's one `<h1>`, its title. The header shows the title as plain text, so when the stage has no visible title, use `<h1 className="sr-only">` (as Motion Tuner and Stockroom do). `check:ui` checks every prototype page for it.

### Documentation

Every prototype has a `HOW_IT_WORKS.md`, kept current with every change. Signed-in visitors read it in the app at `/how-it-works/<slug>`, opened from the title in the prototype's header, so write it for a colleague who has not seen the code: start **What It Does** in plain words. `npm run finish` fails if a section below is missing (AI Usage aside). It contains:
- **What It Does**: 1–2 sentences.
- **Architecture**: an ASCII data-flow diagram.
- **Frontend / API**: bullets on state, shortcuts, responsive behaviour, and request/response shapes.
- **AI Usage** (if any model is called): model ID, why that model, how it's called, key parameters, a summary of the system prompt, and the shape of the user prompt.
- **Key Dependencies**, **Component Tree**, **Error Handling**, **File Structure**.

The in-app reader (`lib/markdown.mjs`) shows headings, paragraphs, nested lists, fenced code blocks, tables, `code`, bold, emphasis and `https` links. Anything else, HTML and images included, appears as plain text, so keep to those. Diagrams go in fenced code blocks, which keep their line breaks and scroll sideways inside their own box.

### Records

- Every prototype has a `RECORD.md` beside its `HOW_IT_WORKS.md` (C-40), read in the app at `/record/<slug>`. HOW_IT_WORKS says how it is built; the record says why it exists, where it stands and what was decided.
- Ten `## ` sections, in this order: **Purpose**, **Problem or question**, **Requested by**, **Success test**, **Stage**, **What exists**, **Decisions**, **Guided review**, **Iterations**, **Next action**. `npm run test:units` fails if one is missing, empty or out of order (`lib/records.mjs`).
- **Never invent.** No request, user finding, measurement or outcome that is not documented. Write "Not asked yet" where nobody asked, and say a success test is proposed when the owner has not agreed it. Copy a new record's facts from the code, `docs/DECISIONS.md` and the commit history.
- **Stage:** the first line under `## Stage` is exactly one of Research, Concept, In development, Working prototype, Deployed (`lib/lifecycle.mjs`), and nothing else on that line. Use those five words and their meanings everywhere a stage is shown; never a second list. A prototype that runs in Trail is a Working prototype. **Nothing is Deployed** until it is hosted with the owner's approval; running on this computer is not deployment.
- **Changing a stage, promoting or archiving a prototype is the owner's decision.** Never do it because a review finished or a finding was written. There is no control for it in the app, and none may be added.
- **Iterations** are dated entries (`### YYYY-MM-DD What changed`): what changed, what was learned if anything was, and what is still open. Add one in the same commit as a change a visitor would notice.
- **From a review to the record, by hand:** a reviewer copies the summary as Markdown; the owner reads it; what is agreed goes under Iterations with the decision and its reason. A finding is one person's observation until then. Nothing in the app may write to a record.
- A record is private, like the documentation: nothing public may read it. `metadata.json` keeps its seven keys (D-08); a record adds none.
- Editing a record is an edit to the prototype's folder: bump `updatedAt`.

### Self-contained and decomposed

- A prototype lives entirely in its own folder and never imports from another prototype. Shared code goes in `components/` or `lib/` only when at least two prototypes need it.
- Never write one giant file. Keep `page.tsx` thin (~60 lines) and split out:
  - `types.ts`: shared types
  - `data.ts`: mock data, constants, config
  - pure logic files (e.g. `easing.ts`, `search.ts`): testable without React or the DOM
  - one file per meaningful UI component, named descriptively

### Design system

- Always use the shared components and design tokens: `bg-background`, `text-foreground`, `bg-card`, `bg-muted`, `text-muted-foreground`, `bg-primary`, `border-border`, `stroke-primary`, and so on.
- Never hardcode colours: no `bg-black`, hex values or inline colour styles.
- Install shadcn components only when a prototype needs one: `npx shadcn@latest add <name>`. Remove any you stop using.
- Trail's identity is Field Notes (D-19, `docs/design/IDENTITY.md`): warm ink and paper, one signal colour (Blaze), three typefaces.
  - **Signal** (`bg-signal`, `text-signal`, `border-signal`, Button `variant="signal"`) marks selection, focus, the entry marker, "new" and Trail's own mark (the three dots and the blaze, in a header or enlarged on the sign-in page) only, at most one signal action per screen (e.g. Randomize). Never decoration, never status.
  - **Type:** `font-display` (Bricolage Grotesque) for headings and titles, the default sans (Instrument Sans) for text and controls, the `annotation` utility (JetBrains Mono, small, tabular) for numbers, dates, values and tags.
  - **Focus:** one style everywhere, the global 2px signal outline on `:focus-visible`. Don't add `focus-visible:ring-*` or `outline-none`; use `outline-hidden` only where something else shows focus.
  - **States:** hover always has an `active:` twin; selected uses the double signal border (as the tag chips); disabled uses `bg-muted text-muted-foreground`, never opacity alone.
  - A prototype's stage may have its own look through its own scoped tokens (Purple Piano keeps its purple); Trail's chrome around it (header, control panel) stays Field Notes.
- **Check the actual component source in `components/ui/` before assuming a prop exists.** These are Base UI components, not Radix:
  - Use the `render` prop, not `asChild`.
  - `Slider` takes and returns arrays. Pass `value={[n]}`; a bare number renders two thumbs.
  - shadcn defaults are often under 44px (Button `h-8`, the Sheet's built-in close button). Size them up; `ControlPanelLayout` already replaces the Sheet's close button with a 44px one.
  - `tw-animate-css` is **not installed**. Components that use `animate-in`, `fade-in` or `zoom-in` classes (dropdown-menu, select, popover, …) will silently not animate. Rewrite them to use Base UI's `data-starting-style` / `data-ending-style` transitions (as `sheet` does), or ask the owner before re-adding the package.

### Clean and minimal by default

- Start from a single centred column (`max-w-2xl mx-auto`). No sidebars, split panels or tab-heavy layouts unless asked.
- Build only what was asked for. No extra dashboards, charts or views.
- Fewer elements is better; every element must justify itself. Use plain badges over colourful ones and no decorative icons.
- Keep interface copy minimal. Cut captions that restate labels, and hints nobody needs.

### Control panels

- Anything with tunable parameters (speed, colour, size, count) gets a control panel, not scattered inputs.
- Use `ControlPanelLayout` from `components/control-panel/`. It gives you:
  - a side panel from `lg:` up, so the panel never covers the subject;
  - below `lg:`, a **bottom sheet** (the default, `mobile="sheet"`) opened from a bottom bar;
  - **Reset** and **Randomize** (both required), always visible in that bar.
- `mobile="drawer"` (an in-flow drawer; the stage shrinks instead of being covered) is an **exception, not the rule**. Use it only when the user must watch the stage while tuning (Motion Tuner does), and say why in the prototype's HOW_IT_WORKS.md.
- Persist settings with `usePersistentState("<slug>:<name>", DEFAULTS, sanitize)`. `sanitize` must turn any stored value, stale or corrupt, into a valid one.
- Randomize should produce usable results, so use a tamer range than the slider limits where it helps. Randomized motion must never overshoot or bounce; manual controls may go further for deliberate experiments.

### Mobile first

- Everything must work at ~375px wide, with no horizontal scrolling.
- Tap targets are at least 44×44px (`size-11`, `h-11`, `min-h-11`).
- Below `sm:`, buttons are icon-only; labels appear from `sm:` up. Keep the accessible name at every size: `<span className="sr-only sm:not-sr-only">Label</span>` or an `aria-label`.
- No hover-only interactions. Every hover state needs a visible touch equivalent (`active:`).
- Code blocks wrap.
- Modals need visible prev/next or swipe on mobile, not just keyboard shortcuts.

### Light and dark mode

- Design dark-first; dark is the default. Light mode, and Match device (follows the OS), must work too, via tokens.
- Never hardcode a `dark` class on a page; the theme is global.
- Use `useTheme()` / `resolvedTheme` only when behaviour, not just colour, depends on the theme (e.g. canvas or WebGL colours).
- To switch content by theme without a flash, use CSS (`dark:hidden` / `hidden dark:block`), not JS.

### Motion

- Rows or sections the user adds or removes animate their height open and closed. Nothing pops in and makes the page jump; the `grid-rows-[0fr]` → `grid-rows-[1fr]` transition is the simplest way.
- For lists that filter or reorder (like the gallery), wrap the state change in `document.startViewTransition(() => flushSync(update))` and give each item a unique `view-transition-name`. Fall back to an instant update when it's unsupported or with reduced motion. Keep text inputs on their own immediate state. See `components/gallery/gallery.tsx`.
- Use smooth deceleration curves (`ease-out` or `cubic-bezier(0.25, 1, 0.5, 1)`), with no bouncy overshoot in UI.
- Respect `prefers-reduced-motion` (`motion-reduce:` utilities or a `matchMedia` check).
- Verify animations actually run by checking computed styles or `getAnimations()`. Animation utility classes silently do nothing if their CSS isn't imported.

### AI-backed prototypes

- Call models only server-side, through an API route under `app/api/<slug>/`. Never expose keys to the client.
- If a model generates UI or layout, put explicit layout constraints in the system prompt (max columns, no wide tables). Defensive CSS is a backup, not the fix.
- Parse JSON from model output defensively by extracting the first `{...}` block.
- Wrap every API route in try/catch and return proper status codes.
- Every API route checks access itself (see "Access and privacy").

### Storage

- No databases. Use `localStorage` through `usePersistentState`, or follow the same rules yourself:
  - wrap every `localStorage` call in try/catch;
  - load on mount, never during server render;
  - namespace keys per prototype (`trail:<slug>:...`).

### Region

- Days, times, money and typed amounts come from `lib/region.mjs` (C-34): Kuwait time, a 24-hour clock, the day first, dinars with three decimals. Never use the device's time zone, a fixed UTC offset or an `Intl` formatter of your own.
- Store an instant in UTC, and a calendar day as `YYYY-MM-DD`. Never turn one into the other except through the region.

### Review Mode

- Every prototype that runs in Trail has a test plan in `components/review/plans.ts`, and a new prototype gets one in the same change: about three scenarios of two or three tasks, each something the prototype really does, with what it should do, taken from its HOW_IT_WORKS.md. Its header then shows the Review link by itself.
- When a prototype's behaviour changes, change its plan in the same commit. A task's `id` is saved in reviews: keep it only while the task still asks for the same thing, and never reuse one.
- Focus and scrolling move only when a press asked for a new screen (`go()` in `review-mode.tsx`), never because stored reviews appeared or another tab changed them. After an editor or a confirmation closes, focus returns to the control it was opened from (Add a finding, a finding's Edit or Delete), never to one that would save or delete again on a second Enter.
- Anything that deletes a review or a finding asks first (`Confirm` in `parts.tsx`, focus on the button that keeps it), the review in progress included (Discard this review).
- Reviews are kept after sign-out, on purpose (C-38), and the page says so. Don't add them to what sign-out forgets without the owner's decision.
- The summary is copied as Markdown (`summaryMarkdown` in `session.ts`). Text a person typed is escaped and a note of several lines stays one list item; keep both when the format changes.
- Reviews live in the browser only (`trail:review:<slug>`). Never send them anywhere, record anything while a prototype is used, or read or write a prototype's own keys from the review page.
- Never add a score, a rating, a percentage or a pass mark. Findings are a person's observations, not verified defects, and a finished review does not approve anything: keep those sentences on the page.
- A finished review says how its findings reach the record and links to it (`summary.tsx`); keep that panel, and keep it saying that a finding does not change the stage.
- `npm run check:ui -- --only review` runs Review Mode's browser checks alone (a partial run). Its list of plans (`scripts/lib/review-checks.mjs`) names each slug and its number of tasks: update it with the plan.

### Sign-in page

- `app/login/` is open to signed-out visitors, and so is every file it loads. Nothing there may name or show a prototype, a project, a count, an entry number or a cover, and it must not import from `components/covers/` or `components/gallery/` (C-41). Its artwork is its own (`trail-art.tsx`).
- It is an ordinary form posting `password` and `next` to `/api/auth/login`, and must sign in with scripts off. Never move sign-in into a client fetch, a server action or another route, and never keep the password in state or storage.
- A control added there must not contain the word "password" alone in its name without the checks finding the field by its exact label (`{ exact: true }`).

### Covers

- The gallery shows a **cover** for every prototype and project, never a screenshot (C-37). A cover is original artwork about the idea, drawn as SVG in `components/covers/` and registered by slug in `cover.tsx`. A new prototype gets one in the same change; until then it shows Trail's generic plate, and `check:ui` fails.
- A cover is drawn on the 640 × 400 plate with only its own six tokens (`--g`, `--p1`, `--p2`, `--ink`, `--x`, `--hi`), which `covers.module.css` derives from one hue and one accent hue for both themes. No hex values, no text, no external images.
- A cover must never look like the product's interface or like evidence that something works: no fake screens, dashboards, charts of results or numbers. Real screenshots and mock-ups belong on a project's details page, labelled as what they are.
- Keep the subject inside the middle of the plate: the box crops from the centre (`xMidYMid slice`) and never stretches.
- Look at a new cover in both themes, beside the others: it must be its own composition and still belong to the set.

### Thumbnails

- Thumbnails are still captured and served, for public prototypes' link previews and the README; the gallery's cards no longer show them (C-37).

- A new prototype or any visual change means regenerating that prototype's thumbnails (`npm run thumbnails -- <slug>`) in the same change.
- A global style change means regenerating all of them (`npm run thumbnails`).
- If the first screen doesn't show what a prototype does, or looks like another prototype's, say how to take its picture in `scripts/lib/thumbnail-shots.mjs`: the page's width, and what to press first. Only states a visitor can reach.
- Look at the captured images before finishing. A stale thumbnail is worse than none.
- Mark chrome you don't want in thumbnails (headers, toggles) with `data-thumbnail-hide`. Capture emulates reduced motion, so animated prototypes should show a sensible resting state with it on.
- The gallery checks for thumbnails on each request. They are served by `app/thumbnails/[file]/route.ts`: any thumbnail when signed in, and only a public prototype's when signed out.

### Access and privacy

- Every prototype is **private by default**.
- Make a prototype public (`"public": true`) only when the owner explicitly asks, for that specific prototype.
- Public prototypes are served at `/p/<slug>` and render the same `prototype.tsx`. Unknown or private slugs return 404, not a login redirect, so private names don't leak.
- Each public prototype has its own generated route file in `app/p/`. After changing `"public"`, or removing or renaming a public prototype, run `npm run routes` and include the change in `app/p/`. Never edit or add files there by hand.
- Never add a shared dynamic route (`[slug]`) that imports prototypes: it puts private prototypes' code in the files public pages load (D-17).
- When a prototype is public it **must** have both an og:image and an og:video.
- **The production gate (D-16, D-17)** is on in every production build and off in `npm run dev`. It is decided when the code is built (`gateEnabled()` in `lib/access/core.mjs`), so no environment variable can turn it off; never change it to read the environment at runtime, and never set `experimental.allowDevelopmentBuild`. `next dev` answers only requests addressed to this computer. The gate has two layers, and both are required:
  - `proxy.ts` refuses every request without a session, built files included, except the sign-in page, public prototypes and the files those load. That list is made at build time (`lib/access/public-files.mjs`). It also refuses every state-changing request (anything but GET, HEAD and OPTIONS) whose `Origin` isn't exactly `TRAIL_ORIGIN` (D-21).
  - Every private page, layout, template and `generateMetadata` **starts with** `await requireAccess();`. Every API route handler starts with `const denied = await apiAccessDenied(); if (denied) return denied;`, except `POST`, `PUT`, `PATCH` and `DELETE`, which start with `const denied = await apiWriteDenied(request); if (denied) return denied;` (the origin, then the session; D-21). Metadata routes (Open Graph and Twitter images, icons, sitemaps, robots, manifest) start with `await requireAccess();` or `if (!(await hasAccess())) notFound();`, and so does every server action (`"use server"`). Define handlers in the file itself (no re-exports). Static metadata files (an `opengraph-image.png`, an `icon.png`) are allowed only directly in `app/`, generic. Functions that read private data check too (`getPrototypes`). `npm run check:access` parses the code and enforces all of this.
- A prototype's own API lives in `app/api/<slug>/` and follows the same rule. It is not a way to create prototypes; there is none (D-18).
- Never put anything private in `public/`: every file there is open to anyone. Prototype images are imported (they become built files behind the gate); thumbnails live in `thumbnails/`.
- Don't use `next/image` optimisation or `/_next/image`: it is switched off and refused, because it fetches without the visitor's session.
- **Writes come only from `TRAIL_ORIGIN` (D-21).** Every state-changing request, signing in and out included, must carry an `Origin` exactly equal to `TRAIL_ORIGIN`; missing, `null`, malformed and mismatched origins (sibling subdomains too) get 403. Never derive the origin from `Host`, forwarded headers or `Referer`, and never relax the comparison: without `TRAIL_ORIGIN`, every write is refused. The test servers set it to their own address; pass `TRAIL_ORIGIN: ""` to test without it.
- Missing or invalid secrets close Trail completely (503), never open it, and so does a request to another address when `TRAIL_ORIGIN` isn't set. Never add a bypass, a default password or a "gate off" switch for production.
- Signed-in pages, router data and API responses are `private, no-store`. Don't set a public `Cache-Control` on anything private.
- Sessions are bound to the password hash. To change the password or sign everyone out: `npm run password`, replace both values, restart.
- Production source maps stay off.
- The shared Tailwind CSS is open to signed-out visitors (the sign-in page loads it). Never put private text in class names, such as `content-['…']`. Prototype-specific CSS goes in a CSS module, which is gated with the prototype.
- Trail still runs **locally only** until it is hosted and the leak tests have been repeated on the host. Never describe the gate as production-ready before the hosting requirements in C-15 are met (HTTPS, `TRAIL_ORIGIN`, one instance or a shared store for the in-memory sign-in limits, edge rate limiting).
- Never read `Host`, `X-Forwarded-*` or a client address header for a security decision without going through `lib/access/`. A client can forge all of them unless a proxy overwrites them. `npm run start:lan` is for testing on your own phone on a trusted network, with the gate on.

## Workflow

- **Claude handles routine git (D-04):** branches, worktrees, commits, pushes, PRs, watching CI and ordinary merge conflicts. Other agents prepare the change, then stop and report.
- **Ask the owner first, every time:** merging into `main`, deploying, force-pushing or rewriting shared history, changing a security decision, installing tools.
- Check `git status` and review the staged changes before every commit. Never overwrite or discard work you didn't make, including in other worktrees.
- Work on a branch, never on `main`, and open a PR when done. The PR triggers CI (`.github/workflows/ci.yml`): metadata against the base branch, `verify` and `check:ui` (and a preview deployment once hosting exists).
- Never merge into `main` unless the "Checks" job is green on the PR's latest commit. GitHub can't enforce this on the current plan, so check it by hand (D-15).
- Before finishing a prototype, run `npm run finish -- <slug>`. For changes outside a prototype (shared components, `lib/`, scripts, docs), run `npm run verify` (metadata, lint, typecheck, production build) and `npm run check:ui -- --no-build`, plus the test suite for what you touched.
- End every task with a short summary: what changed, how you checked it, and once hosting exists, the preview link so the owner can open it on their phone.
- Record significant implementation decisions in `docs/DECISIONS.md`. `ROADMAP.md` is the central tracker; propose changes to it, but don't make them without the owner's approval.
- A sprint's checklist lives in `docs/SPRINT-2027-01.md`: four states (Complete, In progress, Blocked, Deferred), each completed item with its evidence.
- When something goes wrong and gets fixed, add the lesson to this file under "Lessons". This file should grow over time.
- Scope: follow [docs/SCOPE.md](docs/SCOPE.md). Anything under `docs/future/` is research, not a requirement (D-18).

### Two levels of checking

- **`npm run check:fast`** is for the loop while you work. It compares with the commit where this branch left its base branch (`origin/main`, or `-- --base <branch>`) and prints that commit: every commit since then counts, pushed or not, with everything staged, unstaged and untracked (`scripts/lib/fast-baseline.mjs`). It then always runs the static checks, the unit and tool tests, a production build, and the browser groups `platform`, `sign-in` and `stockroom` (Stockroom's basic checks), and adds the groups the change reaches (`scripts/lib/fast-selection.mjs`). It leaves out Stockroom's reliability groups, the LAN checks and the fixture-build tests, and says so. It runs `check:full` instead, with the same base, when the base can't be resolved, when no file differs (no changed file is never taken to mean little needs checking), or when a changed file is one it doesn't know or anything shared (`lib/`, `scripts/`, `components/ui/`, styles, access, packages, Stockroom's API). On a long branch that touched shared files it therefore always runs the whole verification: that is intended. `-- --dry-run` says what it would run.
- **`npm run check:full`** runs CI's commands in CI's order, with the whole browser suite: the list is `fullSteps` in `scripts/lib/steps.mjs`, and a tool test compares it with `.github/workflows/ci.yml`, so change both together. Its metadata step compares with the base branch (`origin/main`, or `-- --base <branch>`), which is what CI's `--base HEAD^1` means in its merge checkout; a base that can't be found fails. It matches CI's commands, not CI's machine: CI runs on `ubuntu-24.04` with Node 22 and runs the unit tests again on Node 20.11.0. `check:full` runs everything once, on this system and the Node installed here, and prints which; never report it as a CI result or as the Node 20.11.0 run. It is required before a release, after any shared change, and whenever `check:fast` would have been partial for something risky. `npm run finish` always runs the whole browser suite too.
- **A partial run is never evidence.** Only a run whose last line starts `check:ui passed:` covers the suite; a partial one starts `check:ui PARTIAL` and lists what it skipped. Never quote a partial line in `ROADMAP.md`, a PR or a report as if it were whole, and say "focused" or "full" whenever you report a check.
- **CI is always full.** The workflow runs `check:ui -- --no-build` with no selection. `check:fast`, `--only` and `--skip-reliability` are refused when `CI` is set; never add them to the workflow.
- A new browser group is added to `GROUPS` in `scripts/lib/check-groups.mjs` and to `runners` in `scripts/check-ui.mjs`, in the suite's order. Never remove a group, a check or a wait to make a run shorter. A new shared area gets a rule in `fast-selection.mjs` only when its reach is known; otherwise leave it to mean "full".
- Groups run one after another on one server and one browser. Don't run them in parallel: Stockroom's data is shared by every page.

### Authorship

The owner is the sole project owner and the only person named as an author. For every Git operation:

- Commit with the owner's GitHub name and verified no-reply email, as used in earlier commits, set per commit (`git -c user.name=… -c user.email=… commit`). Never change global Git configuration.
- No `Co-Authored-By` lines for Claude or any AI agent. Commit messages, PR descriptions and merge messages never name an AI agent as an author or contributor, and carry no "Generated with" line.
- Never rewrite historical commits just to change their authorship.
- Keep commit messages and PR descriptions accurate about what changed.
- AI tools are development assistance; ownership, technical decisions, review and approval stay with the owner. If the supervisor or company requires AI-assisted work to be disclosed, follow that requirement.

## Suggested libraries

Add these only when a prototype needs them, installed at the repo root:
- 3D / WebGL: three.js, React Three Fiber
- Physics: Rapier, Matter.js
- Charts: Recharts, or plain SVG for sparklines
- Maps: MapLibre GL
- Text layout and typography effects: `@chenglou/pretext`
- Audio and synths: Web Audio API, Tone.js
- AI: Anthropic SDK, server-side only
- UI generated from JSON: json-render or similar
- Browser automation: Playwright (already installed, for thumbnails, visual checks and demo videos)
- Native app wrapper: Capacitor, if a prototype graduates to the App Store

## Lessons

- Base UI `Slider` with a numeric `value` renders two thumbs, because the shadcn wrapper falls back to `[min, max]`. Always pass an array.
- `LayoutProps` / `PageProps` are generated globals. Run `next typegen` before `tsc` (`npm run typecheck` does this).
- A bottom sheet that overlays the stage hides the very thing being tuned. For that case use `mobile="drawer"`; it's an exception, and the sheet stays the default.
- `sr-only` text still appears in `innerText`. To check that something is icon-only, measure its rendered width, not its text.
- View transitions start asynchronously. To check that one ran, await `transition.ready` before reading `document.getAnimations()`; a fixed frame or two is too early.
- Removing `tw-animate-css` breaks shadcn components that use `animate-in` classes, without any error. Check component classes before adding one.
- A check that compares with `HEAD` always passes in CI, where nothing is uncommitted. Compare with the base branch, and fail (don't skip) if it can't be found.
- A bundle-leak test must be shown to fail. Turbopack resolves `import()` with a constant slug to one file, so only a slug it can't predict (a param or header) reproduces the shared-route leak.
- `npm ci --dry-run` still deletes `node_modules` (npm 10), even though it installs nothing. Don't use it to check the lockfile; run `npm ls` instead, or `npm ci` in a separate clone. If `eslint` or `playwright` suddenly can't be found, run `npm ci`.
- A page that reads no request data is prerendered at build time. An access check that returns before reading the cookie gets baked into that page (it became a permanent redirect). Read the cookie first, and check `next build` marks gated pages `ƒ` (dynamic).
- Fonts and images in built CSS are named relative to the CSS file (`url(../media/x.woff2)`). A crawl that only matches `static/media/…` misses them.
- Next's `.env` loader expands `$name` inside values, so a password hash with `$` separators breaks silently. Trail's hashes use colons.
- In `proxy.ts`, a redirect needs an absolute URL. Build it from the request's Host header: 127.0.0.1 and localhost are different cookie hosts, and a redirect between them loses the session.
- A negative test only counts if the broken version still compiles. A mutation that fails `tsc` makes the test fail for the wrong reason.
- Next.js keeps any `X-Forwarded-For`, `X-Forwarded-Host` and `X-Forwarded-Proto` a client sends (it only fills in a missing `X-Forwarded-For`). On a server without a proxy, a rate limit keyed on the forwarded address lets anyone lock out anyone. Use a configured trusted header, and a configured origin (`TRAIL_ORIGIN`) for anything security-related.
- A background `( … ) &` inside a backgrounded Bash call is killed when the outer shell exits. Run a mutation test in the foreground, with a `trap` that restores the files.
- `next start` keeps any `NODE_ENV` it is given (it only warns), so a check of `NODE_ENV` at runtime is not a build check: a production build started with `NODE_ENV=development` served everything. Next replaces `process.env.NODE_ENV` in compiled code (even `process.env["NODE_" + "ENV"]`), but not through an alias such as `env.NODE_ENV`. When writing a negative test for this, put back the exact old code: a near copy may be compiled away and prove nothing.
- A focus outline on a visually hidden element is never seen. Base UI's `Slider` focuses a clipped `<input>`, so the outline goes on the thumb with `has-[:focus-visible]:`. Check focus by what is visible, not by the focused element's styles.
- `transition-colors` fades `outline-color` too, from the element's text colour. Wait for `getAnimations()` to finish before measuring a focus outline, or a selected (inverted) button reads 1:1.
- "№" (U+2116) is not in JetBrains Mono's latin subset; it fell back to another font with no error. Load the cyrillic subset too, and check `document.fonts` covers a glyph you rely on.
- Contrast read while a theme transition runs is wrong. Measure with `reducedMotion: "reduce"` and after the theme settles, from computed colours composited over what's behind (`scripts/lib/identity-checks.mjs`).
- Tailwind only sees whole class names in source. `border-[${tint}]` generates nothing; write each class out literally.
- `Date.now()` in a server component fails lint as impure. Read it in a small named helper (`requestTime()` in `app/page.tsx`).
- With the gate on, a file route such as `app/icon.svg` answers 401 to a signed-out visitor, so the sign-in page has no favicon. The favicon is a data URL in the root layout's metadata, which needs no gate change.
- A 404 that reads the session becomes dynamic, and Next puts random IDs in each response, so private and unknown addresses no longer give byte-identical pages. Keep `app/not-found.tsx` static.
- Next 16 answers an RSC request without its `_rsc` cache-busting parameter with a 307 to the URL with it. A test that fetches RSC data must follow it, or it checks an empty body.
- Giving the test servers a default `TRAIL_ORIGIN` silently changed what older tests written for it unset were testing; one was caught only because it asserted the outcome. A test about a missing setting must make it missing explicitly.
- Next answers a trailing-slash URL with a 308 before `proxy.ts` runs, for every method. It changes nothing, so a test that sends writes to such a URL must allow it.
- Next rewrites a redirect's `Location`: same-origin becomes relative, and a loopback one becomes `localhost` when `X-Forwarded-Proto` disagrees. Test where a redirect leads (its host stays on this computer or `TRAIL_ORIGIN`), not its exact text.
- JSDoc in a `.mjs` file imports types with `/** @import { X } from "./types.mjs" */`, naming the `.mjs` path: TypeScript resolves it to `types.d.mts`. Naming the `.d.mts` file itself fails with TS2846.
- Next streams a Suspense boundary's content into a hidden `<div hidden id="S:…">` outside `<main>` and moves it in a moment later; on a cold server, after network idle. A check that waits for loading to finish (`aria-busy`) must look at the whole page, hidden elements included, or it passes before the content is even shown.
- Playwright's `getByText("60 products")` matches any text containing it ("the original 60 products back"). Use `{ exact: true }` for counts and short labels.
- A stretched link (`after:absolute after:inset-0`) makes the row clickable, but the 44px check measures the link's own box. Give the link itself `min-h-11`.
- Base UI moves focus into a dialog a frame after it appears. Wait for `document.activeElement` to move (`waitForFunction`) before checking it.
- The build tests copy the app without the real prototypes. A prototype's own API (`app/api/<slug>/`) imports from its folder, so the fixtures leave those out too (`scripts/lib/fixture.mjs`); otherwise every fixture build fails with "Module not found". Stockroom was the first prototype with an API.
- `next dev` (Next 16) writes an `AGENTS.md` with its own agent rules and upgrade reminders, which compete with this file and with "ask before upgrading". `agentRules: false` and `experimental.agentUpgrade: false` in `next.config.ts` turn both off. Never commit a generated `AGENTS.md`. The docs it pointed to are still there: `node_modules/next/dist/docs/` matches the installed Next version.
- A test that plants an option by adding a new key to an object literal is silently undone if the object already has that key later on: the later one wins. Plant it inside the existing object and assert the file changed (`access-hardening.build.test.mjs`, `allowDevelopmentBuild`).
- A view transition that a newer one interrupts rejects its `ready` promise ("Transition was skipped", an `AbortError`), and an unhandled one is a page error. Typing in a filter did it with keys arriving within one frame. Catch only `AbortError` and `InvalidStateError` on `ready`: an error in the update itself must still surface. A check that waits on `ready` handles the rejection itself, so watch `finished` instead.
- A `min-h-11` wrapper around a control makes the row 44px tall, not the control. Presses go only to the element under the pointer, and Base UI's slider control was 4px tall. Size the element that handles the press, and check it by pressing off-centre, not by measuring the row.
- A toast confirms the write, not what refreshes afterwards. Stockroom's toast follows the POST, but lists and filters change only when the reload that follows returns (`onChanged` → `stock.reload` → `GET /products`). Reading the filter straight after the toast failed 1 run in 6. Wait for that response (the first GET after the POST), then for the element it renders, never a fixed sleep; holding the GET in `page.route` makes the race happen every time.
- A browser gives a page some APIs only in a secure context: HTTPS, `localhost` and `127.0.0.1`. On a plain-HTTP LAN address (`npm run start:lan`) `crypto.randomUUID` is undefined, so Stockroom's Record did nothing on a phone, while every check passed, because they all ran on `127.0.0.1`. Use `crypto.getRandomValues` (it works everywhere), and check anything a phone must do on a non-loopback HTTP origin too: `scripts/lib/lan-checks.mjs` maps a private address to this computer with Chromium's `--host-resolver-rules`.
- A dynamic page that reads a file by a slug from the URL must look the slug up in the discovered prototypes first and read by the name discovery returned, never by the one asked for. `getPrototypeDoc` does this; the access tests send encoded `../` paths to prove it.
- `fetch` resolves `..` and `%2e%2e` in a path before sending, so `/how-it-works/..` requests `/`. A traversal test has to encode the slash (`..%2f`) to reach the route at all.
- Two new prototypes on one branch each lack a number until finished. A command that refuses to number one while another is unnumbered deadlocks; `npm run finish` numbers its own and reports the other.
- `clip-path` on a control also clips its focus outline. Draw the shape on a layer behind the content instead (`.part` in `components/nightwire/theme.module.css`), and give a sloping outline more inset than a straight one, or it looks too thin.
- A check that expects one gallery card for a search breaks when a new prototype also matches ("tune" found Motion Tuner and Nightwire Tuner). Check which card was found, by its address, not how many.
- Clearing data on sign-out from the button's own script misses tabs that aren't listening and presses made before scripts load. Let the server's answer say it happened (a cookie with a new id), and compare it before every read, not only in an event listener.
- Refusing a request doesn't stop another copy of it that is still on its way. Remember the refused id, or the copy succeeds as soon as whatever blocked it changes.
- Changing a pull request's base doesn't rerun CI: the workflow starts on new commits only. After a stacked PR is pointed at `main`, its green check is from before; push a commit, or close and reopen the PR, and wait for the new run.
- An idempotency key must belong to what the user means to do, not to one version of a form. Stockroom made a new id on every edit, so a retry after a lost answer, with a note added, recorded the delivery twice. Keep the id until an answer settles it, and have the server refuse the same id with different content.
- `ticket` or `live` guards are needed on every load of the same state, refreshes included. Stockroom guarded the first load of a product but not the reload after a save, which then replaced the next product.
- When a focused element is removed inside a Base UI dialog, the dialog moves focus to itself a moment later, over a `focus()` made in the new element's mount effect. Focus something that stays mounted before the element goes.
- A check that a toast covers no button must first put the button where the toast was. Stockroom's passed on the broken build until Record was scrolled to the sheet's bottom edge. Run a new regression check against the old build too.
- Keeping an idempotency key until it is settled isn't enough: tie it to what was sent, not to the form. Stockroom's Clear kept the old id, so a genuine second delivery of the same size went out under it, was answered as a repeat, and the page said "Received" while the stock didn't move. The check that asserted the toast passed. Assert the figure on the server, and treat a replayed answer as its own case.
- An answer may only touch the draft that asked. "Is the form still mounted?" isn't that question: after Cancel and Edit it is a different draft in the same form. Mark the draft with a token per attempt and compare it when the answer comes, before writing, closing or focusing.
- A held request in a check must be answered by the server before the check goes on. `hold` signalled when the request reached the browser's route, so a reset overtook it and the check tested a refusal instead of a late success.
- A version sent for optimistic locking must be the one the user was looking at when they decided, stored with their input. Stockroom sent the version shown at the time of sending, so after a reload a count silently undid someone else's shipment, and the server's check never fired.
- Decide what an answer settles by an allowlist of the server's own codes, not by its status. A 409 or 404 page from something in between, or a 200 cut off part-way, says nothing about whether the change was saved.
- Pressing a button isn't its outcome. Stockroom dropped its record of a delivery on its way when Sign out was pressed; the sign-out failed, and the page then called the delivery "not recorded". Act on the evidence (here, the new id in the cookie).
- Moving focus to a button that repeats an action makes a second Enter repeat it. Focus the message instead, and check by pressing Enter several times.
- Fix a class of defect, not the form it was found in. The repeated-Enter fix above went into two forms; the product review and the categories had the same fault, and the next review found them. Search for every place that moves focus to a button or a filled-in form.
- Closing a message must reset only what it is about. Stockroom's "Done" emptied the form with the default form, so the movement type went back to Received and the next count was added to the stock.
- News that only the user can settle needs a place of its own. "Not recorded" shared one field with validation errors, so the next stray Enter replaced it.
- Compare values as they are saved, with the server's own tidying shared, never as typed: "2.5" and "2.50", or two spaces and one, looked like someone else's change.
- `getByLabel` also finds the hidden copy of a control that Next streams on a cold server; `getByRole` skips hidden ones.
- Playwright's `waitForLoadState("networkidle")` returns at once if the page has been idle before. Count the requests under way instead.
- Playwright's `dblclick()` sends both clicks at once, before the page can change. A person's second click comes 100–300 ms later, on whatever has moved under the pointer by then: click twice at the same coordinates with a pause, at several widths, as a button lands under the pointer at some widths only.
- When an answer settles several requests at once, say what became of each, on every branch. Stockroom told the user about the entries that were never saved only when the new one succeeded, not when it was refused because one of them had been.
- "The version is older, so it can't be applied" has to be checked per request, not per form: a request sent again automatically carries the newer version.
- A guard against accidental presses must let the same button be pressed again: "Record", "Saving…" and "Record" are one button.
- Time a press by the event's `timeStamp`, not by the clock when it is handled: a busy page handles a quick second click late, and it then looked deliberate.
- React can turn one button into another in place ("Review" became "Replace with mine", the same element). "The same button" means the same element with the same label.
- A mutant that survives may mean a blind check, not a missing one. Stockroom's held-Enter check watched for a new `<li>`, but React keeps the `<li>` and adds only the form inside it.
- A guard inside a dialog doesn't cover the moment it opens or closes. The second click of a double click on a row pressed Record in the sheet that opened over it, and one on Close pressed Sign out behind it. Guard the page, and go by what is reachable at the spot.
- Checks that all run with reduced motion never see what motion breaks. During a view transition the browser captures the whole page and takes every click, and `elementFromPoint` answers `<html>`: Stockroom's press guard then took every filter for new. Run anything about pressing with motion on and off, and keep the root out of the transition (`view-transition-name: none`).
- `history.back()` takes effect later. Called again before it lands, it goes back twice and leaves the page.
- Playwright's `mouse.click` with `clickCount: 2` sends two clicks. For the second half of a double click, use `mouse.down` and `mouse.up` with the count.
- A real press lasts about 80 ms, so the page can change between its start and its end, and its click then goes to neither button. Checks that send both at once miss it. Playwright's own mouse waits for the next frame: send raw input through CDP to press while the page isn't drawing.
- A listener that sends a click on hears that click too. Stockroom's handed on the next one from inside the first, so they ran in the wrong order. Ignore events with `isTrusted` false there.
- A job that hits its time limit reads "cancelled", not "failed". Look at how long the steps took, and read the log: a check may have failed as well.
- When every mutant is caught, check that the unchanged code passes too. A failing control makes every mutant look caught.
- Next turns certain file names anywhere under `app/` into routes: a component in a prototype called `icon.tsx` became a favicon route and failed the build, though types, lint and `next dev` were fine. The same goes for `apple-icon`, `opengraph-image`, `twitter-image`, `sitemap`, `robots`, `manifest`, `loading`, `error`, `template`, `layout` and `route`. Name the component something else (`icons.tsx`).
- A `<meta>` rendered by a client component must have the server's value while hydrating. With any other, React leaves the server's tag and adds a second one, and the browser may use the wrong one. Change it after mount, and test after a reload, not only after a press.
- News shown only in a toast goes with the page. Stockroom said "Received" in a toast and emptied the form after Sign out had been pressed; the sign-out failed, and the page came back empty and silent. Keep what only the user can be told with the data that outlives the page, and let the rule that clears that data decide who may see it.
- Playwright reads nothing from a page while a route is holding its navigation: `locator.count()` waits without a timeout. Watch such a page from outside, by its requests (`page.waitForRequest`).
- A file that a server component imports from must not also import a client-only API. Shared card class names lived in `prototype-card.tsx` (which uses `useLinkStatus`); the server-rendered project card imported them and the page failed to compile, though lint and `tsc` passed. Put shared constants in a file of their own (`components/gallery/card-styles.ts`).
- A check runner that stops at the first thrown error hides every group after it, and one that carries on regardless turns a dead server into a hundred false failures. Catch per group, then ask whether the server and browser still answer before going on (`runGroups`).
- A summary line that looks the same for a partial run and a whole one will be quoted as evidence sooner or later. Give the partial one a different first word.
- `getByRole("button", { name: "Cancel" })` matches any button whose name contains "cancel", in any case: it also found "Add a finding on … Find and cancel a booking". Use `exact: true` for a button's whole name.
- Chromium on Windows puts `\r\n` on the clipboard. Split copied text on `/\r?\n/` before comparing lines.
- Content that arrives after hydration moves the page twice: the browser restores the scroll position against the short first page and stops short, and scroll anchoring then follows whatever stayed mounted. Review Mode holds the height until storage is read and turns anchoring off (`[overflow-anchor:none]`). Check a reload from a scrolled position, not from the top.
- `String.replace(a, b)` reads `` $` ``, `$'` and `$&` in `b`. A script that pastes code into a file must pass a function: `replace(a, () => b)`.
- A check that takes the first `[aria-expanded]` on the page breaks when the header gains a menu: Motion Tuner's measured its drawer against the theme button. Look inside `main`, or by the control's name.
- Playwright's `getByLabel("Password")` also matches a button whose `aria-label` is "Show password": a label is matched as a substring, on any element. The sign-in redesign would have broken three Stockroom waits with a strict-mode error. Find a field by its exact label.
- `preserveAspectRatio="xMidYMid slice"` in a wide, short box shows only the middle of the drawing: a band 768 wide and 160 tall showed a fifth of the sign-in artwork's height and cut its subject off. Keep the subject in the middle quarter, and look at the narrowest and the widest box before deciding it is composed.
