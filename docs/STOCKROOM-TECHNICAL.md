# Stockroom: technical notes

For anyone changing Stockroom's code. What it does for a visitor is in [its guide](../app/prototypes/stockroom/HOW_IT_WORKS.md), which the app shows. Paths are inside `app/prototypes/stockroom/` unless they say otherwise. Built from [its plan](proposals/P-05-stockroom-plan.md) (D-20, D-21).

## Architecture

```
 Browser (client components)                       Server (Next route handlers)
 ─────────────────────────                         ────────────────────────────
 URL ?q &category &status &sort &dir &product
   │  useListQuery / useOpenProduct
   ▼
 Stockroom ── useStock() ── api-client ── fetch ──► proxy.ts: session + Origin (D-16, D-21)
   │  applyQuery (query.mjs)                             │
   │                                                     ▼
   ├─ Overview, Toolbar, ProductTable/Cards        app/api/stockroom/**/route.ts
   ├─ ProductSheet ── useProduct()                   apiAccessDenied() / apiWriteDenied(request)
   │   ├ RecordForm (record.mjs)                         │
   │   └ ProductForm                                     ▼
   ├─ CategoriesSheet
   │    └─ the forms ⇄ draft-store.ts ⇄ sessionStorage
   │         └ submit.ts + operations.mjs: sends, settles
   └─ DataNotice (reset)                           server/index.ts (server-only)
                                                     JSON only (415), ≤ 16 KB (413), 400 on bad JSON,
   ToastProvider (role="status")                     private, no-store; 500 → "internal"
                                                         │
                                                         ▼
                                                   server/handlers.mjs + validate.mjs
                                                     pure: request in, { status, body } out
                                                         │
                                                         ▼
                                                   server/store.mjs: one store on globalThis
                                                     products, categories, movements,
                                                     versions, the data set's id,
                                                     remembered request ids

 Server only: stock.mjs (level = Σ movements; usage, days left, status, suggested
 reorder, 30-day series, overview) and seed.mjs (the deterministic demo data).
 Browser only: format.mjs (dinars, Kuwait dates), record.mjs (the record form)
 and request-id.mjs (the id each movement request carries).
 Both: data.mjs (constants, limits, labels) and query.mjs (the list query).
```

## Frontend
- **Data**: `useStock()` loads `GET /api/stockroom/products` (products with their derived figures, categories with counts, the overview) and reloads after every change. A product's sheet loads `GET /products/:id` (90 days of movements, newest first, and the 30-day series) through `useProduct()`, which keeps only the newest answer for the product that is open now: a late one never shows under another product. The answer to a save is shown only if it is of the same product, in the same data set, and not older than what is shown; the product is then loaded again. If a refresh fails, what was loaded stays, marked as possibly out of date. A product found newer than the list reloads the list.
- **Rules**: everything about stock lives in plain JavaScript modules with checked JSDoc, unit-tested on Node 20.11. The server computes every figure (`stock.mjs`) and sends it with each product; the browser filters and sorts with `query.mjs`, formats with `format.mjs` and builds record requests with `record.mjs`.
  - The level is the sum of a product's movements; nobody types a level in. A stocktake records the difference between the count and the level.
  - Daily usage is the last 30 days of shipments (orders and internal use), divided by 30. Days left is the level divided by that.
  - **Low**: at or below the reorder point, or 7 days left or fewer (the lead time). **Out**: nothing on hand.
  - Suggested reorder (Low and Out only): enough for 30 days of usage, never less than twice the reorder point, minus the level.
