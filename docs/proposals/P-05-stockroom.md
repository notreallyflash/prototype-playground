# P-05: Stockroom, an operations and inventory prototype

**Status:** approved by the owner, 2026-12-21 (D-20), as the next major prototype. Built and merged (PR #13, `88f53f2`, 2026-12-22), from the plan in [P-05-stockroom-plan.md](P-05-stockroom-plan.md). This proposal is kept as written; [the prototype's own documentation](../../app/prototypes/stockroom/HOW_IT_WORKS.md) describes what was built. Slug: `stockroom`.

## Why this prototype

Trail's prototypes so far are single-screen toys: a motion tuner and a piano. Stockroom is structurally different on purpose. It has records and relations, a protected API, writes, validation, and every request state (loading, empty, success, error). If Trail's conventions hold up for this, they will hold up for most internal tools the company might prototype.

## References, and what Stockroom does differently

I looked at how established inventory tools handle the same jobs: Shopify's inventory screens, Sortly, inFlow, Zoho Inventory and Odoo's stock module. All of these are public products, and I used them only for patterns, not for their look or wording.

| Pattern seen | Common problem | Stockroom's take |
|---|---|---|
| A dashboard of many KPI tiles | Lots of numbers, no next action | Three figures only, each a link to the filtered list that explains it |
| A stock level edited in place | The history is lost, and nobody knows why the number changed | Every change is a **movement** with a reason. The level is computed from the movements, never typed in |
| Low-stock as a red badge | Shows a problem, not what to do about it | "Needs attention" shows how many days of stock are left, from recent usage, and a suggested reorder quantity |
| Wide tables with 12 columns | Unusable on a phone | A table from `md:`, cards below it; the same data and actions in both |
| Separate products and categories screens | Too much navigation for a small catalogue | One list with a category filter; categories are managed from the same sheet |

## Who it's for and the main workflows

The persona is a small team's operations lead. They check stock on a phone in the stockroom and do the admin work at a desk.

1. **Morning check:** open Stockroom, see what needs attention, and tap through to a product.
2. **Receive a delivery:** find the product, record "Received +24", and optionally add a note (supplier or order number). The level updates, and so does the history.
3. **Correct a count:** after a stocktake, record "Counted 17". Stockroom works out the difference and logs it as an adjustment with the reason "Stocktake".
4. **Find something:** search by name or SKU; filter by category or status (in stock, low, out); sort by name, level or days left.
5. **Maintain the catalogue:** add or edit a product (name, SKU, category, unit, reorder point) and add or rename categories.

## Scope

**In (v1):**
- An overview with three figures: products needing attention, stock value, and movements this week. Each is a link.
- A product list with search, filters and sorting, kept in the URL so a filtered view can be shared.
- Product detail: the level, a 30-day sparkline (plain SVG, no chart library), and the movement history.
- Recording movements: received, shipped, adjusted, counted. Each needs a reason, and quantities are validated.
- Creating and editing products and categories.
- The full set of states: a skeleton while loading, an empty catalogue, no search results, a success toast, inline validation errors, and a retry for a failed request.
- Realistic mock data: about 60 products in 6 categories, with 90 days of movements, seeded deterministically so thumbnails and tests are stable.

**Out:** purchase orders, suppliers as records, multiple locations, barcode scanning, users and roles, exports, real persistence. Each of these is a natural next step, but none is needed to test the patterns.

## Technical design

```
app/prototypes/stockroom/            page.tsx (thin), prototype.tsx (M2.2 convention)
  types.ts                           Product, Category, Movement, StockStatus
  data.ts                            seed constants
  seed.ts                            deterministic generator (seeded PRNG)
  stock.ts                           pure: level from movements, status, days left, reorder suggestion
  query.ts                           pure: search, filter, sort; URL <-> query state
  api-client.ts                      typed fetch wrappers, error mapping
  overview.tsx, product-list.tsx, product-card.tsx, product-table.tsx,
  product-sheet.tsx, movement-form.tsx, history.tsx, sparkline.tsx, states.tsx
app/api/stockroom/
  products/route.ts                  GET (list + query), POST (create)
  products/[id]/route.ts             GET (detail + history), PATCH (edit)
  products/[id]/movements/route.ts   POST (record a movement)
  categories/route.ts                GET, POST
  categories/[id]/route.ts           PATCH
  store.ts                           in-memory store, seeded once per server process
  validate.ts                        hand-written validators (no new dependency)
```

- **Every route calls `apiAccessDenied()` first** (C-15). `check:access` already fails the build if one doesn't, so this is enforced, not just written down.
- **Responses:** JSON with `{ data }` on success, `{ error: { code, message, fields? } }` otherwise. Status codes: 200/201, 400 for validation (with `fields`), 401 signed out, 404, 409 for a stale edit (each product carries a `version`), and 500 inside try/catch.
- **Storage:** an in-memory store, seeded on first use, with "Reset demo data" in the overflow menu. This is honest for a demo; the HOW_IT_WORKS will say that it is shared by everyone signed in and resets on restart, and the UI says so too. *Challenged alternative:* keeping the ledger in `localStorage` would make it per-person but would move the logic to the client and leave the API with nothing real to protect. The API is part of what this prototype is meant to test, so the server store is recommended.
- **States on demand:** a development-only `?simulate=slow|error|empty` (ignored in production builds) makes the states easy to check, and `check:ui` can use it.
- **Layout:** this is an approved reason to go beyond `max-w-2xl`. It uses `max-w-5xl`, with the list as a table from `md:` up and cards below. The product sheet is a bottom sheet on phones and a side panel on desktop, reusing the `ControlPanelLayout` idea without its Reset and Randomize controls (it isn't a tuning panel).
- **Identity:** the Field Notes tokens (if P-01 is approved). Monospaced tabular figures for quantities and SKUs, and the signal colour only for "needs attention". Statuses carry a word as well as a colour.
- **Dependencies:** none new. Base UI and shadcn components already installed, plus `table` and `sonner` (toasts) from shadcn if needed, both as copied source.

## Tests

- Unit tests for `stock.ts` and `query.ts` (level, status, days left, rounding, sort stability, URL round trip).
- API tests in a built fixture, like the gate tests: 401 when signed out for every route and method; validation errors; 409 on a stale version; a movement changes the level and the history.
- `check:ui`: the platform checks, plus each state reachable through `?simulate`, cards at 375 px, the table at desktop width, and both themes.

## Decisions (Owner, 2026-12-21, D-20)

1. The name is Stockroom.
2. Shared in-memory demo data for everyone signed in. The prototype's HOW_IT_WORKS.md and its interface both say that the data is temporary and resets when the server restarts.
3. A wider layout, about `max-w-5xl`, where the content needs it: tables on desktop, cards on phones.
4. Every stock change is a movement with a reason. There is no direct edit of a stock level.
5. Protected API access (every route checks access first) and the self-contained prototype architecture stay as described above.
6. Built after the Field Notes identity is implemented and validated.
