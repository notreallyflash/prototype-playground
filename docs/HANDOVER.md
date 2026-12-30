# Trail handover

> **A record of 23 December 2026, kept as it was written.** For the 31 December release, read [SUPERVISOR-DEMO-GUIDE.md](SUPERVISOR-DEMO-GUIDE.md) for what to show and say, and [DEMO-OPERATIONS.md](DEMO-OPERATIONS.md) for running, switching and recovering Trail, and what was tested. The hosting work in section 6 still applies. Stockroom's costs, in pounds here, have been in Kuwaiti dinars since that release.

The state of Trail on **23 December 2026**, on `main` after PR #19 (the final corrections, merged as `da600c7`). The code was last changed and verified at `7ad7a07`, that pull request's code commit (section 2); the commits after it change documents only. This document is for whoever runs, demonstrates or continues Trail. It separates what is **done**, what is **limited**, and what is **future hosting work**. The full requirement register and its evidence are in [ROADMAP.md](../ROADMAP.md); the reasons behind each choice are in [DECISIONS.md](DECISIONS.md).

![The gallery, dark, 1280px](handover/gallery-1280-dark.webp)

## 1. What Trail is now

A local Next.js app that holds small, self-contained prototypes, built by coding agents under [CLAUDE.md](../CLAUDE.md) and shown in a gallery. Four prototypes are on `main`. The last two were added on 24 December 2026 (PRs #25 and #26) and Nightwire was then reworked (PR #27: tasks, edits and looks are no longer lost; PR #28: the daily flow; C-21, C-22). All of that came after the state this document describes, so the verification results and limits below don't cover them:

| № | Prototype | What it shows | Docs |
|---|---|---|---|
| 001 | **Motion Tuner** | A client-only tool with a shared control panel (presets, sliders, Reset, Randomize, saved settings) | [HOW_IT_WORKS](../app/prototypes/motion-tuner/HOW_IT_WORKS.md) |
| 002 | **Stockroom** | An API-backed operations app: products, movements, stocktakes, conflicts, catalogue, on shared demo data | [HOW_IT_WORKS](../app/prototypes/stockroom/HOW_IT_WORKS.md) |
| 003 | **Nightwire** | A task manager with its own scoped look, saved in the browser: one-line entry that applies clear dates and offers doubtful ones, late tasks first with quick rescheduling, search, a seven-day load strip, undo | [HOW_IT_WORKS](../app/prototypes/nightwire/HOW_IT_WORKS.md) |
| 004 | **Nightwire Tuner** | A visual workbench for Nightwire's real components: select an element, change its shape, text, colours, spacing, border and effects for all of its kind or only that one, with undo, saved looks and CSS export (C-20, C-26) | [HOW_IT_WORKS](../app/prototypes/nightwire-tuner/HOW_IT_WORKS.md) |

All are private. Nothing is public (`/p/…`) and nothing is hosted.

## 2. Completed

Merged into `main` through pull requests, with the owner's approval. From PR #3 on, which added CI, each had green CI on its head; PRs #1 and #2 came before CI and were checked locally (see ROADMAP's Verification evidence):

| PR | Merge | What |
|---|---|---|
| #1, #2 | `d9310d2`, `d2f2cd3` | M1 foundation: gallery (search, tags, hidden toggle, thumbnails), Motion Tuner, themes, CLAUDE.md |
| #3, #4 | `fd9d611`, `dc374da` | M2.1 CI on every pull request; the git rules (D-04) |
| #5 | `e253e77` | Access decisions (D-16) |
| #6 | `159cde9` | M2.2 generated public routes, `prototype.tsx` entry points (D-17) |
| #7 | `82bc6d2` | Scope decision (D-18) |
| #8 | `4e7b18b` | M2.3 production sign-in gate, server-side checks everywhere, gated thumbnails, sign-in rate limits, localhost by default (C-15, C-16) |
| #9 | `77774ca` | Field Notes identity (D-19) and Stockroom (D-20) accepted |
| #10 | `b5bb34d` | Field Notes identity implemented: tokens, type, gallery card, entry numbers, focus and contrast checks |
| #11 | `af43a87` | Stockroom implementation plan |
| #12 | `c0dead4` | Exact-origin check for every state-changing request, sign-in included (D-21) |
| #13 | `88f53f2` | Stockroom (D-20) |
| #14 | `e28ff40` | This handover document and the ROADMAP update |
| #15 | `82afdc9` | `next dev` no longer writes `AGENTS.md` |
| #16 | `277bbce` | Emulated-QA corrections: a Motion Tuner `<h1>`, interrupted view transitions, the slider's 44px hit area, a test race |
| #17, #18 | `a308786`, `065239a` | Documentation: the QA results; gallery card naming accepted as D-22 |
| #19 | `da600c7` | Final corrections after an independent audit: Stockroom records movements on plain-HTTP LAN addresses; stale documentation corrected |

In terms of the brief: the gallery, thumbnail workflow, metadata rules, CLAUDE.md, the example prototype, themes, mobile rules, the production gate, public routes and CI are **done**. A second, independent prototype (Stockroom) is **done**. The exceptions are listed in sections 5 and 6.

