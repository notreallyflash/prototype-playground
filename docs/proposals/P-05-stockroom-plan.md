# Stockroom: implementation plan

**Status:** revised for the owner's review, 2026-12-22. Field Notes (D-19) is merged (PR #10). The owner's four decisions (2026-12-22) are in §12 and are applied throughout. Implemented and merged since (PR #13, `88f53f2`, 2026-12-22); the plan is kept as written.

**Sources of truth:** D-20 and [P-05-stockroom.md](P-05-stockroom.md). Where this plan differs from P-05, §13 says so and why.

**Product:** Stockroom, inventory and operations management for an operations lead running stock for a small team. They check stock on a phone in the stockroom and do admin at a desk.

**Limits:** no new npm dependency; Node 20.11 stays the minimum (§12.2); Field Notes is the only visual language (no second design system); the access rules (C-15) and public routes (C-14) are unchanged, apart from the approved write-origin check (§5a, D-21); Stockroom stays private (`"public": false`); no database (D-20: shared in-memory demo data); prices in GBP only.

---

## 1. Workflows

Each workflow names its screen, its API call and the states it must show.

| # | Workflow | Where | API | States |
|---|---|---|---|---|
| W1 | **Morning check:** what needs attention, how long stock lasts | Overview figures → filtered list | `GET /products` | loading, error + retry |
| W2 | **Receive a delivery:** "Received +24", optional note (supplier, order no.) | Product sheet → Record | `POST /products/{id}/movements` | saving, inline errors, success toast |
| W3 | **Stocktake correction:** "Counted 17"; Stockroom logs the difference | Product sheet → Record → Counted | same, with `version` | conflict (409) if stock moved since the sheet opened |
| W4 | **Ship or adjust:** shipped −q (order, internal use); adjusted ±q (damaged, lost, found, correction) | Product sheet → Record | same | 409 if shipping more than is on hand |
| W5 | **Find something:** search name or SKU; filter by category and status; sort by name, level, days left, value | List toolbar; state in the URL | none (client-side over the loaded list) | no results + clear filters |
| W6 | **Maintain the catalogue:** add and edit products; add and rename categories | "Add product"; sheet → Edit; Categories sheet | `POST /products`, `PATCH /products/{id}`, `GET/POST /categories`, `PATCH /categories/{id}` | inline errors, duplicate SKU or name (409), stale edit (409) |
| W7 | **History:** every movement with its reason and note, newest first (no user names: v1 has no users); 30-day sparkline | Product sheet | `GET /products/{id}` | empty history |
| W8 | **Reorder:** suggested quantity and estimated days left on every low or out product | List row and card; sheet | derived on the server (§3) | "not enough history" when there's no usage |
| W9 | **Reset demo data** | Data notice under the header | `POST /reset` | inline confirm, then reload |

No direct edit of a stock level exists anywhere (D-20.4): the level is always the sum of movements.

## 2. Data model

`app/prototypes/stockroom/types.d.mts`: type declarations only, with no runtime code, shared by the TypeScript components and, through JSDoc imports, by the `.mjs` logic (§8). Money is in integer pence (GBP); quantities are integers; dates are ISO strings in UTC.

```ts
type Unit = "each" | "box" | "pack" | "kg" | "litre" | "metre";

type Category = {
  id: string;          // "c_01"… deterministic
  name: string;        // 1–40 chars, unique (case-insensitive)
  version: number;     // starts at 1, +1 on every change
};

type Product = {
  id: string;          // "p_001"…
  sku: string;         // /^[A-Z0-9][A-Z0-9-]{2,19}$/, unique; stored uppercase
  name: string;        // 1–80 chars
  categoryId: string;
  unit: Unit;
  unitCost: number;    // pence, 0–10_000_000 (£100,000)
  reorderPoint: number;// 0–100_000
  createdAt: string;
  version: number;     // +1 on every edit AND every movement
};

type MovementType = "received" | "shipped" | "adjusted";
type Reason =
  | "delivery" | "customer-return"            // received
  | "order" | "internal-use"                  // shipped
  | "damaged" | "lost" | "found" | "correction" | "stocktake"; // adjusted

type Movement = {
  id: string;          // "m_000001"…
  productId: string;
  type: MovementType;
  quantity: number;    // signed change: received > 0, shipped < 0, adjusted ≠ 0
  reason: Reason;
  note?: string;       // ≤ 200 chars
  countedLevel?: number; // only for reason "stocktake": what was counted
  at: string;          // ISO timestamp
};

// Derived on the server for every response, never stored:
type StockStatus = "in-stock" | "low" | "out";
type ProductView = Product & {
  level: number;
  status: StockStatus;
  dailyUsage: number | null;  // average units shipped per day, last 30 days
  daysLeft: number | null;    // null: no usage in 30 days
  suggestedReorder: number;   // 0 unless low or out
  stockValue: number;         // level × unitCost, in pence
};
```

"Counted 17" is stored as an `adjusted` movement with reason `stocktake`, `quantity` = 17 − level, and `countedLevel` 17, as P-05 describes. A count that matches the level is still recorded (quantity 0 is allowed only for stocktake), because "counted and correct" is useful history.

## 3. Stock rules (`stock.mjs`, pure)

All constants live in `data.mjs`, so they're easy to tune and test.

- **Level** = sum of `quantity` over the product's movements. Kept as a running total in the store; recomputed in tests to prove they agree.
- **Daily usage** = units shipped (reasons `order`, `internal-use`) in the last 30 UTC days ÷ 30. Adjustments don't count as usage: a write-off isn't demand. `null` if nothing shipped.
- **Days left** = `floor(level / dailyUsage)`; `null` if usage is `null`; 0 if level ≤ 0.
- **Status:** `out` if level ≤ 0; `low` if level ≤ reorderPoint, or daysLeft ≤ `LEAD_TIME_DAYS` (7); otherwise `in-stock`.
- **Suggested reorder** (only when low or out) = `max(0, ceil(target − level))`, where target = `max(2 × reorderPoint, ceil(dailyUsage × COVER_DAYS))` and COVER_DAYS = 30. Enough for a month of usage, and never below twice the reorder point.
- **30-day series** for the sparkline: the level at the end of each of the last 30 UTC days.
- **Overview figures:** products needing attention (low + out), total stock value, movements in the last 7 days.

## 4. Seed data (`seed.mjs`, pure, deterministic)

- A fixed seed and a small PRNG (mulberry32, about 10 lines, no dependency).
- 6 categories (Packaging, Cleaning, Office, Safety, Kitchen, Tools) and 60 products with realistic names, SKUs, units, costs and reorder points from hand-written tables in `data.mjs`. Unit costs are realistic UK trade prices in pence.
- 90 days of movements: weekly deliveries, daily shipments with per-product demand, a few damaged or lost adjustments, and a stocktake on day 60. Tuned so the overview always shows a mix: about 8 low, 3 out, the rest in stock.
- **Clock:** the seed takes `today` (UTC midnight) as input and dates everything relative to it. So "this week" and "days left" stay realistic whenever the server starts, while every number and shape is identical from day to day. That keeps tests and thumbnails stable. Tests inject a fixed `today`.
- No movement may take a level below zero; the generator checks this, and a unit test proves it.

## 5. Server

### Store (`server/store.mjs`)

- One store per server process, kept on `globalThis` under `Symbol.for("trail.stockroom.store")`. Next bundles each route separately, so a plain module-level variable would give each route its own copy. `globalThis` also survives hot reload in dev.
- Created and seeded on first use. `reset()` reseeds.
- Holds categories, products, movements (append-only) and a running level per product.
- **Idempotency:** each movement request carries a client `requestId` (a `crypto.randomUUID()`). The store keeps the last 500. A repeat returns the original movement with 200 instead of recording it twice, so a double tap or a retried request is safe.
- **Size cap:** at most 20,000 movements per process. Past that, writes get 503 with "Demo data is full; reset it", so a runaway client can't exhaust memory.
- Everything the store does is synchronous, so there are no races within one Node process.
- **Kept off the client:** the server modules are plain `.mjs`, so Node's test runner can import them, and `server-only` can't go in them: outside Next its entry file throws. Instead the only door in is `server/index.ts`, which starts with `import "server-only"` (Next resolves it; nothing is installed) and re-exports the store and handlers. Route files import only that file, so a client import of server code fails the build. An ESLint `no-restricted-imports` rule forbids importing `server/*.mjs` from anywhere but `server/index.ts` and the tests.

### Handlers (`server/handlers.mjs`)

Pure functions `(store, input, now) → { status, body }`. All logic and all status codes live here, so they're unit-tested without Next.

### Validation (`server/validate.mjs`)

Hand-written, no dependency. Each validator returns either a value or `fields: Record<string, string>` with a plain-language message per field ("SKU is already used by Bin liners 50L"). Unknown keys are rejected; strings are trimmed; SKUs are uppercased.

### Route files (`app/api/stockroom/**/route.ts`)

Thin. Each handler, in order:
1. the access guard as the first statement, which `check:access` enforces:
   - `GET`: `const denied = await apiAccessDenied(); if (denied) return denied;` (C-15, unchanged);
   - `POST`, `PATCH` (and any future `PUT`, `DELETE`): `const denied = await apiWriteDenied(request); if (denied) return denied;`, which checks the origin and then the session (§5a);
2. for writes, `Content-Type: application/json` (otherwise 415);
3. read the body with a 16 KB limit (otherwise 413), parse JSON (otherwise 400 `invalid_json`);
4. call the handler inside try/catch; unexpected errors become 500 `internal` with no detail leaked; the error is logged on the server.

`private, no-store` is already applied to API responses by the gate (C-15). Next answers 405 for methods a route doesn't export.

## 5a. Write protection: exact origin (D-21, approved 2026-12-22)

Built first, in its own PR, because it changes the shared access layer (§10). Stockroom is its first user.

**The rule.** Every state-changing API request (`POST`, `PUT`, `PATCH`, `DELETE`) must carry an `Origin` header exactly equal to the configured `TRAIL_ORIGIN`. `GET`, `HEAD` and `OPTIONS` are unaffected.

- **Compared exactly**, as strings, with the value `readOrigin()` already normalises (`new URL(TRAIL_ORIGIN).origin`: scheme, host and port only). No parsing of the request's `Origin` beyond that comparison, so there is no "close enough".
- **Refused (403):**
  - a missing `Origin`;
  - `Origin: null` (sandboxed frames, some redirects, `file:`);
  - a malformed value: a path or trailing slash, whitespace, user info, different letter case, anything that isn't byte-for-byte the configured origin;
  - another scheme or port (`http://` against `https://`, `:8443`);
  - **sibling subdomains and look-alikes:** `https://app.<domain>`, `https://<domain>.evil.example`, the parent domain;
  - in addition, a `Sec-Fetch-Site` header that is present and not `same-origin`, even with a matching `Origin` (defence in depth, as the sign-in routes do; it never replaces the `Origin` check).
- **No substitutes.** `Host`, `X-Forwarded-Host`, `X-Forwarded-Proto` and `Referer` are never read for this decision. When `TRAIL_ORIGIN` is unset, every write is refused with 403 `origin_not_configured`, even from the loopback address; reads still work.
- **Order:** origin first, then the session. A cross-origin write gets 403 whether or not it carries a session; a same-origin write without one gets 401.
- **Response:** `{ "error": { "code": "cross_origin" | "origin_not_configured", "message" } }`, `private, no-store`, and the reason logged on the server without the header values.

**Where it lives.**
- `lib/access/core.mjs`: `writeOriginProblem(config, method, headers)`, pure, returning `null` or a reason. Unit-tested with no server.
- `lib/access/server.ts`: `apiWriteDenied(request)` reads the config, calls it, then runs the existing session check.
- `scripts/check-access.mjs`: an exported `POST`, `PUT`, `PATCH` or `DELETE` handler must start with `const denied = await apiWriteDenied(<its request parameter>); if (denied) return denied;`. `apiAccessDenied()` alone is no longer enough for a write. `GET` handlers are unchanged.

**Local use.** A local production server (`npm start`, `check:ui`, the thumbnails script) must set `TRAIL_ORIGIN` to the address the browser uses, e.g. `TRAIL_ORIGIN=http://localhost:3000` in `.env.local` (already a valid value). The test helper `startGatedServer` sets it to its own loopback URL. `npm run dev` follows the same rule, so Stockroom's writes in dev also need it; the 403 message says exactly what to set. `.env.example` and the README are updated to say this.

**Scope note (for the owner, §12.1).** The sign-in and sign-out routes are state-changing too. They already check `Origin` and `Sec-Fetch-Site`, but differ from this rule in two ways: with `TRAIL_ORIGIN` unset they trust the loopback address taken from `Host`, and they accept a missing `Origin`. Bringing them onto the same rule is the consistent reading of "all state-changing API requests", but it means a local production server can't be signed into without `TRAIL_ORIGIN`. This plan does that in the same PR only if the owner confirms.

## 6. API contract

Base path `/api/stockroom`. Success: `{ "data": … }`. Failure: `{ "error": { "code", "message", "fields"? } }`, except 401, which comes from the shared guard as `{ "error": "Sign in to Trail first." }`. The client treats any 401 as "signed out" whatever the body.

| Method and path | Request | Success | Errors |
|---|---|---|---|
| `GET /products` | query (optional, same as the UI's URL): `q`, `category`, `status`, `sort`, `dir` | 200 `{ data: { products: ProductView[], categories: Category[], overview: { attention, stockValue, movementsThisWeek } } }` | 400 bad query |
| `POST /products` | `{ sku, name, categoryId, unit, unitCost, reorderPoint, openingLevel? }` | 201 `{ data: ProductView }`; an opening level becomes the first movement (note below) | 400 `validation_failed` + fields; 409 `duplicate_sku`; 404 `category_not_found` |
| `GET /products/{id}` | none | 200 `{ data: { product: ProductView, movements: Movement[], series: number[] } }` (movements newest first, 90 days) | 404 `not_found` |
| `PATCH /products/{id}` | `{ version, …any of sku, name, categoryId, unit, unitCost, reorderPoint }` | 200 `{ data: ProductView }` | 400; 404; 409 `version_conflict` with `{ current: ProductView }`; 409 `duplicate_sku` |
| `POST /products/{id}/movements` | `{ requestId, type, quantity, reason, note?, version? }`; for a stocktake: `{ requestId, type: "adjusted", reason: "stocktake", countedLevel, version }` | 201 `{ data: { movement, product: ProductView } }`; 200 for a replayed `requestId` | 400 (type/reason mismatch, quantity out of range); 404; 409 `insufficient_stock` (shipping more than on hand); 409 `version_conflict` with `{ current }` (stocktake, or any movement that sends a version) |
| `GET /categories` | none | 200 `{ data: (Category & { productCount })[] }` | none |
| `POST /categories` | `{ name }` | 201 | 400; 409 `duplicate_category` |
| `PATCH /categories/{id}` | `{ version, name }` | 200 | 400; 404; 409 `version_conflict` / `duplicate_category` |
| `POST /reset` | `{}` | 200 `{ data: { resetAt } }` | none |

Every route: 401 signed out. Every write: 403 `cross_origin` or `origin_not_configured` (§5a), checked before the session; 413; 415. Any route: 500.

*Opening level note:* a new product may set `openingLevel`; it is recorded as its first movement (`received`, reason `delivery`, note "Opening stock"), so even the first level comes from a movement.

**Why versions only where they matter:** received and shipped are relative changes, safe to apply on top of someone else's (two deliveries both add up). A stocktake sets an absolute number, so it must know the level it was based on: it always sends `version`, and a mismatch is a 409 that shows the new level. Product and category edits always send `version`.

## 7. Interface

### Layout

- `max-w-5xl` (approved in D-20.3), Field Notes throughout: `PrototypeHeader`, `font-display` headings, `annotation` for SKUs, quantities, dates and money (mono, tabular).
- **Headings:** the prototype header already shows the title, so the page has one sr-only `h1` "Stockroom" and an `h2` per section (Overview, Products); the overview has no visible title of its own.
- **Data notice** (annotation, muted, always visible): "Demo data, shared by everyone signed in. Resets when the server restarts." plus **Reset demo data** (inline confirm: "Reset all changes? Reset / Cancel", height-animated open).
- **Overview:** three figures as links: "8 need attention", "£12,480 in stock", "143 movements this week". Each sets the list's filter or sort. Plain ink figures in the display face; nothing in them is signal-coloured.
- **Money:** GBP only, formatted by one pure helper (`format.mjs`) with `Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" })`: £12,480 in the overview (whole pounds), £2.35 for unit costs. Dates use `en-GB` ("21 Dec"). Inputs take pounds and pence ("2.35") and store pence; no other currency exists anywhere.
- **Toolbar:** search input; category as a native `<select>` (styled with tokens; Base UI's Select depends on `tw-animate-css`, which isn't installed); status chips (All, Low, Out) in the gallery's tag-chip style; sort `<select>`; **Add product** (default ink button).
- **List:** a `<table>` from `md:` (name + SKU, category, level, days left, suggested reorder, value), cards below `md:` (name, SKU, level, status word, days left, suggestion). Same data and the same tap target (opens the sheet) in both. Row and card hover/active tint as on gallery cards.
- **Product sheet** (`Sheet`, already installed): a side panel from `lg:`, a bottom sheet below (the ControlPanelLayout pattern without Reset/Randomize). The URL holds `?product=p_012`, so a sheet can be linked and Back closes it. Sections: level and status, sparkline (plain SVG, `stroke-foreground`), **Record** form, history, **Edit**.
- **Record form:** a segmented choice (Received / Shipped / Adjusted / Counted), quantity (`inputMode="numeric"`), reason (options depend on the type), note. A live line explains the result: "Level 17 → 41". Counted shows "Counted 17: −3 (stocktake)".
- **Categories:** "Manage categories" at the foot of the category select opens a sheet: list with product counts, rename inline, add.

### States

| State | Shown as |
|---|---|
| Loading | Skeleton rows/cards with the real layout (no shimmer when reduced motion is on); `aria-busy` on the list |
| Empty catalogue | "No products yet." + Add product |
| No results | "No matches." + Clear filters (the gallery's empty state) |
| Request error | Inline "Couldn't load stock." + Try again; the last data stays visible when a refresh fails |
| Saving | The submit button shows "Saving…", disabled; inputs stay editable |
| Validation | Per field, with `aria-invalid` and `aria-describedby`; focus moves to the first invalid field |
| Conflict (409) | Inline in the form: "Stock changed since you opened this: the level is now 12." + Review (refreshes the sheet, keeps the typed values) |
| Insufficient stock | Inline on quantity: "Only 9 on hand." |
| Success | A toast in a polite live region: "Received 24 × Bin liners 50L. Level 41." Plus the history row animates in (height, as CLAUDE.md asks) |
| Signed out (401) | "You've been signed out." + Sign in link to `/login` |

The toast is a ~40-line component in the prototype folder (`role="status"`), not `sonner`, which would be a new npm dependency.

### Status display

Decided by the owner (§12.3): D-19 takes precedence over P-05.

| Status | Word | Shape | Colour |
|---|---|---|---|
| In stock | "In stock" | filled dot | muted foreground |
| Low | "Low" | half dot | foreground (no colour) |
| Out | "Out" | empty ring | **red**: the `destructive` token, the only coloured status |

- The word is always shown; colour and shape are never the only signal (WCAG 1.4.1). Shapes are `aria-hidden` SVGs drawn with `currentColor`.
- **Blaze (signal) is never a status colour.** It keeps its D-19 jobs on this page: focus, selected chips and the entry marker in the header.
- "Needs attention" (Low + Out) is a filter, not a colour: the overview figure and the Low/Out chips.
- The red text must reach 4.5:1 on every surface it sits on, in both themes; `check:ui` measures it (§9).

### Responsive, keyboard and screen readers

- 375 px: cards, a single-column toolbar (search full width; selects and chips wrap), 44 px targets everywhere, icon-only buttons below `sm:` with accessible names.
- Keyboard: the table's rows are links (Enter opens the sheet); the sheet traps focus and returns it to the row; Escape closes. The shared focus outline everywhere (the `check:ui` focus walk already covers every prototype page).
- The table has a `<caption>` (sr-only) and `scope` on headers; sortable columns use `aria-sort`. Numbers are read as numbers ("41 boxes"), not as mono glyphs.

## 8. File structure

```
app/prototypes/stockroom/
  metadata.json, HOW_IT_WORKS.md
  page.tsx                  thin: requireAccess, <Prototype header={<PrototypeHeader slug="stockroom" />} />
  prototype.tsx             client root: data loading, URL state
  types.d.mts               shared type declarations
  data.mjs                  constants, seed tables (pence, GBP)
  prng.mjs, seed.mjs, stock.mjs, query.mjs, format.mjs
                            pure logic: // @ts-check, JSDoc types, unit-tested
  api-client.ts             typed fetch wrappers, error mapping (401, 409, …)
  use-stock.ts              load / refresh / mutate hook (no SWR)
  overview.tsx, toolbar.tsx, product-table.tsx, product-card.tsx, status.tsx,
  product-sheet.tsx, record-form.tsx, history.tsx, sparkline.tsx,
  product-form.tsx, categories-sheet.tsx, data-notice.tsx, toast.tsx, states.tsx
  server/
    store.mjs, handlers.mjs, validate.mjs   // @ts-check, unit-tested in plain Node
    index.ts                "server-only" + re-exports: the only import for routes
  *.test.mjs                next to what they test
app/api/stockroom/
  products/route.ts                 GET, POST
  products/[id]/route.ts            GET, PATCH
  products/[id]/movements/route.ts  POST
  categories/route.ts               GET, POST
  categories/[id]/route.ts          PATCH
  reset/route.ts                    POST
```

Server logic sits inside the prototype folder (not in `app/api/`, as P-05 suggested), so the whole prototype is in one place and edits bump its `updatedAt`. The route files only wire Next to it.

**Why `.mjs` (§12.2).** Node 20.11 stays the minimum, and it can't run TypeScript. So every module a unit test imports is JavaScript: an ES module, as `lib/entry-numbers.mjs` is, with `// @ts-check` and JSDoc types. **Unlike** `lib/entry-numbers.mjs`, these modules have no `.d.mts` beside them. I checked this with the repo's TypeScript and compiler options: when a `.d.mts` sits next to a module, `tsc` reads only the declaration and never checks the `.mjs`, and callers trust the declaration even when it's wrong. Without one, `allowJs` (already on) makes `tsc` check each `.mjs` a TypeScript file imports, and callers get its JSDoc types, so code and types can't drift. Shared shapes live in `types.d.mts`, which is declarations only and is imported in JSDoc (`/** @import { Product } from "./types.d.mts" */`). React components and route files stay `.tsx`/`.ts`; they hold no business logic. The `.mjs` files use nothing newer than Node 20.11 (no `Object.groupBy`, `Promise.withResolvers` or Set methods); the CI step on Node 20.11 (§9) proves it.

**Outside these two folders**, Stockroom's PR changes only the register (№ 002), thumbnails, docs, `package.json` (`test:units`), `scripts/unit-tests.mjs`, the ESLint rule (§5) and CI (§9). The write-origin work (§5a) is a separate, earlier PR.

## 9. Testing

| Layer | What | How |
|---|---|---|
| Unit: domain | level, usage, days left, status edges (level = reorder point; 0; negative), suggestion, 30-day series; query: each filter, sort stability, URL round trip; seed: same seed → same data (hash), 60/6, never negative, the planned mix of statuses; GBP formatting (pence → "£2.35", "£12,480", 0, large values, pounds-and-pence input parsing and rejection of "2.355") | `node --test` on `*.test.mjs`, through `npm run test:units` |
| Unit: server | every handler: success, each 400 field, 404, 409 `version_conflict` / `insufficient_stock` / duplicates, stocktake difference, idempotent replay, size cap, reset | same, with an injected store and clock |
| Unit: write origin (§5a PR) | `writeOriginProblem`: the exact origin passes; refused: external origin, sibling subdomain, parent domain, look-alike suffix, other scheme, other port, missing, `null`, trailing slash, path, whitespace, upper case, user info, a cross-site `Sec-Fetch-Site` with a matching `Origin`; `TRAIL_ORIGIN` unset refuses even a loopback `Origin`; forged `Host`/`X-Forwarded-Host` equal to the `Origin` change nothing; `GET`, `HEAD`, `OPTIONS` are never refused | `scripts/access.test.mjs` (`test:access`) |
| Access checker (§5a PR) | a write handler that starts with `apiAccessDenied()` only, one that calls `apiWriteDenied()` without its request, one that checks after reading the body, and `PUT`/`DELETE` variants all fail; correct handlers pass | `scripts/check-access.test.mjs` |
| Write origin on a real build (§5a PR) | a fixture API route with `GET`, `HEAD`, `OPTIONS`, `POST`, `PUT`, `PATCH`, `DELETE`, served by a production build: with `TRAIL_ORIGIN` set, the allowed origin succeeds signed in and gets 401 signed out; external, sibling-subdomain, missing and `null` origins get 403 for every write method, signed in or not; reads succeed without `Origin`. With `TRAIL_ORIGIN` unset, writes get 403 `origin_not_configured` even with a matching loopback `Host` and `Origin` | `scripts/access-hardening.build.test.mjs` (`test:access`, in CI) |
| API wiring | against the real production build in `check:ui` (it already starts the gated server, now with `TRAIL_ORIGIN`): every route × method → 401 signed out; every write → 403 from a sibling origin and without `Origin`; 415 without JSON; 413 over 16 KB; 404; one full flow (create → receive → stocktake with a stale version → 409 → retry → history); `no-store`; `/p/stockroom` is 404 | `fetch` with and without the session cookie and `Origin` |
| Browser | W1–W9 at 375 and 1280 px in both themes; table from `md:`, cards below; URL filters survive reload; sheet focus trap and return; inline errors announce; toast is in a live region; history row animates in (`getAnimations()`) | Playwright in `check:ui` |
| States | loading, error + retry, empty, 409, 401 | Playwright `page.route()` delays or replaces API responses; no app code needed (§13) |
| Platform (free) | overflow, 44 px targets, console errors, identity contrast and the focus walk on `/prototypes/stockroom` | already in `check:ui` |
| Status display | every status shows its word and shape; "Out" text is the destructive token at 4.5:1 or more on card, muted and background surfaces in both themes; no status element's colour equals `--signal` | `check:ui`, with the identity contrast helpers |
| Privacy | Stockroom private; no number on any public page | existing `test:routes` and `check:metadata` |

Every negative test is shown to fail with the fix removed, as for the earlier work.

**Running unit tests on Node 20.11.** Node 20's `--test` doesn't expand globs, so `scripts/unit-tests.mjs` finds `app/prototypes/**/*.test.mjs` and passes the paths to `node --test`; `npm run test:units` runs it. CI runs `test:units` on Node 22 with everything else, and once more in a short extra step on Node 20.11 (`actions/setup-node`), so the minimum version is tested rather than assumed. No dependency is added.

## 10. Delivery

Two PRs, in order, each reviewed and merged only with the owner's approval.

**PR A, `feat/api-write-origin` (security, §5a).** `writeOriginProblem` and `apiWriteDenied`, the `check:access` rule, unit, checker and build tests (each shown to fail without the fix), `TRAIL_ORIGIN` in the test servers, `.env.example`, README, and D-21 in DECISIONS marked implemented. If the owner confirms §12.1's scope note, the sign-in and sign-out routes move to the same rule in this PR. No Stockroom code.

**PR B, `feat/stockroom`**, from main after PR A is merged, in focused commits:

1. Register Stockroom (`npm run number -- stockroom` → № 002), folder, metadata, thin page, HOW_IT_WORKS outline.
2. Domain: `types.d.mts`, data, PRNG, seed, stock, query, GBP format (`.mjs` with `// @ts-check`), with unit tests, `test:units` and its CI steps.
3. Server: store, validation, handlers (`.mjs`), the `server-only` door, route files with `apiAccessDenied`/`apiWriteDenied`, the ESLint rule, with unit tests; `check:access` passing.
4. List: overview, toolbar, table and cards, URL state, loading/empty/error states.
5. Product sheet: detail, sparkline, history, record form, conflicts, toast.
6. Catalogue: add/edit product, categories sheet, reset.
7. Tests (API wiring, browser, states), thumbnails, HOW_IT_WORKS in full, DECISIONS, CLAUDE.md lessons.

Then the full suite, CI on the head commit, screenshots at 375 and 1280 px in both themes, and a stop for review. Nothing merged without approval.

## 11. Risks

| Risk | Mitigation |
|---|---|
| Several server instances (if hosted later) each hold their own data | Documented in HOW_IT_WORKS; hosting isn't connected (D-20 accepts a single-process demo) |
| Memory growth from a stuck client | 20,000-movement cap, idempotency keys |
| Clock-relative seed makes figures change at midnight UTC | Shapes are identical every day; tests use a fixed clock; thumbnails captured with reduced motion |
| A client import of server code | `server/index.ts` (`server-only`) fails the build; ESLint forbids importing `server/*.mjs` directly |
| JSDoc types are wrong or missing | `// @ts-check` on every `.mjs`; no per-module `.d.mts` (which would stop `tsc` checking the code); every `.mjs` is imported by a `.ts`/`.tsx` file, so `npm run typecheck` checks it in `verify` |
| A forgotten `TRAIL_ORIGIN` locally blocks writes | 403 `origin_not_configured` with the exact line to add; `.env.example` and README say so |
| Table too wide at `md:` | columns hide by priority (value, then category) below `lg:`; overflow checked by `check:ui` |
| The page grows into a dashboard | three figures only (P-05); anything more needs the owner's approval |

## 12. Decisions (owner, 2026-12-22)

1. **Same-site write protection: approved** (recorded as D-21). Exact-origin validation of every state-changing API request against `TRAIL_ORIGIN`; missing, malformed and mismatched origins refused, sibling subdomains included; no `Host` or forwarded headers as a substitute; tests for allowed, external, sibling-subdomain and missing origins; `GET`, `HEAD`, `OPTIONS` unaffected. Design in §5a, delivered first as PR A. **Confirmed (owner, 2026-12-22):** the sign-in and sign-out routes follow the same rule (the scope note in §5a); see D-21.
2. **Node 20.11 stays the minimum.** Pure business logic is written as JavaScript modules, like `lib/entry-numbers.mjs`, but typed with checked JSDoc instead of a separate `.d.mts` (§8 explains why), and tested on Node 20.11 in CI (§9). No change to `engines` or `tsconfig.json`.
3. **Status colours follow D-19.** D-19 takes precedence over P-05: words and small shapes; Blaze is never a status colour; red only for "Out" (§7).
4. **Currency: GBP**, consistently, with no multi-currency support: integer pence, `en-GB` formatting (§2, §7).

### Observation, outside this plan

`lib/entry-numbers.mjs` has a `.d.mts` beside it, so `tsc` never checks the module itself (the probe in §8 shows why). Its unit tests cover its behaviour, so this isn't urgent; a later small change could drop the `.d.mts` in favour of checked JSDoc. Not part of Stockroom.

## 13. Differences from P-05

- **No `?simulate=` parameter.** P-05 planned a development-only switch for the states, but `check:ui` runs a production build, where it would be ignored. Playwright's `page.route()` produces the same states with no extra code in the app.
- **No `sonner`.** P-05 called it copied source; shadcn's wrapper actually installs the `sonner` npm package. A small live-region toast in the prototype replaces it.
- **No `table` component.** A plain `<table>` with tokens is enough; nothing to install.
- **Server logic in the prototype folder** (`server/`), with thin route files in `app/api/stockroom/`, instead of `store.ts`/`validate.ts` in `app/api/stockroom/`.
- **The overview comes with the list** (`GET /products` returns the three figures), instead of a separate endpoint; and a `POST /reset` route backs "Reset demo data".
- **Status is not signal-coloured** (owner, §12.3): words and shapes, red only for "Out".
- **Pure logic in `.mjs`, not `.ts`** (owner, §12.2), so it runs under Node 20.11's test runner.
- **Writes are origin-checked** (owner, §12.1; D-21), which P-05 didn't include.
- **Prices in GBP** (owner, §12.4).