- **Times**: the stockroom keeps Kuwait time (`Asia/Kuwait`, from Trail's shared `lib/region.mjs`), whatever the browser or server is set to. Times are stored and sorted as UTC instants, shown in Kuwait time (`format.mjs`), and a day in the 30-day series or the demo data starts at midnight in Kuwait (`startOfDay`).
- **Status display (D-19)**: a word and a shape. In stock is a filled dot (muted), Low a half dot (foreground), Out a ring in the red `destructive` token, at least 4.5:1. Low and Out sit in a pale pill, so they stand out down the list. The signal colour is never a status.
- **List (W1, W5)**:
  - The overview leads with what needs attention: how many products, a bar of out, low and healthy stock with its counts, and **Review**. Review lists exactly those products, clearing any search or category, what is out first and then the fewest days left; the card then says "Shown below" and has the selected border.
  - Two quieter figures sort the list: in stock → by value; movements this week → by most recent, with each product's last movement beside its SKU.
  - Search by name or SKU, All / Low / Out chips with the number of products in each (over the whole stock, not the filtered list), a category select and a sort select.
  - All of it is kept in the URL (`history.replaceState`), so it survives a reload and can be shared. A category that no longer exists is taken out, so it can't match one made later. Changes run inside a view transition (instant with reduced motion). Only the rows are pictures while they slide; everything else can be used meanwhile (`stockroom.module.css`). A click in the moment the browser takes those pictures is kept and passed on to its button, one after another (`list-transition.ts`). The rows themselves can't be pressed until they have stopped, about a quarter of a second. Opening a sheet ends the slide. A double click on a heading sorts by it once.
  - A table from `md:` up, with sortable headers (`aria-sort`, and an arrow on every one that sorts). Numbers line up with units in a column of their own, and a low or out level shows its reorder point ("min 10"); Category and Value show from `lg:`, where every column has a set share of the width (30% for the name), so a wider screen opens all of them. The headings stay in view while the list scrolls. Cards below `md:`. Each row is one link: a 44px target that also covers the row.
- **Product sheet (W2–W4, W7, W8)**:
  - `?product=<id>` opens it, so it can be linked. Opening pushes a history entry, so Back closes it, and focus returns to the row.
  - A side panel from `lg:` up, a bottom sheet below (`panel.tsx`, the control panel's pattern), with a 44px close button.
  - Shows the level and status, days left, the suggested reorder, the reorder point, unit cost and value, a 30-day sparkline (SVG in ink, described in words for screen readers), the Record form and the history.
- **Record form**:
  - Received / Shipped / Adjusted / Counted, with the reasons that fit each, a quantity, an optional note and a live result line ("Level 17 → 41", "Counted 14: −3 (stocktake)").
  - One request id per intended operation (see Retries).
  - A count keeps the product's version, and the level shown, from when it was first typed. They are stored with it, so a reload, reopening the sheet, another product, Back or another movement type never moves it on to a newer version. If the product has changed since, the form says so ("the level was 20 and is now 17") and records nothing until the user presses **Keep my count** or **Count again**. The server refuses a stale count too. Any change to the product counts, an edit of its name included.
  - Shipping more than is on hand is refused on the field ("Only 9 on hand.").
  - New history rows open their height.
- **Retries**: when no answer comes (or none within 15 seconds), or one that can't be read, the change may or may not have been saved, and the browser can't tell.
  - Only the server's own answer counts (`outcome.mjs`): complete JSON in the expected shape, or one of its error codes with the status that belongs to it. A 408, an error page, cut-off JSON or an empty body says nothing, whatever its status.
  - What was sent is then kept as an operation of its own, apart from the form (`operations.mjs`), until an answer settles it. Editing or clearing the form, closing the sheet or reloading doesn't drop it: the form says "No answer came for Received 24" and can put it back.
  - The same entry sent again goes under the same request id. If the first one was saved, nothing more is recorded: the form says "Already recorded: …" and offers "Record another", which sends a fresh id, or "Done". Pressing Record or Enter meanwhile only moves focus to that message. Done, Discard it and Clear empty the form but keep the movement type, reason and direction the user chose.
  - A different entry gets an id of its own and names the unanswered ones it `replaces`. If one of those was saved, the new entry isn't: the form says what was, and offers "Record this too" or "Discard it". If none was, the new entry is recorded, the form says "Not recorded: Received 7", and the server refuses the old one should it still arrive. The same goes when one of several had been saved: the answer names the ids that were recorded (`recorded`), the server refuses the others from then on, and the form names each of them. The news is stored in the same write that settles the request. That message is kept apart from the form's other messages: typing, an error, recording something else, closing and reloading all leave it, until the user presses **Put it back** or **Dismiss**. While its sheet is closed, the page itself shows it, above the figures, with **Show** (`missed.tsx`). "Already recorded" survives a reload too.
  - Adding a product or a category works the same way. Products and categories can't share a SKU or name, so there is no "add another": it says "Already added". If an earlier, different one turns out to have been added, the form says which, and only **Add this too** adds the other. One that never arrived is "Not added: …", with the same **Put it back** and **Dismiss**.
  - A refusal is final. The server remembers the id, so another copy of a shipment refused for lack of stock can't go out when stock arrives (409 `refused`). Pressing Record again is a new request with an id of its own.
  - Edits and renames have a request id too. Sent again unchanged, one is made once; if someone has changed the product since, theirs stays and the page says so. A refused one is final, so a late copy can't set a SKU or a name once it is free. Only the latest edit matters: any decision about it also ends the unanswered ones before it, and going back to an earlier value, or correcting a refused one, is a new request. An edit remembers the latest version it was sent for: once the product is newer it can change nothing, and until then it stays in doubt, after a reload too. Cancel can't call it back, so it says "No answer came for … It may still have been saved."
- **Repeated presses**: one press does one thing.
  - Held down, Enter counts once: its repeats are ignored in every sheet (`panel.tsx`).
  - While a form asks something, Enter and its save button only move focus to the question. Only the question's own buttons go on: Replace with mine, Use my name, Keep my count, Record another, Add this too.
  - Where a button only reviews, confirms or fills in (Review, Keep my count, Put it back, Use it here), focus goes to the message, the form's heading or the sheet's title, where a second Enter does nothing. The same for Discard and Dismiss.
  - A click or tap repeated at the same spot doesn't press another button that appeared, moved or was uncovered there less than 0.7 seconds ago (`press-guard.mjs`). This holds for the whole page, Trail's header included: a double click on a product doesn't reach Record in the sheet that opens over it, nor one on Close the Sign out button behind it. An ignored click doesn't move focus either. Neither does it hold up a click on a button that was there all along, such as another filter while the list slides. The time that counts is when the click was made, not when a busy page handled it. Clicking on and on keeps it waiting; pressing somewhere else, scrolling or pressing a key ends it.
  - An edit or rename with nothing changed is closed without being sent, and nothing says it was saved.
- **Values as saved**: spaces inside a name or note become one and SKUs go to upper case, by the same functions on the page and the server (`cleanText`, `cleanSku`). The page compares values as they are saved, not as typed: 2.5 is 2.500, `cln-1` is `CLN-1`. So an edit whose answer was lost is recognised once it shows up, and nobody else is blamed for the user's own.
- **Late answers**: each attempt marks its draft with a token. An answer changes the draft, closes the form or moves focus only while the draft still carries that token, so one that comes after Cancel only updates the figures and shows a toast ("Saved … before you cancelled"). Focus moves only if it is still in that form.
- **Unsaved input**: what is typed is a draft in `draft-store.ts`, outside the forms, mirrored to `sessionStorage` (this tab only).
  - Escape, Back, Close, the backdrop, a failed refresh, a reload and an expired session all keep it. Reopening shows it as "Kept from earlier"; Cancel, Clear and Discard are the ways to drop it.
  - Pressing Sign out drops nothing by itself, as it can fail: an entry on its way keeps its state, and its answer is taken as usual. A success that comes after the press is kept with the draft as well (`left` on its `already` problem), because a toast goes with the page: if the sign-out fails, the page that comes back says "Recorded: …" in the form, and on the page if the product is closed, until Done. Record then sends nothing. If the sign-out works, it is dropped with every other draft. Signing out drops it, in every tab of the browser, whatever page each is on (`lib/unsaved.ts`): the sign-out answer sets a cookie with a new random id, and a tab that hasn't seen that id clears its drafts before any is read. It works when scripts hadn't loaded yet, or the tab comes back without a reload. After an expired session it stays in that tab's `sessionStorage`: the sign-in page never reads or shows it, and only a signed-in page can. Everyone shares one password, so Trail can't tell whether the next person to sign in there is the same one: whoever signs in there next sees it.
  - Fields are read-only while saving; Cancel still works, though what was sent may still be saved. If the sheet was closed meanwhile, a toast reports a failure.
- **After a reset**: product ids start again, so an id can become another product. Every write names the data set it was made for and is refused if that is gone. The entry stays on screen; the current product then shows it as typed before the reset, with "Use it here" only if the SKU is the same. A count used this way has to be confirmed first. It moves the text alone: entries still waiting for an answer keep their ids and their notice, and it isn't offered while the form holds, sends or reports something.
- **Focus**: stays on Record after recording, moves to Name on Edit and back to Edit after Save or Cancel, and the same for renaming a category.
- **Catalogue (W6)**:
  - Add product (in the toolbar, icon-only below `sm:`, and in the empty state) and Edit (in the sheet) share `ProductForm`.
  - A cost is typed in dinars, with up to three decimals, and kept in whole fils (1,000 to the dinar). A comma is only a thousands separator: `0,500` is refused, not read as 500. An optional opening level is recorded as a delivery. The server's duplicate-SKU message appears on the SKU field.
  - A stale edit is refused. Review takes the latest values for the fields the user didn't change and keeps the ones they did. It saves nothing. If someone else changed the same field, the form names it and saving waits for **Replace with mine** or **Use theirs**, after a reload too. If Review can't load the latest, its warning stays.
  - Categories open from "Manage categories…" at the foot of the category select: product counts, rename in place and add. If someone else renamed the category meanwhile, the form says what it is called now, and only **Use my name** replaces that. A new name shows as soon as the server has answered, before the list has loaded again. Nothing can be deleted in v1.
- **Reset (W9)**: "Reset demo data", beside the data notice, opens an inline confirm that animates its height. Reset restores the seed for everyone. Closing it, either way, gives focus back to the button that opened it.
- **Closing a sheet** gives focus back to what opened it, or to the Products heading if that is gone. The heading also takes focus when what had it leaves the page later: a row that no longer matches, Clear filters or Try again (`use-kept-focus.ts`). Close goes back once, however often it is pressed.
- **Feedback**:
  - A toast in a polite live region confirms each change (`toast.tsx`, `role="status"`, about 40 lines, no dependency). It never takes a press. It sits at the bottom, clear of the page header; while a sheet is open below `lg:` it sits at the top, clear of the sheet's buttons.
  - A failure message scrolls into view.
  - Validation errors are inline with `aria-invalid` and `aria-describedby`, and the first invalid field takes focus.
  - Buttons say Saving… and can't send twice.
- **Responsive**: `max-w-7xl`, no horizontal scrolling at 375px, every target at least 44px, both themes through tokens. With reduced motion, view transitions, sheet transitions and height animations are off.

## API
Everything is under `/api/stockroom`, in JSON, with `Cache-Control: private, no-store`.
- Success is `{ "data": … }`. Failure is `{ "error": { "code", "message", "fields"?, "current"?, "level"?, "movement"?, "recorded"? } }`.
- Every handler checks access itself: reads start with `apiAccessDenied()`, writes with `apiWriteDenied(request)` (the exact `TRAIL_ORIGIN`, then the session; D-21).
- Every write needs the `dataSetId` that the reads return: 400 without it, 409 `data_reset` once the data has been reset (a reset then answers `reset: false`).
- `requestId` (8–64 letters, digits or hyphens) identifies one intended operation. Every write but a reset needs one. The same id and content again returns the first result with 200 and `replayed: true`, whatever the stock level or limits are by then; the same id with other content is 409 `already_recorded`. `replaces` (optional, up to 10 ids) names earlier requests this one takes the place of: 409 `already_recorded` if one was recorded, with `recorded`, the ids that were (the one described first), and the rest are refused from then on; otherwise they are refused from then on (409 `replaced`). An id that was refused stays refused (409 `refused`, or the reason if it still stands); validation errors aren't remembered, as the same content can never pass. A repeated edit or rename answers with the product or category as it is now; the ones it `replaces` are over once it is saved or refused. The server remembers up to 100,000 ids until a reset, then takes nothing new (503 `demo_full`) rather than forget one. A count's `version` isn't part of its content.
- Writes must be `application/json` (415 otherwise) and at most 16 KB (413).

| Method and path | Body | Success | Errors |
|---|---|---|---|
| `GET /products` | – | `{ products, categories, overview, seededAt, dataSetId }` | 401 |
| `POST /products` | `{ dataSetId, requestId, replaces?, sku, name, categoryId, unit, unitCost, reorderPoint, openingLevel? }` | 201 product; 200 with `replayed: true` | 400 `validation_failed`, 404 `category_not_found`, 409 `duplicate_sku` / `already_recorded` / `replaced` / `refused` / `data_reset`, 503 `demo_full` |
| `GET /products/:id` | – | `{ product, movements, series, dataSetId }` | 404 |
| `PATCH /products/:id` | any product fields + `version`, `dataSetId`, `requestId`, `replaces?` | 200 product; with `replayed: true` for a request id already saved | 400, 404, 409 `version_conflict` (with `current`), 409 `duplicate_sku` / `already_recorded` / `replaced` / `refused` / `data_reset`, 503 `demo_full` |
| `POST /products/:id/movements` | `{ dataSetId, requestId, replaces?, type, reason, quantity?, countedLevel?, version?, note? }` | 201 `{ movement, product }`; 200 with `replayed: true` for a request id already recorded | 400, 404, 409 `insufficient_stock` (with `level`), 409 `version_conflict` (stocktake), 409 `already_recorded` (with `movement`, `current`), 409 `replaced` / `refused` / `data_reset`, 503 `demo_full` |
| `GET /categories` | – | categories with product counts | 401 |
| `POST /categories` | `{ dataSetId, requestId, replaces?, name }` | 201 category; 200 with `replayed: true` | 400, 409 `duplicate_category` / `already_recorded` / `replaced` / `refused` / `data_reset`, 503 `demo_full` |
| `PATCH /categories/:id` | `{ dataSetId, requestId, replaces?, name, version }` | 200 category; with `replayed: true` as above | 400, 404, 409 `version_conflict` / `duplicate_category` / `already_recorded` / `replaced` / `refused` / `data_reset`, 503 `demo_full` |
| `POST /reset` | `{ dataSetId }` | `{ reset, resetAt, dataSetId }`; `reset` is false if that data was already reset | 400 |

Units and quantities:
- Units are `each`, `box`, `pack`, `kg`, `litre` or `metre`; money is integer fils (KWD). The demo's prices are illustrative, chosen to be believable in Kuwait; no shop quoted them.
- Received and shipped take a positive quantity; a shipment is stored negative.
- Adjusted takes a signed quantity: damaged and lost remove, found adds, a correction goes either way.
- A stocktake sends `countedLevel` and `version` instead of a quantity.

The store holds at most 20,000 movements, 1,000 products and 100 categories, then answers `demo_full` until a reset. It remembers every request id until then. A restart is also a reset: it can't tell whether an unanswered entry from before was saved, but that data is gone either way.

## AI Usage
None.

## Key Dependencies
- Next.js route handlers and `server-only`. No database and no new packages.
- Shared: `components/ui/button`, `input`, `label`, `sheet`; `lib/access/server.ts` (`apiAccessDenied`, `apiWriteDenied`); `lib/unsaved.ts`.
- Browser APIs: View Transitions (with a fallback), `matchMedia`, the History API, `sessionStorage`.

## Component Tree
```
StockroomPage (page.tsx, server: checks access, passes PrototypeHeader)
└─ StockroomPrototype (prototype.tsx, max-w-7xl column, sr-only h1)
   └─ Suspense
      └─ Stockroom → ToastProvider
         └─ StockroomList (owns list state, the URL and the sheets)
            ├─ DataNotice (Reset demo data, inline confirm)
            ├─ MissedNotices (entries that were never saved, while their sheet is closed)
            ├─ Overview (attention card, two figure buttons)
            ├─ Toolbar (search, Add product, category and sort selects, status chips)
            ├─ LoadError | SignedOut | ListSkeleton | EmptyState | ProductTable (md:) + ProductCards
            │  └─ StatusMark
            ├─ ProductSheet (Panel)
            │  ├─ LeftoverEntries (typed before a reset)
            │  ├─ StatusMark, Sparkline
            │  ├─ RecordForm | ProductForm (Edit), each with MissedEntries
            │  └─ History
            ├─ Panel "Add product" → ProductForm
            └─ CategoriesSheet (Panel) → CategoryRow × n
```

## Error Handling
- **Signed out** (401 from any call): the list and the forms show a Sign in link that returns to the same filters and product; what was typed is still there.
- **Load errors**: the list shows "Couldn't load stock." with Try again. The sheet shows the error with Try again, or "That product doesn't exist" after a reset.
- **Conflicts** (409 `version_conflict`): the form says what changed and offers Review, for a count Keep my count and Count again, or for a category Use my name and Keep; nothing is overwritten unseen, or by a repeated press.
- **Insufficient stock**: shown inline on the quantity, with the level on hand.
- **Interrupted view transitions**: fast typing starts a new transition before the last one ends, and the browser skips the older one. That rejection (`AbortError`, or `InvalidStateError` for a hidden tab) is ignored. The list update itself always runs, and any other error still surfaces.
- **Answers that can't be read** (an error page, a 408, cut-off JSON): treated as no answer. The change stays "may have been recorded" until the server says.
- **An answer that comes late**, after another one has settled the same change, says nothing more: the page never goes from "not added" back to "may have been saved".
- **Network failures**: reported in the form ("Couldn't reach Trail…"). The same request id is reused on retry, so nothing is recorded twice (see Retries).
- **Plain-HTTP LAN addresses** (`npm run start:lan`, a phone on a trusted network): the browser treats the page as an insecure context and leaves out `crypto.randomUUID`. `request-id.mjs` then builds the same kind of id, a version-4 UUID, from `crypto.getRandomValues`, which works everywhere. It never uses `Math.random`: an id that repeats would replay someone else's movement.
- **Server**: every handler runs inside `server/index.ts`, which turns an unexpected exception into 500 `internal` without details. Validation returns field messages, which the forms show as they are.

## Tests
- `npm run test:units`: the pure modules and the API handlers (`*.test.mjs`, `node --test`). `server/protocol.test.mjs` runs the page's retry rules against the handlers at random, with requests and answers lost or late: whatever the user was told about an entry must stay true, and an edit is made at most once and never after its user was told how it ended. CI also runs them on Node 20.11.
- `npm run check:ui` (`scripts/lib/stockroom-checks.mjs`):
  - the API behind the gate: 401; 403 for writes from other origins or with none; 415, 413, 400, 404; the whole flow; no-store; `/p/stockroom` is 404;
  - W1–W9 at 375 and 1280 in both themes;
  - the status display and its contrast;
  - the loading, error, empty, signed-out and saving states, forced with `page.route()`.
- `scripts/lib/stockroom-reliability-checks.mjs`, also part of `check:ui`: lost answers and retries, late answers after switching products, a reset or Cancel, kept input, stale counts, unreadable answers, refused edits, signing out (and failing to), several unanswered entries at once, answers that cross, double clicks across a sheet opening or closing, filters and headings pressed while the list slides, presses at the wrong moment or repeated (twice, mashed, held, double-clicked, clicked twice 200 ms apart at 320 to 1280px), focus by keyboard, and the toast at 320, 375, 740 (landscape) and 1280. They check the stock on the server, not only what the page says.
- `npm run check:ui` also runs `scripts/lib/lan-checks.mjs`: Stockroom on a non-loopback HTTP address (a second server on this computer; the browser resolves a private address to it), where `crypto.randomUUID` is missing. A delivery whose answer is lost is retried with the same id and counts once; a shipment and a stocktake are recorded.

## File Structure
```
stockroom/
├─ page.tsx               thin internal page: access check, <title>, Trail header
├─ prototype.tsx          entry point: column, sr-only h1, Suspense
├─ metadata.json, HOW_IT_WORKS.md
├─ types.d.mts            the domain types (read by JSDoc and TypeScript)
├─ data.mjs               constants, limits, units, reasons, labels, the 60-product catalogue
├─ prng.mjs, seed.mjs     deterministic seed: 90 days of movements
├─ stock.mjs              levels, usage, status, reorder, series, overview
├─ query.mjs              list query: parse, URL, filter, sort
├─ format.mjs             dinars, Kuwait dates and quantities as text, from `lib/region.mjs`
├─ record.mjs             the record form's rules: reasons, preview, request, confirmation
├─ drafts.mjs, .d.mts     unsaved input as plain data: reading back, comparing, describing
├─ outcome.mjs            what an answer settles; anything unreadable settles nothing
├─ operations.mjs         requests without an answer yet: retry, replace, settle
├─ press-guard.mjs        whether a repeated click may press what has just moved there
├─ request-id.mjs         a random UUID per intended operation, with or without crypto.randomUUID
├─ *.test.mjs             unit tests for the above
├─ api-client.ts          typed fetch wrapper: { ok, data } | { ok: false, error }
├─ use-stock.ts           loads the list
├─ use-product.ts         loads the open product, ignoring late answers
├─ draft-store.ts         holds the drafts, mirrored to sessionStorage
├─ submit.ts              sends a draft and settles its operation
├─ use-list-query.ts      list state ⇄ URL; opens and closes the product sheet
├─ use-media-query.ts, use-press-guard.ts, use-kept-focus.ts
├─ stockroom.tsx          state owner and layout
├─ list-transition.ts     the slide, and the clicks that come during it
├─ stockroom.module.css   keeps the page live while the list slides
├─ overview.tsx, toolbar.tsx, product-table.tsx, status.tsx, states.tsx
├─ panel.tsx              side panel from lg:, bottom sheet below
├─ product-sheet.tsx, record-form.tsx, history.tsx, sparkline.tsx
├─ form-problem.tsx, leftover-entries.tsx, missed.tsx
├─ product-form.tsx, categories-sheet.tsx, data-notice.tsx, toast.tsx
└─ server/                imported only by app/api/stockroom/** (an ESLint rule enforces it)
   ├─ index.ts            server-only entry: request checks, JSON, no-store, 500s
   ├─ handlers.mjs        one function per endpoint
   ├─ validate.mjs        request validation with field messages
   ├─ store.mjs           the in-memory store on globalThis
   └─ handlers.test.mjs, protocol.test.mjs, answers.test.mjs
app/api/stockroom/        products, products/[id], products/[id]/movements,
                          categories, categories/[id], reset
```