### Verification (`7ad7a07`)

On a fresh clone at `7ad7a07`, PR #19's code commit, after `npm ci` (Windows 11, Node 22.24.0, Chromium 160):

| Command | Result |
|---|---|
| `npm run verify` (metadata, routes, access check, lint, typecheck, build) | passed |
| `npm run check:ui` | 316/316 |
| `npm run test:units` | 47/47 |
| `npm run test:access` | 120/120 |
| `npm run test:routes` | 25/25 |
| `npm run test:metadata` | 29/29 |

GitHub Actions runs the same suite on Ubuntu for every pull request, plus the unit tests on **Node 20.11.0**, the minimum version. It passed on PR #19's head `1d8ddc5` before the merge; `main` is merged only when it is green (D-15). A fresh clone of `main` at `da600c7` gave the same results as the table above.

## 3. Running it locally

Requirements, install and every command are in the [README](../README.md). The short version:

```
npm ci
npx playwright install chromium      # only for check:ui and thumbnails
npm run dev                          # http://localhost:3000, no sign-in
```

### The production demo (gate on)

```
npm run password                     # prints the shared password once, and two lines
```

Put the two lines in `.env.local` (never commit it) with the origin:

```
TRAIL_PASSWORD_HASH=…
TRAIL_SESSION_SECRET=…
TRAIL_ORIGIN=http://localhost:3000
```

```
npm run build
npm start
```

Then open **http://localhost:3000**, exactly that address.

> **Use the address in `TRAIL_ORIGIN`, not the one `npm start` prints.** Next prints `Local: http://127.0.0.1:3000`. To the browser, `127.0.0.1` and `localhost` are different origins, and every state-changing request must come from `TRAIL_ORIGIN` exactly (D-21). Signing in at `127.0.0.1` therefore fails with a plain JSON 403:
>
> ![Signing in at the wrong address](handover/wrong-address-signin.webp)

Checked on 22 December on `88f53f2` with a fresh `.env.local`:
- at `http://localhost:3000`: sign-in, recording a delivery and Reset demo data all work;
- at `http://127.0.0.1:3000`: sign-in is refused (403 `cross_origin`);
- a write that carries a valid session but comes from `127.0.0.1`, or has no `Origin`, is refused (403); the same write from `localhost` succeeds (200).

**In `npm run dev`** the gate is off, but Stockroom's changes still need `TRAIL_ORIGIN` in `.env.local` and the page opened at that address. Without it, Stockroom loads but every change is refused (403 `origin_not_configured`: "Changes are refused because TRAIL_ORIGIN is not set…").

**On a phone** (trusted network only; plain HTTP): set `TRAIL_ORIGIN=http://<this computer's LAN address>:3000`, run `npm run start:lan`, and open that address. To the browser, a plain-HTTP address that isn't this computer is an insecure context, and some APIs are missing there. Until PR #19 that stopped Stockroom recording anything on a phone (`crypto.randomUUID` is undefined); `check:ui` now runs Stockroom on such an address. That check is emulated on this computer: it is not a test on a physical phone.

## 4. Demonstration walkthrough (about 10 minutes)

Run the production demo above, in a desktop browser, and on a phone if you can.

1. **Sign in.** Open `http://localhost:3000`. You land on the sign-in page; enter the password.
2. **Gallery.** Two entries, newest first, with entry numbers, tags and light/dark thumbnails. Search, filter by a tag, and switch Light / Dark / System. Narrow the window to phone width: one column, nothing scrolls sideways.
3. **Motion Tuner (№ 001).** Pick a preset, drag a slider and watch the replay. Randomize never overshoots; Reset restores the defaults; settings survive a reload.
4. **Stockroom (№ 002), the morning check.** The note at the top says the data is a shared demo. Press **10 need attention**: the list shows the 7 Low and 3 Out products, and the filter is in the address bar (reload, or share the link).

   ![Stockroom list, dark, 1280px](handover/stockroom-list-1280-dark.webp)

5. **Status display.** Each status is a word and a shape. Only Out is red; the orange signal colour marks selection, never status.
6. **A product.** Open *Blue centrefeed roll*. It shows the level, days left, a suggested reorder, a 30-day sparkline and the history. On a phone it is a bottom sheet; Back closes it.

   ![Product sheet, light, 1280px](handover/stockroom-sheet-1280-light.webp)

7. **Receive.** Choose Received, type 24 and watch the result line ("Level 2 → 26"), then press Record. A confirmation appears, the level and status update, and a new history row opens.

   ![After receiving, 375px](handover/stockroom-received-375-light.webp)

8. **Ship too many.** Choose Shipped and type 999: the line says "Only 26 on hand", and Record is refused on the field.

   ![Insufficient stock](handover/stockroom-insufficient-1280-dark.webp)

9. **A stocktake that someone overtook.** Open the same product in a second tab and record a shipment there. Back in the first tab, choose Counted, type a number and press Record. Stockroom says the stock changed; **Review** loads the new level and keeps the number counted.

   ![Stocktake conflict, 375px](handover/stockroom-count-conflict-375-light.webp)

10. **Catalogue.** Add a product (name, SKU, category, unit, cost in £, reorder point, opening level). Try a SKU that exists, to see the error on the field. Open *Manage categories…* at the foot of the category select to add or rename one.
11. **Reset.** *Reset demo data* → *Reset* restores the 60 products for everyone.
12. **The protection.** Open `http://127.0.0.1:3000` and try to sign in: refused, because it isn't Trail's configured address (D-21).

Other screens: [the list on a phone](handover/stockroom-list-375-light.webp), [the product sheet on a phone, dark](handover/stockroom-sheet-375-dark.webp), [a load error with Try again](handover/stockroom-error-375-light.webp), [the gallery on a phone](handover/gallery-375-light.webp).

## 5. Known limitations

### Stockroom's demo data
- **In memory, in one server process.** Everyone signed in shares one data set. It is lost when the server restarts, and it can't work across several server instances.
- **Seeded and resettable by anyone signed in.** 60 products and 90 days of history, generated the same way every time; *Reset demo data* restores it for everyone.
- **Capped.** At most 20,000 movements, after which changes are refused until a reset. Products and categories have no cap yet: anyone signed in can add them without limit until a reset (section 6).
- **Deliberately small (D-20):** no deleting products or categories, no user names in the history, GBP only, no import or export.
- **Not a real inventory system.** Nothing is stored durably; it demonstrates the API, access and conflict patterns.

### Trail overall
- **The address must match `TRAIL_ORIGIN` exactly** (section 3). The wrong address gives a plain JSON 403, not a friendly page.
- **Not hosted, and the gate is local only.** The leak tests pass locally and in CI, not yet on a host.
- **Sign-in rate limits are in memory.** One instance only; a sustained flood makes sign-in fail for everyone until edge rate limiting exists (C-15).
- **Testing is automated and emulated.** `check:ui` runs in headless Chromium at 375 and 1280px. An emulated mobile QA (2026-12-22) added 320–412px with touch, an axe scan and a keyboard-only walkthrough. Its findings were fixed in PR #16, and the gallery card names were kept (owner decision D-22). An independent read-only audit (2026-12-23) found that every check ran on `127.0.0.1`; PR #19 added one on a non-loopback HTTP address. There is **no physical-device check (Android or iOS Safari), no Safari/WebKit at all and no screen-reader pass yet**. Emulation is not equivalent to them.
- **No browser security headers.** Trail sets no `Content-Security-Policy`, frame restriction, `X-Content-Type-Options` (except on thumbnails) or `Referrer-Policy`, and Next's `X-Powered-By` is on. The session cookie is `SameSite=Lax`, which limits framing attacks; the headers belong with the hosting work (section 6).
- **The security review is partial.** The local checks against D-06 are recorded in ROADMAP (M3); what a host, OG routes and a reviewer independent of the implementation would add is still open.
- **Public sharing is incomplete.** og:image is not started; og:video is deferred (still mandatory, R22). Nothing is public yet.
- **CI is not a required check on `main`** (the GitHub plan doesn't allow it). The rule is manual: merge only on green (D-15).

## 6. Future hosting work

None of this is started. Hosting waits for the owner's decision on a provider and account (P-02).

1. **Choose the host (P-02)** and set the two secrets and `TRAIL_ORIGIN=https://<domain>` there.
2. **Meet C-15 before any hosted release:** HTTPS and HSTS; one instance or a shared store for the sign-in limits; rate limiting and DDoS protection at the edge; a trusted client-address header only if the proxy overwrites it; no shared cache for private responses; a body-size limit.
3. **Repeat the leak tests on the host** (`test:access`, `test:routes`) before telling anyone the URL.
4. **Preview deployments per pull request** (R07, R39), once the host exists.
5. **og:image (R21), then og:video (R22, P-04)**, before any prototype is made public.
6. **Stockroom** would need a real store before it held real data. That is out of scope: it is a demonstration. Before it is shared more widely, cap products and categories as movements are capped.
7. **Browser security headers** (a Content-Security-Policy with `frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`; `X-Powered-By` off), set in `next.config.ts` or at the edge, and checked on the host.

## 7. Remaining handover items

| Item | Who | Notes |
|---|---|---|
| Review and approve this handover as final | Owner | Not yet recorded (ROADMAP, M3) |
| Review the Proposed decisions C-01 to C-16 | Owner | DECISIONS.md, "Proposed" |
| Security review against D-06 | Owner | Partial: the local checks are recorded in ROADMAP (M3); a host, OG routes and an independent reviewer are open |
| A demonstration of the complete workflow: an agent builds a throwaway prototype from CLAUDE.md alone (M3 plan) | Owner, with Claude | Not started |
| Sign off the M1 foundation (ROADMAP) | Owner | Not yet recorded |
| Real-device check, both themes, on a phone (R33) | Owner, with Claude | Not performed. `npm run start:lan` on a trusted network |
| Screen-reader spot check (TalkBack, VoiceOver) | Owner, with Claude | Not performed. The axe scan and keyboard walkthrough are done (emulated, PR #16) |
| Hosting (P-02) and og:video production (P-04) | Owner | Section 6 |
