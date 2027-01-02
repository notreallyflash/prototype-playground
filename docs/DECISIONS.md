# Decisions

The record of product, architecture and design decisions for Trail, including where we depart from the original brief ("Designers, you need a prototype playground"). [ROADMAP.md](../ROADMAP.md) tracks the work; this file records why.

**How to read this file**

- **Accepted**: the owner decided or approved it. Changing it needs the owner.
- **Proposed**: Claude made the choice while implementing. It is in the code but **awaiting owner review**, and can still be reversed.
- **Pending**: not decided yet. The options are recorded, and nothing should be built that assumes an answer.
- **Who**: "Owner" means the project owner decided. "Claude" means Claude Code proposed or implemented it. All implementation so far is AI-assisted and reviewed by the owner before commit.

Each entry covers: context, the decision, alternatives considered, reasoning, and trade-offs.

---

## Accepted

### D-01: Motion Tuner is the first prototype
- **Status:** Accepted (Owner, 2026-12-17). Implemented; awaiting owner review.
- **Context:** The brief's Definition of Done needs one example prototype that follows every rule (decomposed files, metadata, HOW_IT_WORKS, a control panel with Randomize, mobile, light/dark). For the first demo, the same prototype also has to be the "independently accessible" one.
- **Decision:** Motion Tuner. v1 scope: one animated object, easing presets, duration and curve controls, live replay, Reset and Randomize. Springs come later.
- **Alternatives:** a type-scale generator (more practical, less expressive); a generative pattern toy (more expressive, less relevant to a company tool).
- **Reasoning:** Designers can use it, its controls are natural, a live preview demos well, Randomize means something, and it needs no new dependencies.
- **Trade-offs:** It risks looking like existing easing tools (cubic-bezier.com), so it has to earn its place through the quality of the preview. One object keeps v1 small but shows less than a multi-scene version would.

### D-02: The control panel stays simple, with no schema framework
- **Status:** Accepted (Owner, 2026-12-17). Implemented as a layout component, a slider row and a persistence hook.
- **Context:** The brief *suggests* ("consider") a shared library where controls are defined as a schema, with panel, persistence, Reset and Randomize for free. Reset and Randomize themselves are required.
- **Decision:** Shared building blocks only (`components/control-panel/`). Each prototype wires its own Reset and Randomize.
- **Alternatives:** A schema-driven panel generator, as the brief suggests.
- **Reasoning:** With one prototype, a schema layer would be guesswork about future needs. We can extract one once two or three prototypes show the real pattern.
- **Trade-offs:** Each prototype has a little more wiring, and Randomize and Reset behaviour can drift between prototypes. CLAUDE.md requires both buttons, which keeps the user-facing behaviour consistent.

### D-03: shadcn components are installed only as needed
- **Status:** Accepted (Owner, 2026-12-17). **Departs from the brief**, which says to install all components up front.
- **Context:** The brief installs everything so that prototypes "never wait on setup".
- **Decision:** Install a component when a prototype or the platform needs it. Currently installed: badge, button, input, label, sheet, slider, switch. `sheet` was removed while unused, then re-added when the shared control panel made it the default (D-11). `dropdown-menu` was tried for the theme selector and removed, because it depends on `tw-animate-css` (see C-11 and D-13).
- **Alternatives:** Install the full set up front, per the brief.
- **Reasoning:** Unused components are code nobody reviews, but agents still read them and may reach for them. Installing one takes a single command, so the setup cost is small.
- **Trade-offs:** An agent building a prototype sometimes has to run `npx shadcn add <component>` first. CLAUDE.md covers this.

### D-04: Claude handles routine git; the owner controls what reaches `main`
- **Status:** Accepted (Owner, 2026-12-17); amended (Owner, 2026-12-20). **Adapts brief section 3**, where agents branch, push and open PRs themselves.
- **Context:** The owner stays responsible for product decisions, review, testing and approval. Claude is a development partner.
- **Decision (since 2026-12-20):**
  - Claude may create branches and worktrees, stage, commit, push, create and update PRs, watch CI and resolve ordinary merge conflicts without asking.
  - Merging into `main`, deploying, force-pushing, rewriting shared history and changing security decisions each need the owner's explicit approval, every time.
  - Commits use the owner's git identity, set per commit. Commits, PRs and merge messages name only the owner, with no AI co-author or "generated with" lines. Unrelated work is never overwritten or discarded.
  - Other agents still prepare changes and stop.
- **Original decision (2026-12-17 to 2026-12-20):** Claude and other agents prepared changes in the working tree and stopped there. The owner did every commit, push, PR and deployment.
- **Alternatives:** The brief's fully agent-driven workflow, where the agent branches, pushes and opens a PR, which gives a preview link straight away.
- **Reasoning:** For a tool being considered for company use, a human gate on what enters the repository is worth more than speed right now.
- **Trade-offs:** Git history doesn't show which commits Claude prepared. Still slower than the brief's "ask from your phone, get a preview link" loop, because merges wait for the owner and previews wait for hosting (D-05).

### D-05: Build locally before hosting
- **Status:** Accepted (Owner, 2026-12-17). Hosting provider and account are still open (P-02).
- **Context:** The brief assumes a host with preview deploys from the start. D-06 makes the production gate mandatory before anything is hosted.
- **Decision:** Develop and demo locally. Test on a phone over the local network (`next dev -H 0.0.0.0`) rather than through a preview URL.
- **Alternatives:** Deploy previews now behind the host's own protection (such as Vercel Deployment Protection), then add the app's gate later.
- **Reasoning:** Nothing gets exposed by accident, and there's no premature commitment to a provider or account that may need to move to the company.
- **Trade-offs:** No shareable link for the Sunday demo. The brief's per-PR preview workflow (and R07) waits for P-02 and the gate.

### D-06: Production authentication is deferred but mandatory
- **Status:** Accepted (Owner, 2026-12-17). The mechanism is pending (P-03).
- **Context:** The brief requires a password gate in production, with all prototypes private by default.
- **Decision:**
  - No hosted release of any kind before the production gate exists.
  - No temporary or local-only placeholder password, and no gate in local development.
  - Authorisation must not rely on `proxy.ts` alone. Protected pages and API routes also check on the server (defence in depth).
  - Internal `/prototypes/<slug>` routes stay behind the gate **even for public prototypes**. Only `/p/<slug>` serves a `"public": true` prototype without signing in, and private or unknown slugs return 404 there.
  - Thumbnails and OG routes follow the same internal/public split.
- **Alternatives:** A quick placeholder password now; relying on host-level protection only.
- **Reasoning:** A placeholder tends to become permanent. Proxy-only checks fail if routing is ever bypassed or misconfigured.
- **Trade-offs:** Auth work lands in milestone 2, under time pressure. Until then, nothing can be shared outside the local machine.

### D-07: OG video stays mandatory, even though it is deferred
- **Status:** Accepted (Owner, 2026-12-17).
- **Context:** The brief says every public prototype gets og:image **and** og:video. The video is the most expensive part (recording, conversion, storage), and many platforms ignore og:video anyway.
- **Decision:** og:video stays a mandatory requirement on the roadmap, tracked as deferred. It is never silently dropped from the Definition of Done. How it is produced is pending (P-04).
- **Alternatives:** Drop it, or downgrade it to a stretch goal.
- **Reasoning:** The brief requires it, and the owner wants deferrals recorded honestly.
- **Trade-offs:** If it isn't done by handover, it must be listed as unfinished, with the remaining work spelled out.

### D-08: Metadata matches the brief exactly
- **Status:** Accepted (Owner, 2026-12-17). Implemented.
- **Context:** The brief defines seven `metadata.json` fields and says to bump `updatedAt` on every edit.
- **Decision:** Exactly those seven keys; an unknown or missing key fails the build. `updatedAt` is bumped on every change to a prototype, enforced by `npm run check:metadata` and bumped with `npm run touch -- <slug>`.
- **Alternatives:** Extra fields for company use (owner, status), as proposed in planning.
- **Reasoning:** Fidelity to the brief first. Extra fields can be added later as a recorded decision.
- **Trade-offs:** No owner or status fields for now, so the gallery can't filter by them.

### D-09: Follow the brief's folder structure, without a generated registry
- **Status:** Accepted (Owner approved the overall direction, 2026-12-17). Implemented. Amended by D-17: public routes are generated. There is still no registry.
- **Context:** In planning, Claude first proposed a generated registry (a script mapping each slug to its component), then withdrew it.
- **Decision:** Each prototype lives in `app/prototypes/<slug>/`, and Next.js routes it natively. `lib/prototypes.ts` reads the metadata.
- **Alternatives:** A generated registry; prototypes outside `app/` with one shared dynamic route.
- **Reasoning:** No codegen step, no stale generated files, and agents already know the pattern.
- **Trade-offs:** The public route `/p/<slug>` needs another way to render the same component (D-17). Folders and import rules keep prototypes **structurally** separate. They are **not a security sandbox**: prototypes share one origin, cookies, localStorage and server environment.

### D-10: npm is the package manager
- **Status:** Accepted (Owner, 2026-12-17).
- **Context / reasoning:** pnpm isn't installed on the development machine, and npm needs no setup.
- **Trade-offs:** Slower installs than pnpm. That doesn't matter at this size.

### D-11: Mobile controls use a bottom sheet by default; Motion Tuner's in-flow drawer is an exception
- **Status:** Accepted (Owner, 2026-12-17, after the audit). Implemented. Replaces C-06.
- **Context:** The brief says control panels fall back to a bottom sheet on mobile. For Motion Tuner, an overlay sheet hid the very object being tuned.
- **Decision:** `ControlPanelLayout` takes `mobile: "sheet" | "drawer"`, defaulting to `"sheet"` (the brief's rule). `"drawer"` is an opt-in exception: the controls sit in flow and the stage shrinks. Only Motion Tuner uses it, with the reason recorded in its HOW_IT_WORKS.md and in code. Both modes keep Reset and Randomize visible in a bottom bar.
- **Alternatives:** The drawer as the universal rule (rejected by the owner); a sheet everywhere.
- **Reasoning:** The brief's default works for most prototypes. The exception applies only where the user must watch the stage while tuning.
- **Trade-offs:** Two mobile modes to maintain. The sheet mode isn't used by any prototype yet, so it was verified once with a temporary fixture (ROADMAP, Verification evidence) rather than by `check:ui`.

### D-12: Randomize never overshoots; manual curves stay flexible
- **Status:** Accepted (Owner, 2026-12-17). Implemented.
- **Context:** The brief asks for decelerating curves with no bouncy overshoot. Motion Tuner's Randomize could produce y values from −0.2 to 1.2.
- **Decision:** Randomize keeps y1 and y2 within 0–1. Because a cubic bézier stays inside the hull of its control points, every random curve stays within 0–1. The manual Y sliders still allow −0.5 to 1.5 for deliberate experiments.
- **Trade-offs:** Randomize never suggests anticipation or overshoot curves, so users have to dial those in by hand.

### D-13: Dark is the default theme, with a Light / Dark / System selector
- **Status:** Accepted (Owner, 2026-12-17). Implemented. Replaces C-07.
- **Decision:** next-themes with `defaultTheme="dark"` and `enableSystem`. The header has a three-button selector (Light, Dark, System), with `aria-pressed`, 44px targets and the choice stored by next-themes. The selection is shown only after hydration, to avoid a mismatch.
- **Alternatives:** A dropdown menu (needs `tw-animate-css` for its animations, or edits to the shadcn source); a cycle button (hides the System option).
- **Trade-offs:** The selector takes about 140px of header width; long prototype titles truncate first.
- **Amended (Owner, 2026-12-30):** the System button's monitor icon was taken for a desktop layout switch. The selector is now one button that shows the choice in use and opens a menu naming all three: Light, Dark, Match device. It uses Base UI's Menu with a CSS transition, so `tw-animate-css` is still not needed. The default and the stored values (`light`, `dark`, `system`) are unchanged. It costs one more press, and on a phone it takes 44px of the header instead of about 140px.

### D-14: Icon-only buttons below `sm:`
- **Status:** Accepted (Owner, 2026-12-17). Implemented.
- **Decision:** Replay and the mobile Controls trigger show only their icon below `sm:` and add the label from `sm:` up. The label stays in the DOM as `sr-only`, so the accessible name is the same at every size. The drawer's chevron also appears only from `sm:` up.
- **Verified by:** `check:ui`, which measures visible width rather than DOM text.

### D-15: Merging only on green CI is a manual rule for now
- **Status:** Accepted (Owner, 2026-12-20).
- **Context:** GitHub can block merges when CI fails, but not for a private repository on the current plan. A PR with a failing "Checks" job can still be merged.
- **Decision:** Nobody merges into `main` unless "Checks" is green on the PR's latest commit, and the owner approves every merge. Enforcing this in GitHub is deferred.
- **Alternatives:** GitHub Pro; moving the repository to a company organisation on a paid plan. Making the repository public was ruled out, because it would expose private prototypes.
- **Trade-offs:** Nothing stops a mistaken merge. Revisit when the hosting and account decision (P-02) is made, or when more people can merge.
- **Superseded in part by D-23 (2027-01-02):** the context and the alternatives above describe the repository as private and rule out making it public. GitHub's record shows it has been public since 16 December 2026, and on 2 January 2027 the owner decided it stays public (D-23). Those sentences are kept as history. The rule itself is unchanged: nobody merges unless "Checks" is green on the latest commit, and the owner approves every merge.

### D-16: Access-control directions for v1
- **Status:** Accepted as directions (Owner, 2026-12-20). Implemented in M2.3 (merged in PR #8; C-15). Rate limiting keeps its counts in memory until the host is chosen (P-02).
- **Context:** D-06 makes a production gate mandatory. P-03 asked how it should work.
- **Decision:**

  | Area | Direction |
  |---|---|
  | Authentication | Shared password for v1, designed so SSO can replace it |
  | Session | Seven days, signed `HttpOnly` cookie |
  | Failed sign-ins | Real rate limiting, not only a fixed delay |
  | Production gate | Always on in every production build; fails closed if secrets are missing. `npm run dev` stays ungated (D-06) |
  | Authorisation | Checked in the proxy, and independently in pages, API routes and data access |
  | Public prototypes | A separate `/p/<slug>` route that checks the public flag itself |
  | Thumbnails | Protected delivery for private prototypes |
  | Private code | To be tested before the final architecture is chosen. Tested 2026-12-20; see P-03 |

- **Alternatives:** Individual accounts or SSO from the start; a fixed delay instead of rate limiting; the signed-header rewrite for `/p/<slug>`.
- **Trade-offs:** A shared password can't show who signed in or remove one person. Rate limiting needs shared state, so it depends on the host (P-02).

### D-17: One app with a strict gate, and one generated route per public prototype
- **Status:** Accepted (Owner, 2026-12-20). Public routes and `prototype.tsx` are implemented (M2.2, merged in PR #6); the gate is implemented in M2.3 (merged in PR #8; C-15).
- **Context:** The experiments in [ACCESS_ARCHITECTURE.md](ACCESS_ARCHITECTURE.md) showed that one shared dynamic route puts private code in the files public pages load.
- **Decision:**
  - One app, with a deny-by-default gate that also covers static files. Built in the security stage.
  - Each `"public": true` prototype gets its own generated `app/p/<slug>/page.tsx`. `metadata.json` is the only source.
  - Each prototype's `prototype.tsx` is its entry point, used by both its internal and its public page.
  - Prototypes are created by coding agents in the repository. There is no Add Prototype button. A guided way to prepare briefs for agents may come later.
- **Alternatives:** Two builds, public-only and private (stronger, but two deployments); one dynamic route (leaks); a rewrite with a signed header.
- **Trade-offs:** Adds a generation step and generated files, which D-09 avoided. The checks in C-14 keep them in step.

### D-18: Trail follows the brief; the runtime platform is a future direction only
- **Status:** Accepted (Owner, 2026-12-21).
- **Context:** A review on 2026-12-21 (PR #7) designed a runtime-managed platform in which employees create prototypes inside Trail through an AI agent. That contradicts the brief, which rules out creating prototypes from inside the app.
- **Decision:**
  - Trail follows the supervisor's brief. Claude Code is the development agent, working in the repository. It is not a feature of Trail.
  - No Add Prototype button, prototype-creation API, AI generation service or employee-facing coding agent.
  - The platform research is kept in `docs/future/`, labelled as outside the assignment. It needs the owner's decision and the supervisor's approval before any of it becomes work.
  - The aim is to do the brief exceptionally well: a distinctive product identity, meaningful and working prototypes, and high engineering quality.
  - [SCOPE.md](SCOPE.md) separates current requirements, accepted decisions, proposed improvements and ideas outside the assignment.
- **Alternatives:** Adopting the runtime platform now (needs approvals the assignment doesn't have, and a larger system than the time allows); deleting the research (loses work that may matter later).
- **Trade-offs:** Non-technical colleagues can't create prototypes themselves. Each new prototype still needs a developer with a coding agent.

### D-19: Trail's identity is Field Notes
- **Status:** Accepted (Owner, 2026-12-21). Resolves P-01. Implemented and merged (PR #10, `b5bb34d`, 2026-12-22); the plan is [design/FIELD_NOTES_PLAN.md](design/FIELD_NOTES_PLAN.md).
- **Decision:**
  - The Field Notes direction in [design/IDENTITY.md](design/IDENTITY.md): Trail as a field notebook, distinctive and consistent on every screen, stepping back when a prototype is open.
  - Blaze is the signal colour (Moss is not used): `oklch(0.76 0.155 55)` on ink, `oklch(0.52 0.15 42)` on paper. It marks selection, focus, the entry marker and "new" only.
  - Bricolage Grotesque for headings and the wordmark, Instrument Sans for body text and controls, JetBrains Mono for annotations and numbers, self-hosted through `next/font`.
  - Light and dark themes, dark by default, on the warm ink and paper palette.
  - Permanent entry numbers in the private gallery, from a committed register (`lib/entry-numbers.json`): assigned once, never changed or reused, checked against the base branch. Never shown on public pages, so the size of the private collection doesn't leak.
- **Alternatives:** Moss as the signal (reads as "success", which Stockroom needs); Geist for body text (one family fewer, but keeps the default look); numbers computed from `createdAt` (not stable).
- **Trade-offs:** Three font families instead of two. A register file to maintain, with a script and a check so nobody edits it by hand.
- **Implementation notes** (where the build differs from the plan):
  - The favicon is a data URL in the root layout's metadata, not `app/icon.svg`: with the gate on, a file route answers 401 signed out, and changing the gate's allowlist is a security decision.
  - JetBrains Mono loads its cyrillic subset as well as latin, because "№" is only there (about 10 KB more).
  - The 404 (`app/not-found.tsx`) is static and the same for everyone: it doesn't read the session, so private and unknown addresses stay byte-identical. Its link goes to the root, not to "Experiments". `check:access` treats not-found pages as open and forbids private imports there.
  - On phones the prototype header shows the back arrow and the title, not the entry number, so the title fits; the number shows from `sm:` up and on every gallery card.
  - Motion Tuner's preset buttons dropped their own 50% signal ring (2.2–2.95:1, hidden in forced colours) for the shared outline, and slider thumbs now show it too. Its page uses `PrototypeHeader`. Both are prototype-folder changes, so its `updatedAt` was bumped; at rest it looks the same, so its thumbnails stand.
  - `check:metadata` holds a slug to its number: a slug in the base and the branch keeps its number, and a retired entry stays retired under its slug. So a renamed prototype's old slug can't be numbered again in the same PR.

### D-20: Stockroom is the next major prototype
- **Status:** Accepted (Owner, 2026-12-21). Resolves P-05. Implemented and merged (PR #13, `88f53f2`, 2026-12-22).
- **Decision:** as in [proposals/P-05-stockroom.md](proposals/P-05-stockroom.md): the name Stockroom; shared in-memory demo data for signed-in users, clearly documented and labelled as temporary and reset on restart; about `max-w-5xl` where needed, with tables on desktop and cards on phones; every stock change is a movement with a reason; every API route checks access; the prototype stays self-contained.
- **Alternatives:** per-browser data in `localStorage` (leaves the API with nothing real to protect); a prototype that extends Motion Tuner (doesn't test independence).
- **Trade-offs:** Everyone signed in shares one data set, and it resets when the server restarts.
- **Amended (Owner, 2026-12-22), for the implementation plan [proposals/P-05-stockroom-plan.md](proposals/P-05-stockroom-plan.md):**
  - Status colours follow D-19, which takes precedence over P-05: status words and small shapes; the signal colour (Blaze) is never a status colour; red (the `destructive` token) only for "Out".
  - Prices in GBP only (integer pence, `en-GB` formatting); no multi-currency support. *Changed to dinars by C-34.*
  - Node 20.11 stays the minimum. Pure business logic is written as JavaScript modules (checked JSDoc) so its unit tests run on Node 20.11; the runtime requirement is not raised for TypeScript tests.
  - The owner approved the revised plan on 2026-12-22.
- **Implementation notes (2026-12-22, `feat/stockroom`):** built as planned (W1–W9, the seven stages). Decided during implementation:
  - Each Stockroom sheet (product, Add product, categories) is a `Panel`: a side panel from `lg:`, a bottom sheet below, like the control panel. The product sheet's URL is `?product=<id>`; opening it pushes a history entry, so Back closes it.
  - A stale product edit (409) offers Review, which takes the latest values for the fields the user didn't change and keeps the ones they did, so nobody's change is overwritten unseen. A stale stocktake keeps the number counted.
  - The toast is about 40 lines in the prototype, not a dependency.
  - `app/prototypes/stockroom/server/*.mjs` may only be imported through `server/index.ts` (`server-only`); an ESLint rule enforces it outside the server folder.
  - Platform changes, small and generic: `npm run test:units` runs every prototype's `*.test.mjs` with `node --test`, and CI runs it on the current Node and on Node 20.11; `check:ui` runs `scripts/lib/stockroom-checks.mjs` when Stockroom exists, reusing the contrast helpers now exported from `identity-checks.mjs`; thumbnail capture also waits until nothing on the page is `aria-busy`; the build-test fixtures leave out each real prototype's `app/api/<slug>/` along with its folder.

### D-21: State-changing requests must come from TRAIL_ORIGIN exactly
- **Status:** Accepted (Owner, 2026-12-22); scope widened to sign-in and sign-out by the owner the same day. Implemented on `feat/api-write-origin`, before Stockroom (plan §5a).
- **Decision:** every `POST`, `PUT`, `PATCH` and `DELETE` request must carry an `Origin` header exactly equal to the configured `TRAIL_ORIGIN`. Missing, `null`, malformed and mismatched origins are refused (403), sibling subdomains included, and so is a cross-site `Sec-Fetch-Site`. `Host` and forwarded headers are never a substitute: with `TRAIL_ORIGIN` unset, every write is refused. `GET`, `HEAD` and `OPTIONS` are unaffected (any other method counts as a write). The origin is checked before the session, so a cross-origin write gets 403 whether or not it is signed in.
- **Sign-in and sign-out (Owner, 2026-12-22):** they follow the same rule. Before, with `TRAIL_ORIGIN` unset they trusted the loopback address from `Host` and accepted a missing `Origin`. Now nobody can sign in without `TRAIL_ORIGIN`, even on this computer; the sign-in page says sign-in isn't configured instead of showing a form that would fail.
- **Implementation:** one pure rule, `writeOriginProblem(config, method, headers)` in `lib/access/core.mjs`, applied in two layers: `proxy.ts` refuses any write not from `TRAIL_ORIGIN`, on every path, signed in or not; and the handlers check again, API writes with `apiWriteDenied(request)` (`lib/access/server.ts`) and the sign-in routes with `authWriteDenied(request)` (`lib/access/auth-routes.ts`). A refusal is 403 `{ "error": { "code": "cross_origin" | "origin_not_configured", "message" } }`, `no-store`, logged once per reason without header values. `check:access` requires `apiWriteDenied(<the handler's request>)` as the first statement of every `POST`, `PUT`, `PATCH` and `DELETE` handler, requires the two sign-in routes to re-export only their handler, requires both handlers to start with `authWriteDenied(request)`, and refuses write handlers in other open files. `apiWriteDenied` applies in `next dev` too; the proxy doesn't, because Next's own development endpoints use POST.
- **Tests:** unit tests of the rule (the exact origin; external, sibling, child and parent domains, look-alikes, other scheme or port, missing, `null`, empty, trailing slash, path, whitespace, case, user info, two values, a cross-site or same-site `Sec-Fetch-Site`; forged `Host`, `X-Forwarded-*` and `Referer`; unset `TRAIL_ORIGIN`; reads never refused); checker tests for each way a handler can skip or misuse the guard; and production builds: every write method allowed from `TRAIL_ORIGIN` (401 signed out), refused from every other origin signed in or not, with forged headers, and without `TRAIL_ORIGIN`; reads unaffected; sign-in and sign-out refused without the exact origin. A build without `proxy.ts` shows the handlers refuse on their own, and an unguarded route shows the proxy does. Each layer was removed in turn to show the tests fail.
- **Why:** the session cookie is `SameSite=Lax`, which stops cross-site writes but not writes from another origin on the same site (a sibling subdomain, once hosted). Stockroom adds the first API that changes data.
- **Alternatives:** relying on `SameSite=Lax` and a JSON content type (leaves sibling origins open); checking `Sec-Fetch-Site` alone (not sent by every client); deriving the origin from `Host` locally (rejected by the owner: a client controls it).
- **Trade-offs:** a local production server needs `TRAIL_ORIGIN` (`http://localhost:3000` in `.env.local`) to sign in at all, and must be opened at exactly that address; `npm run dev` needs it for Stockroom's writes. The test servers set it to their own address.


### D-22: Gallery cards are named by their title; the rest of the card is its description
- **Status:** Accepted (Owner, 2026-12-22). Implemented (unchanged since PR #10); proposed as C-17 after the emulated mobile QA (finding F1, PR #16).
- **Owner's decision:** the visible prototype title stays the card's accessible name; the other metadata and the description are exposed separately, as its accessible description.
- **Context:** axe-core 4.14 reports `label-content-name-mismatch` (WCAG 2.5.3 Label in Name) on both gallery cards. The rule compares a link's accessible name with *all* the text inside it.
- **Evidence:** Read from Chromium's accessibility tree on the `82afdc9` build. Each card is one link:
  - **Name:** "Stockroom" (from `aria-labelledby`, the card's `<h2>`).
  - **Description:** "Entry 2 #inventory #operations today Inventory for a small team: …".
  - **Visible text:** "№ 002" (hidden from screen readers; its words are in the description), the tags, the date, the title and the description.
  - The visible title, the card's label, is the whole accessible name, word for word. A speech-input user who says "click Stockroom" reaches it; `getByRole("link", { name: "Stockroom" })` matches exactly one link.
- **Decision:** Keep the name as the title. 2.5.3 asks that the visible *label* be part of the name, and it is. The tags, date and description are supporting text rather than the label. Putting all of it in the name would make every card a long announcement that starts with tags (the reason for the current design, PR #10). The rule stays on in scans. Only this finding is accepted, and only while each card's name equals its visible title (the QA scan checks both).
- **Alternatives:** Name the card by all its visible text (long, and it starts with "#inventory"). Or make only the title the link and keep the rest outside it (a smaller target, and a different card design).
- **Trade-offs:** Automated scans keep reporting this finding, so each scan has to check that it is still only the accepted one.

---

### D-23: Trail's repository is public, on purpose
- **Status:** Accepted (Owner, 2027-01-02).
- **Context:** The repository has been public on GitHub since 16 December 2026, the day it was created. Some documents, D-15 among them, were written as if it were private.
- **Decision:** It stays public, so that recruiters and other developers can inspect the work: the prototypes, the source, the development history and the technical decisions.
- **What this does not change:** the running application is still private. The gate (D-16, D-17, D-21) refuses every request without a session, every prototype is private by default in the app, and reviews stay in the browser that made them. A public repository is not a public application.
- **What it asks of every change:** nothing secret, no personal detail and no folder path of one computer goes into a tracked file; project descriptions say only what each project's own files support. `.env.local` stays ignored, and `.env.example` keeps its values empty.
- **Supersedes:** the parts of D-15 that call the repository private and rule out making it public.
- **Left open:** whether to enforce D-15's rule in GitHub now that the repository's plan allows it.

## Proposed (made during implementation, awaiting owner review)

These are in the code now. Each can be changed after review.

### C-01: Next.js 16.5, React 19.3, Tailwind v4
- **Who:** Claude, 2026-12-17.
- **Context:** The brief suggests Next.js (App Router), TypeScript and Tailwind.
- **Decision:** The current create-next-app defaults. Next 16 renamed `middleware.ts` to `proxy.ts`, which the auth work (D-06) will use.
- **Alternatives:** Pinning an older major for more mature ecosystem support.
- **Trade-offs:** Newer releases have fewer community answers, and some APIs differ from older docs.

### C-02: shadcn uses the `base-nova` style (Base UI)
- **Who:** Claude, 2026-12-17.
- **Context:** This is what `shadcn init --defaults` currently produces.
- **Decision:** Base UI primitives, with the `cn` package instead of clsx and tailwind-merge.
- **Alternatives:** The Radix-based styles.
- **Trade-offs:** Usage differs from most online examples (a `render` prop, sliders taking array values). CLAUDE.md documents this, and agents have to check component source rather than assume Radix APIs.

### C-03: No `app/prototypes/[slug]` dynamic route
- **Who:** Claude, 2026-12-17. **Departs from the brief's structure listing.**
- **Context:** The brief's tree includes a `[slug]` dynamic route alongside the static prototype folders, without saying what it's for.
- **Decision:** Leave it out. Static folders already serve `/prototypes/<slug>`, and Next returns 404 for unknown slugs. Public routes are separate files, not `/p/[slug]` (D-17).
- **Trade-offs:** If the brief meant something specific by that route, we'd add it back once we know what.

### C-04: Gallery data is read at build time
- **Who:** Claude, 2026-12-17.
- **Decision:** The gallery is a static page built from metadata at build time.
- **Trade-offs:** A thumbnail captured after a build only shows after the next build; `next dev` shows it straight away. This may change when auth makes pages dynamic.

### C-05: Thumbnail format and capture
- **Who:** Claude, 2026-12-17.
- **Decision:**
  - WebP, 640×400 (a **16:10** ratio), captured by Playwright from a production build with reduced motion emulated.
  - Elements marked `data-thumbnail-hide` are hidden during capture.
  - Cards use a plain `<img>` with `?v=updatedAt` to bust caches, because Next 16 needs extra config for query strings on optimised local images.
  - Files live in `public/thumbnails/`.
- **Trade-offs:**
  - The 16:10 ratio anticipates P-01, where the ratio is still open.
  - Files in `public/` are served to anyone. That's fine locally, but once hosted it conflicts with D-06 (private thumbnails must stay behind the gate). **The current `public/thumbnails/` files must not be hosted until thumbnail access control exists** (M2; mechanism in P-03).

### C-06: superseded by D-11
The in-flow drawer is no longer the universal mobile rule; see D-11.

### C-07: superseded by D-13
The theme decision was accepted with a System option; see D-13.

### C-08: `usePersistentState` is built on `useSyncExternalStore`
- **Who:** Claude, 2026-12-17.
- **Decision:** The server snapshot is `null`, so values load on mount. Storage access is wrapped, with an in-memory fallback, and values stay in sync across tabs. Keys are namespaced per prototype (brief rule).
- **Trade-offs:** More code than a `useEffect` plus `localStorage` version, but no hydration mismatch and no setState-in-effect.

### C-09: One discovery module for the app and the scripts
- **Who:** Claude, 2026-12-17 (approved fix from the audit).
- **Context:** The app (`lib/prototypes.ts`) and the scripts each had their own folder scanning and thumbnail naming, and they behaved differently: a folder without metadata crashed the build with a raw error, while the scripts silently skipped it.
- **Decision:** `lib/prototype-discovery.mjs` (plain JS, so the Node scripts need no build step) owns the discovery rules and thumbnail file names. Every folder under `app/prototypes` must be a valid prototype except Next's reserved folders (`_private`, `(group)`, `[dynamic]`, `@slot`, dotfiles). A non-kebab name, a missing `metadata.json`, invalid JSON or invalid metadata is reported the same way: it fails the app build, and the scripts print every problem and exit 1.
- **Trade-offs:** A stray folder now blocks the build rather than being ignored. That's intended, so mistakes surface.
- **`getPrototype()`:** kept, because the planned `/p/<slug>` route (R19) must look up one prototype and check `public` on the server.

### C-10: Gallery filtering uses the View Transitions API
- **Who:** Claude, 2026-12-17 (approved: "smooth filtering transitions").
- **Decision:** Search, tag and "Show hidden" changes run inside `document.startViewTransition`. Each card has a `view-transition-name`, so cards fade and slide (250ms, `cubic-bezier(0.25, 1, 0.5, 1)`, defined in `app/globals.css`). Where the API is unsupported, or with reduced motion, the update is instant. The search box keeps its own immediate state, so typing is never delayed.
- **Alternatives:** A motion library (a new dependency); CSS grid-row height tricks (cards in a responsive grid would jump between columns).
- **Trade-offs:** Browsers without view transitions get instant filtering. The view-transition CSS is global, so any future view transition inherits the same timing.

### C-11: Repository hygiene
- **Who:** Claude, 2026-12-17 (approved fixes from the audit).
- **Decision:**
  - Removed create-next-app's default favicon and boilerplate (the config comment, a redundant `viewport` export).
  - `.gitignore` allows `.env.example`.
  - `.gitattributes` sets `* text=auto eol=lf` and marks images, video and fonts as binary.
  - `tw-animate-css` removed, because no installed component uses it.
- **Trade-offs:** The app has no favicon until P-01 provides one. **shadcn components that use `animate-in` / `fade-in` classes (dropdown-menu, select, popover, …) need `tw-animate-css` back, or have to be rewritten to use Base UI's `data-starting-style` transitions.** CLAUDE.md warns about this.

### C-13: CI runs on pull requests only, with no secrets
- **Who:** Claude, 2026-12-20 (task M2.1, requested by the owner).
- **Context:** M2 needs every PR checked (R40, R41). `check:metadata` compared files with `HEAD`, so on a clean CI checkout the `updatedAt` check could never fail.
- **Decision:**
  - One GitHub Actions job runs `test:metadata`, `check:metadata` against the base branch, `verify` and `check:ui`, on Node 22.
  - `check:metadata` takes `--base <ref>` and compares with the point where the branch left it. A base that can't be resolved is an error, not a skip. Without `--base` it still compares with `HEAD`.
  - In CI the base is `HEAD^1`: GitHub checks out the PR merged into its base branch, so the first parent is the base.
  - The job uses `pull_request` (never `pull_request_target`), a read-only token and no secrets. Actions are pinned to commit hashes.
- **Alternatives:** Parallel jobs (each would install and build again); fetching the full history to diff against `origin/main`.
- **Trade-offs:** Steps run one after another, so the first failure hides later ones. Pinned actions have to be updated by hand. GitHub doesn't block merging when CI fails; see D-15.

### C-14: How public routes are generated and checked
- **Who:** Claude, 2026-12-20 (implements D-17).
- **Decision:**
  - Generated files are committed, so making a prototype public shows up in the PR.
  - `npm run dev` and `npm run build` regenerate them. `npm run verify` (so CI too) fails if the committed ones are out of date, and so does a plain `next build`.
  - The generator checks everything before it writes or deletes anything. It removes only files with its own marker, and refuses if `app/p` holds anything else, including a `[slug]` route.
  - Each public page also checks `public` on every request, and returns 404 if it is no longer true.
  - Public pages don't show Trail's header, because its back link leads to the private gallery. They have no theme selector, so they are dark unless the visitor has another theme saved.
  - `"hidden"` only affects the gallery. A hidden public prototype still has its public page.
  - Tests build fixtures with planted markers for real, then search what each public page can load.
- **Alternatives:** Ignoring the generated files in git (a prototype could become public without a visible change); static public pages (no check per request).
- **Trade-offs:** Per-request checks mean public pages aren't prerendered. The tests add about half a minute to CI.

### C-15: How the production gate is built
- **Who:** Claude, 2026-12-21 (implements D-16 and D-17, M2.3).
- **Decision:**
  - **When the gate is on (revised 2026-12-21, second review, finding 1):** in every production build, decided when the code is built. `gateEnabled()` is `process.env.NODE_ENV !== "development"`, which Next replaces with a literal in compiled code ("production" for every `next build`). So a production build stays gated even when started with `NODE_ENV=development` or `test`, which `next start` allows with only a warning; before this fix such a start served everything. Next itself refuses `next build` with `NODE_ENV=development`, and `next.config.ts` throws if `experimental.allowDevelopmentBuild` (the one switch that would compile a build as development) is set. No environment variable can turn the gate off. In `next dev` there is no gate (D-06), and the proxy answers only requests whose `Host` is `localhost`, `127.0.0.1` or `[::1]` (403 otherwise), on top of `npm run dev` listening on 127.0.0.1 only (C-16).
  - **Layer 1, `proxy.ts`:** no `matcher`, so it sees every request. Off in `next dev` (D-06). Signed out, it allows only `/login`, the two auth routes, `/p/*`, a public prototype's thumbnails, and the build-time allowlist of built files. Pages redirect to `/login?next=…`; everything else gets 401. Private built files are sent as `private, max-age=31536000, immutable` when signed in.
  - **The allowlist** is written by `compiler.runAfterProductionCompile` in `next.config.ts`, so a plain `next build` makes it too. It starts from each open route's client manifest and the root files, then follows every file those name, including fonts named relatively in CSS. If it is missing, signed-out visitors get no built files at all.
  - **Layer 2, the server:** `requireAccess()` in every private page, layout, template and `generateMetadata`; `apiAccessDenied()` in every API route; a check in every metadata route (Open Graph and Twitter images, icons, sitemaps, robots, manifest) and every server action; and a check in `getPrototypes()`. `npm run check:access` parses the code (TypeScript's parser), so a check in a comment or a string doesn't count, and it must be the first statement, so no branch skips it and nothing runs before it. Re-exported handlers, `export *` and static metadata files below `app/` are refused, because they can't be checked. The open files (the root layout, the sign-in page and routes, the thumbnails route) are listed with reasons and have their own rules. Reading the cookie first makes every gated page dynamic, so nothing private is prerendered.
  - **Secrets:** `TRAIL_PASSWORD_HASH` (scrypt, N = 2^14, written with colons because Next's `.env` loader expands `$`) and `TRAIL_SESSION_SECRET` (at least 32 characters), made by `npm run password`. If either is missing or invalid, every request gets a 503, signed in or not.
  - **Session:** `trail_session` = `v2.<expiry>.<HMAC-SHA256>`, seven days, `HttpOnly`, `SameSite=Lax`, `Secure` whenever the trusted origin is https (never from `X-Forwarded-Proto`). The HMAC covers a SHA-256 of the current `TRAIL_PASSWORD_HASH` as well as the expiry (finding 5), so a new hash (a new password, or the same one hashed again) ends every earlier session, and so does a new `TRAIL_SESSION_SECRET`. The cookie holds neither. Cookies dated further ahead than seven days are refused. Only `lib/access/core.mjs` reads it, so SSO replaces that file.
    - **Procedure, to change the password or sign everyone out (for example after a leak):** run `npm run password`, replace **both** `TRAIL_PASSWORD_HASH` and `TRAIL_SESSION_SECRET` where Trail reads them (`.env.local`, or the host's secret settings), and restart Trail. Every existing session is refused from then on, on every page, API route, thumbnail and built file (tested).
  - **Sign-in:** a plain HTML form, so it works without JavaScript. After sign-in, only same-site paths are followed. Sign-in and sign-out POSTs are refused when `Sec-Fetch-Site` is present and not `same-origin`.
  - **The trusted origin (revised 2026-12-21, second review, finding 3):** every security decision (the `Origin` check, the sign-in redirect, the `Secure` flag) uses one origin, and no decision reads `X-Forwarded-*` any more.
    - **`TRAIL_ORIGIN` set:** that origin, whatever `Host` says. `Origin` must equal it exactly, and a POST without one is refused. It must be https, or http for `localhost` or a private network address (10/8, 172.16/12, 192.168/16) for `npm run start:lan`. An invalid value closes Trail (503) instead of falling back.
    - **Unset:** only requests addressed to this computer (`Host` `localhost`, `127.0.0.1` or `[::1]`) are served, and their origin is that address for redirects. Since D-21 (2026-12-22) nothing can be changed without `TRAIL_ORIGIN`, signing in included: a missing `Origin` and the loopback `Host` are no longer accepted for a write. Every other request gets 503, in the proxy and again in `hasAccess()`, the sign-in routes and the sign-in page, so a hosted Trail without `TRAIL_ORIGIN` is closed rather than quietly trusting headers. A non-browser client can forge a loopback `Host`, but gains nothing: it still needs the password, and its cookie and redirect are its own. This also refuses DNS-rebinding requests to a local server.
  - **Guessing and rate limiting (revised 2026-12-21 after review):** Next.js keeps any `X-Forwarded-For` a client sends and never adds the real address, so without a proxy Trail has no trustworthy client identity. A limit keyed on a forged address lets anyone lock out a victim, and the earlier global limit (100 per 15 minutes) let anyone lock out everyone. Now:
    - `npm run password` generates the password: six groups of four characters, about 119 bits, so online guessing is hopeless. There is no option to type your own (revised in the second review): length says nothing about how guessable a phrase is, and anyone who reads `TRAIL_PASSWORD_HASH` can guess offline without any throttle.
    - A global throttle on password checks (burst 10, then 5 a second) caps guessing and scrypt's CPU cost. **Under a sustained flood, legitimate sign-ins fail, not just slow down** (finding 2): in a test, one client sending 8 wrong passwords a second made 7 of the owner's 10 sign-ins fail with "too many sign-ins". The throttle is kept because removing it would let anyone tie up the CPU with scrypt; no tested alternative protects both. Before any hosted release, the edge must rate-limit `/api/auth/login` per client address (for example 10 a minute), so one source can't empty the throttle; a distributed flood still needs the host's DDoS protection.
    - A per-client limit (10 attempts per 15 minutes, cleared by a success) applies only when `TRAIL_CLIENT_IP_HEADER` names a header that a trusted proxy sets and overwrites. For `x-forwarded-for` the last entry is used. Off by default. Each attempt counts when it starts, so parallel requests can't overshoot. IPv6 clients count per /64. **Everyone behind one address shares one limit** (finding 7): an office NAT, a VPN exit or mobile carrier NAT. Ten wrong attempts from any of them, a colleague's typos or an attacker on the same network, lock all of them out of signing in for up to 15 minutes, and a success by any of them clears the count for all. Signed-in people are unaffected. Enable it only where users don't share addresses with untrusted people, or rely on edge rate limiting instead.
    - Signed-in sessions are never affected.
  - **Thumbnails** moved from `public/thumbnails/` to `thumbnails/`, served by `app/thumbnails/[file]/route.ts` (`private, max-age=3600` when signed in; `public, max-age=300` for public prototypes). The image optimizer is off (`images.unoptimized`), and `/_next/image` is refused.
  - **Caching (revised 2026-12-21, second review, finding 4):** signed in, the proxy marks every response except built files and thumbnails `private, no-store`: pages, router data, prefetches and API responses. `next.config.ts` also sends `private, no-store` and `Vary: Cookie` on every `/api` response, so API responses stay private without the proxy. Private built files are `private, max-age=31536000, immutable` when signed in. Allowlisted public built files keep Next's `public, max-age=31536000, immutable`, and public thumbnails `public, max-age=300`.
  - Production source maps stay off.
  - A Sign out button appears in the header in production.
- **Tests:** `npm run test:access` (in CI): unit tests; the access checker's tests (every kind of entry point without its check, and checks only in comments, strings or branches); and real fixture builds. One crawls every built file and its `.map` signed out, and tries path tricks, forged Next headers, forged and expired cookies, missing secrets, sign-in, throttling, a trusted proxy, a hosted `TRAIL_ORIGIN` and sign-out. One has `proxy.ts` deleted, to show the server checks hold alone. The hardening suite (`access-hardening.build.test.mjs`) starts the same build with `NODE_ENV` development, test and production; builds under `NODE_ENV=test`; refuses `allowDevelopmentBuild`; sends forged `Host` and `X-Forwarded-*` headers with and without `TRAIL_ORIGIN`; checks caching for pages, router data, prefetches, HEAD and API responses; rotates the password hash and secret; and checks that `next dev` refuses other addresses. Each fix was shown to be caught by these tests when the old behaviour was put back.
- **Alternatives:** two builds, public-only and private (D-17 keeps it as the fallback); an allowlist crawled from a running server (needs a server during the build); the host's own login (tied to one host, untested).
- **Trade-offs:** The proxy runs on every request, built files included, which adds a little latency. The allowlist depends on Next's manifest format, so a Next upgrade must pass `test:access`. **Rate limiting is not production-ready for more than one server instance:** counts are in memory, so each instance has its own, and they reset on restart. Any host needs a shared store or its firewall's per-IP rule (P-02).
  - **Flooding:** see the global throttle above: during a sustained flood, new sign-ins fail until it stops or the edge blocks it. Signed-in people are unaffected.
  - **Misconfiguration:** setting `TRAIL_CLIENT_IP_HEADER` when Trail is not behind a proxy that overwrites that header brings back victim lockout. Set it only for a known host.
  - **Scrypt memory:** each check uses about 16 MB. The throttle bounds how many run at once (about ten), so the peak is around 160 MB.
  - **The LAN mode** (`npm run start:lan`) is plain HTTP, so the password and cookie cross the network unencrypted. Use it only on a network you trust.
  - **Signing out** clears the cookie in that browser only. A copied cookie stays valid until it expires, unless the hash or secret is replaced (the procedure above).
  - **What the hosting layer must provide (P-02), before any hosted release:**
    1. HTTPS only, with HTTP redirected and HSTS set at the edge.
    2. `TRAIL_ORIGIN` set to the one public origin, plus the two secrets, in the host's secret settings. Without it, Trail refuses every request that isn't addressed to localhost (503), so a forgotten value shows at once.
    3. Exactly one server instance, or a shared store for the sign-in limits. With several instances the in-memory limits multiply and reset independently, so they are **not** suitable as they are.
    4. Per-client rate limiting on `/api/auth/login` at the edge (for example 10 a minute per address), plus DDoS protection. This is what keeps a flood from making sign-in fail for everyone; the in-app throttle only protects the CPU.
    5. `TRAIL_CLIENT_IP_HEADER` only if the platform documents a header it sets itself and overwrites (a single-value one such as a CDN's connecting-IP header is best). Behind several proxies, the last `X-Forwarded-For` entry is a proxy, so every client would share one key.
    6. No shared cache for anything but `/p/*`, public thumbnails and allowlisted built files. Trail sends `no-store` or `private` everywhere else, and the edge must respect it.
    7. Start the server with `next start` (or the host's equivalent) from a `next build`. The value of `NODE_ENV` doesn't matter any more, but never deploy a `next dev` server.
    8. A body-size limit on requests at the edge (Next keeps at most 10 MB of a body for the proxy).
  - **What the application enforces on its own:** the gate in every production build; the session signature, expiry and binding to the current password hash; the server-side checks on every page, layout, API route, metadata route, server action and thumbnail; deny-by-default for built files; fail-closed on missing or invalid configuration and on requests to other addresses without `TRAIL_ORIGIN`; `private, no-store` on signed-in and API responses; the `Origin` and `Sec-Fetch-Site` checks; the global throttle; and the per-client limit when configured.
  - **The shared Tailwind CSS** is loaded by the sign-in page, so it is open to signed-out visitors. It is built from every source file, so a private prototype's arbitrary-value classes (such as `content-['…']`) would be visible there. Prototype-specific CSS belongs in a CSS module, which gets its own gated file.

### C-16: Trail listens only on this computer by default
- **Who:** Claude, 2026-12-21 (the owner asked for it).
- **Decision:** `npm run dev` and `npm start` bind to 127.0.0.1. `npm run start:lan` (0.0.0.0) is the one explicit way to test from a phone, with the gate on. There is no `dev:lan`: `next dev` opened from another device never becomes interactive (Lessons), and the dev server has no gate. (Revised 2026-12-21: the LAN mode also needs `TRAIL_ORIGIN=http://<LAN address>:3000`, because without it Trail answers only requests addressed to this computer. And `next dev` now refuses requests whose `Host` isn't this computer's, in case it is started on another address.)
- **Alternatives:** `localhost` (Node may bind only to ::1 on Windows, so 127.0.0.1 can fail); a LAN dev mode with `allowedDevOrigins` (exposes an ungated server).
- **Trade-offs:** Phone testing needs a production build and the two secrets.

### C-18: HOW_IT_WORKS.md is shown in the app, signed in only, with a reader written here
- **Who:** Claude, 2026-12-23, at the owner's request (ROADMAP M4.3).
- **Context:** A colleague could open a prototype but had to go to GitHub to read how it works. *(As first written, this called GitHub "a private repository". The repository is public, by the owner's decision: D-23. The reason for the page is unchanged: documentation is read where the prototype is used.)*
- **Decision:** One page, `/how-it-works/<slug>`, opened from the title in the prototype's header. It checks access itself and looks the slug up among the discovered prototypes before reading the file. It is for signed-in visitors only, **for public prototypes too**: the document describes the code, and `/p/<slug>` neither links to it nor carries its text. The file is read on each request, so no built file holds it. The Markdown reader is about 200 lines in `lib/markdown.mjs` and returns data, not HTML, so nothing in a document can become markup.
- **Alternatives:** A Markdown package (`react-markdown`, `marked`): more complete, but a dependency and, for some, an HTML path to sanitise. A link on the gallery card: the card is one link already, and a link inside a link is invalid. Putting the page under `app/prototypes/[slug]/`: discovery and the test fixtures treat that folder as prototypes only.
- **Trade-offs:** The reader covers what CLAUDE.md asks these files to contain and shows the rest as plain text; images and raw HTML are not rendered. Code blocks scroll sideways inside their box, not wrap, because wrapping breaks the ASCII diagrams; this departs from "code blocks wrap" for this page only. On a phone there is no room for the icon beside a whole title, so the title is underlined there and the icon appears from `sm:` up.

### C-19: One finishing command, `npm run finish -- <slug>`
- **Who:** Claude, 2026-12-23, at the owner's request (ROADMAP M4.4).
- **Context:** Finishing a prototype took five commands in the right order (`number`, `touch`, `thumbnails`, `verify`, `check:ui`), and nothing checked that `HOW_IT_WORKS.md` had its sections.
- **Decision:** One command that runs them in order and stops at the first failure. It changes only what is safe to decide: a new prototype's entry number and a changed prototype's `updatedAt`. If files or documentation sections are missing it writes nothing. The existing commands stay and are what it calls. `--check` is a dry run.
- **Alternatives:** A scaffolding command that creates the folder: the brief has agents write prototypes, and a template would go stale. Having it commit or open the pull request: git stays with the owner and Claude (D-04).
- **Trade-offs:** A full run takes a few minutes (one production build, thumbnails, browser checks). It builds once, where running `thumbnails` and `verify` separately builds twice. It cannot judge how a prototype looks; CLAUDE.md still asks for that by eye.

### C-20: Nightwire and its tuner share a kit and one saved look
- **Who:** Claude, 2026-12-24, for Nightwire Tuner (PR #26).
- **Context:** The owner asked for a prototype that changes Nightwire's design system. Prototypes can't import from each other, and a copy of Nightwire's components would drift from the real ones.
- **Decision:** Nightwire's theme and display components live in `components/nightwire/`, used by both. The adjustable values are one `Look` object in `look.mjs`, saved in the browser under `trail:nightwire:look`: the tuner writes it, Nightwire only reads it. Without a saved look, Nightwire uses `DEFAULT_LOOK` and doesn't need the tuner. Component shapes are drawn by two clipped layers behind the content, never by clipping the component.
- **Alternatives:** Showing Nightwire in an iframe: always exact, but presses in the preview would change real tasks. Copying the components into the tuner: independent, but the preview would stop being Nightwire.
- **Trade-offs:** A change in `components/nightwire/` affects both prototypes, so check both. A look applies to one browser; making it the default is a code change. A saved look replaces the default just after the page appears.

### C-21: Nightwire saves changed fields, and shared storage reports refused writes
- **Who:** Claude, 2026-12-24, after a review of Nightwire the owner asked for.
- **Context:** Edits could be lost in several ways: closing the edit panel, adding a task after completing one (it ended Undo), saving an older copy from a second tab, and a full browser storage, where the older stored list silently replaced the change.
- **Decision:** An edit, and its undo, is a set of changed fields applied to the task as it is now (`changes.mjs`). Closing with unsaved edits asks. In the shared `usePersistentState`, a key whose last write was refused reads from memory until a write succeeds, and `useIsSaved(key)` lets a prototype say so.
- **Alternatives:** Saving while typing: nothing to ask, but no way to back out of an edit without a full history. Locking a task open in another tab: more machinery than one browser's list needs.
- **Trade-offs:** If two tabs change the same field, the last save wins. The hook change also applies to Motion Tuner and Nightwire Tuner, which now keep a refused change for the session, as the hook always claimed; they don't show a message.

### C-22: Nightwire applies clear dates and only offers doubtful ones
- **Who:** Claude, 2026-12-24, for Nightwire's daily flow, which the owner asked for with Todoist and TickTick as references.
- **Context:** Both apps recognise dates while you type and let you cancel one by pressing it or Delete. They apply every guess. The owner's rule is stricter: an ordinary title must never become a date.
- **Decision:** A day phrase at the end of the line is applied when it is clear, offered when it could be the title's own words, and ignored when the words before it change its meaning (`day-phrase.mjs`). What was understood shows as buttons that switch each part on or off; the typed line never changes. Late tasks have their own first section with a reschedule menu, for one or all, as in Todoist.
- **Alternatives:** Highlighting inside the field: closer to the references, but a text field can't hold pressable parts, and a drawn copy behind it drifts when long text scrolls. Delete to cancel: without a highlight, a first press that removes nothing looks broken. A date library: more phrases, but built to find dates, not to doubt them.
- **Trade-offs:** Some real dates need one more press ("Call Sam Friday", "in 3 days"). The word lists are English and can't cover every title, so what was applied is always visible and reversible. Times and repeats aren't read: tasks have no fields for them.

### C-23: Stockroom's writes name their data set and their intended operation
- **Who:** Claude, 2026-12-24, for the reliability stage the owner asked for.
- **Context:** A retry after a lost answer could record a delivery twice, because the request id changed whenever the entry was edited or the sheet closed. Keeping one id for whatever the form held next was wrong too: a genuine second delivery was then dropped as a repeat. After a demo reset, product ids and versions are reused, so a change typed for one product could land on another.
- **Decision:** The request id belongs to the intended operation, which is kept apart from the form until an answer settles it. The same entry again is a retry under the same id; if it was recorded, the page says "Already recorded" and only "Record another" records more. A different entry has its own id and names the unanswered ones it `replaces`: the server refuses it if one was recorded (409 `already_recorded`, and the user decides), and otherwise refuses those from then on. The server remembers every id and its content until a reset, refused ones too: a request the user was told was refused can't be saved by a copy that arrives later, and trying again is a new operation. Creating products and categories is covered too. Each seeding gets a random `dataSetId`, which every write, a reset included, must carry; a stale one is refused (409 `data_reset`). Unsaved input lives outside the forms, in `sessionStorage`; each attempt marks its draft, and an answer changes only a draft still carrying its mark. Signing out clears unsaved input in every tab of the browser; an expired session keeps it, for signed-in pages only (owner, 2026-12-24). The sign-out answer sets `trail_signed_out`, a cookie with a new random id that scripts can read; it grants nothing and the gate never reads it. A tab that hasn't seen the id forgets its input, both from a watcher in the root layout and before any draft is read (`lib/unsaved.ts`).
- **Alternatives:** Replaying the first result even when the content differs, as before: the edit would vanish without a word. Never reusing product ids after a reset: protects products, but not counts, categories or new products, and `p_001` links would stop working. A "discard changes?" prompt on Escape: Back can't be stopped reliably, and a reload not at all. Clearing from the Sign out button's own script: missed tabs on other pages, and every sign-out before scripts had loaded. The `Clear-Site-Data` header: also wipes saved settings and Nightwire's tasks, and doesn't reach what a page holds in memory. Leaving edits and renames without request ids, as first shipped here: a late copy of an edit the user was told was refused could still set a SKU or a name once it was free.
- **Trade-offs:** API clients must send `dataSetId` and, when creating, `requestId`. After an expired session, unsaved input stays in the tab's storage until someone signs in there; with one shared password, that may be someone else. The ids remembered are capped at 100,000; past that nothing new is taken, edits included, until a reset. A count has to be confirmed after any change to its product, a new name included, as the version covers both. This is still an in-memory demo: a restart loses everything, remembered ids included.

- **Extended after review (2026-12-27):** Edits and renames carry request ids too; any decision about one also ends the unanswered ones it replaces, since only the latest edit is wanted. A count is stored with the version and level it was entered against, and only the user can move it to a newer one ("Keep my count" or "Count again"). An answer settles a request only if it is the server's own: complete, in the expected shape, or a known error code with its own status. Pressing Sign out forgets nothing until the cookie shows that it worked.
- **Extended after the second review (2026-12-27):** One press does one thing. A form that asks something goes on only by the question's own buttons, and a button that only reviews or confirms leaves focus where Enter does nothing, so replacing a colleague's change is always a press of a button that says so. "Not recorded" is kept until the user puts the entry back or dismisses it. The page and the server tidy names, notes and SKUs with the same functions, and the page compares values as saved. The cost: one more press after Review when both changed the same field, or after a category was renamed meanwhile.
- **Extended after the third review (2026-12-27):** An answer that an earlier entry was recorded names every id in the request that was (`recorded`), and the server refuses the others from then on. So the page can say which entries were never saved, products and categories included, and keeps saying it, on the page too while the sheet is closed. An edit without an answer is forgotten only once the product is newer than the version it was sent for. A click repeated at one spot doesn't press a button that has just appeared or moved there; asking for a delay on every button was rejected, as it slows every deliberate press. The cost: someone who really means to press a button that has just come under a resting pointer has to wait 0.7 seconds, and nothing tells them so.
- **Extended after the fourth review (2026-12-27):** The guard against repeated clicks covers the whole page, not each sheet: a sheet that opens or closes puts other buttons under a pointer that hasn't moved, Sign out among them. It goes by what can be reached at that spot, so an uncovered button counts as new. An answer to one copy of a request says nothing about a later copy, an edit is remembered for the latest version it was sent for, and an answer reports only what no other answer has settled.
- **Extended after the fifth review (2026-12-28):** While the list slides only its rows are captured, so the rest of the page takes clicks; those that come while the browser takes its pictures are handed on in order; and the guard doesn't mistake a page it can't see for one whose buttons have gone. What an answer says about a change goes by what is known when it comes, not when the request was sent. Close goes back in the browser's history once.

### C-24: The gallery introduces Trail, and thumbnails show what a prototype does
- **Who:** Claude, 2026-12-28, for the gallery phase the owner asked for. (C-23 is taken by PR #30.)
- **Context:** The gallery opened with no word on what Trail is, cut descriptions off, left one card alone on a row, and showed Nightwire and Nightwire Tuner with the same picture.
- **Decision:** An introduction holds the page's `h1`; "Experiments" is the section below it. Cards are framed, two to a row, with full descriptions, and the first one takes a whole row when the number of cards is odd. The filters are mirrored in the address, so Back and reload keep them. Thumbnails are 1280 × 800. A prototype whose first screen doesn't explain it has its own width and preparation in `scripts/lib/thumbnail-shots.mjs`: always the real page, in a state a visitor can reach. Both themes' images are in the page and CSS shows one, so changing theme doesn't flash. The image address carries the file's own date, not `updatedAt`.
- **Alternatives:** Drawn covers: more striking, but they promise something the prototype isn't. Preparation inside each prototype's folder: self-contained, but it would bump `updatedAt` and reorder the gallery for a change of picture.
- **Trade-offs:** Each card near the screen loads two images (15 to 45 KB each). Control panel text in the two tuners' thumbnails is too small to read on a phone; it shows that there are controls, not which.

### C-25: Nightwire's week stays beside the list, and takes dropped tasks
- **Who:** Claude, 2026-12-28, for the Nightwire phase the owner asked for.
- **Context:** On a desktop Nightwire was a phone column in the middle of the screen, the week only filtered, icon buttons had no visible names, and a first visit explained nothing.
- **Decision:** From `lg:` up the week and projects sit in a column that stays in view, so a task can be dropped on a day from anywhere in the list. Dragging uses pointer events and is for a mouse only; every open task also has the calendar button, for touch and keyboard. A first visit gets three things to try, ticked off by doing them.
- **Alternatives:** A column per day: a different app, and unusable on a phone. The browser's drag and drop: Firefox can't start it on a button, and the row is mostly one. A tour of pop-ups: it covers what it explains. Single-letter shortcuts: they clash with speech input unless they can be turned off.
- **Trade-offs:** Project filters now come before quick add on a phone, so reading and Tab order match at every width. Nightwire Tuner's preview keeps the old order.

### C-26: Nightwire Tuner layers its component styles over the kit
- **Who:** Claude, 2026-12-29, for the workbench phase the owner asked for.
- **Context:** The owner wants to select an element and edit its text, colours, spacing, border and effects, shared or for one element. Nightwire's kit has adjustable tokens and one shape, corner and height per component, and Nightwire was to stay as it is.
- **Decision:** The kit is unchanged. Everything else is a separate saved document in the tuner, by component, variant and element, turned into a style sheet over the kit's real components. Shared shapes still go to the look, so Nightwire follows those; the panel says that the rest stays in the workbench, and exports it as CSS. Colours and border width set for "all" go to the element's variant only. Selecting and using the preview are separate modes.
- **Alternatives:** Adding the properties to the shared `Look`: Nightwire would follow everything, but it changes a finished prototype's kit, so it is the owner's call. One press that both selects and activates, as before: choosing a checkbox also ticked it.
- **Trade-offs:** The selectors depend on the kit's markup and the preview's order. A browser check fails if one stops matching or if a shipped value differs from the kit's.

### C-27: The way back to the gallery stays in view
- **Who:** Claude, 2026-12-29, for the navigation change the owner asked for.
- **Context:** Every prototype page had a link to the gallery, but it said "Experiments", was only an arrow on a phone, and scrolled away with the header in Nightwire and Stockroom. The documentation pages had no link to the gallery at all.
- **Decision:** The shared header stays at the top of prototype and documentation pages, and begins with "← Gallery", its word included on a phone, as an exception to icon-only buttons: an arrow alone doesn't say where it goes. The header's height is `--trail-header`, 0 where there is no header, so other sticky parts start below it and focus scrolls clear of it.
- **Alternatives:** A layout file for all prototypes: each prototype already places the header itself, so its height is counted, and the public page leaves it out. A floating button: it covers controls. A menu of all prototypes: the gallery already is one.
- **Trade-offs:** 64px of a phone's screen stays taken while Nightwire, Stockroom or a document scrolls. An open sheet still covers the header, so it has to be closed first; that protects unsaved input.

### C-28: Meeting Room runs Atrium's screens on demo data, without its server
- **Who:** Claude, 2026-12-29, for the integration the owner asked for.
- **Context:** Atrium, the meeting room booking app, is a separate Vite app with a FastAPI and PostgreSQL backend in production. It had to be usable from inside Trail, without launching or linking to it, and without touching it.
- **Decision:** Its schedule, booking form, dialogs, phone layout and My Bookings are ported into the prototype's folder, with its colours as scoped tokens. Its server's availability and booking rules are written again as pure functions over an invented week, and changes are kept in the browser. React Query, React Router and the API client are left out, so there is no new dependency.
- **Alternatives:** A link or an iframe: a second app to launch and sign in to, and the owner ruled it out. Calling Atrium's API: demo bookings would reach real calendars and inboxes, and Trail would need its credentials. An API in Trail, as Stockroom has: nothing here needs a server.
- **Trade-offs:** It is a copy: later changes to Atrium don't arrive by themselves. Rows are 46px instead of 32px, so a half hour is a 44px target. Atrium's sign-in, Admin area, Google Calendar and email are not shown.

### C-29: Nightwire's list says what is for today
- **Who:** Claude, 2026-12-29, for the Nightwire improvement the owner asked for.
- **Context:** Everything not started sat in one To do section, so a first visit showed ten tasks, from today to next week and one without a date, in one run. What to do today had to be read out of small dates.
- **Decision:** Open tasks are shown as Today, Coming up and No date. Only the view changes: the statuses and saved tasks are the same, and a chosen later day still has one To do section. Today stays when nothing is due, and says how to bring a task forward.
- **Alternatives:** A section per day: up to seven more headings, which the week already gives. An In progress section above Today: tried first, see below.
- **Changed (2026-12-30):** The In progress section is gone. A started task due today sat outside Today, so the week said 4 tasks and Today said 2, and Today began 1,045px down on a phone. Every open task is now filed by when it is due; a started one says In progress and leads its section.
- **Trade-offs:** Started tasks are no longer gathered in one place when they are due on different days.

### C-30: Stockroom leads with what needs attention
- **Who:** Claude, 2026-12-29, for the interface improvement the owner asked for.
- **Context:** Three equal boxes gave the one urgent figure no more weight than the others, and nothing showed that they could be pressed.
- **Decision:** One wide card says how many products need attention, splits them into out and low, and has a visible Review. It clears any search and category and sorts by days left, so the list matches the figure. Stock value and movements are two smaller figures that sort the list. In the table, Low and Out are pills, units have their own column and every sortable heading shows it.
- **Time zone (2026-12-30):** Stockroom keeps `Asia/Kuwait` time for what it shows and for where a day starts, instead of UTC. The demo data is dated from midnight in Kuwait, so its working hours still read as before.
- **Width (2026-12-30):** The page is up to 1280px wide (`max-w-7xl`) instead of the 1024px approved in D-20.3, for the wide-screen fix the owner asked for. Each column has a share of the table, because extra width alone went to the name. The headings stay in view, because "6" far down the list didn't say whether it was the level or the reorder.
- **Alternatives:** Keeping an earlier search when Review is pressed, as before: the list would show fewer products than the card promised. A list of urgent products on the dashboard: it would repeat the table right below it.
- **Trade-offs:** Review replaces the sort and search in use. The API, stock rules and demo quantities are unchanged.

### C-31: Motion Tuner has Undo and saved curves, and words on its phone buttons
- **Who:** Claude, 2026-12-30, for the Motion Tuner improvements the owner asked for.
- **Context:** Reset, Randomize, a preset or Swap replaced a curve made by hand, with no way back. "Keep this one" only filled the comparison, so the next one replaced it. On a phone, most actions were icons without a word.
- **Decision:** One Undo for every change, for this visit; saved curves with their duration in this browser, which Reset leaves alone. `ControlPanelLayout` gets optional `onUndo`, `canUndo` and `barLabels`, so Nightwire Tuner stays as it is. Motion Tuner's phone buttons show their word under the icon, as the way back to the gallery does (C-27): another exception to icon-only buttons.
- **Alternatives:** Asking before Reset and Randomize: it interrupts the many presses that lose nothing. An Undo that disappears after a few seconds: it is gone when the loss is noticed.
- **Trade-offs:** No redo, and the steps end with the page. Saved curves are numbered, not named, and don't follow you to another browser.

### C-32: Trail's frame around a prototype is 52px of header
- **Who:** Claude, 2026-12-30, for the frame review the owner asked for.
- **Context:** The prototypes felt cramped. Measured from 320 to 1920px, the frame takes no width: `main` is always as wide as the window, with nothing scaled. It took 64px of height, set by a bordered theme control. The monitor icon was read as a desktop view, and touch has no tooltip to say otherwise. The browser's own bar followed the device, not the chosen theme.
- **Decision:** The header is 52px on prototype and documentation pages: 44px controls and their focus outlines. The theme control is the menu in D-13, as amended: it names its choices, and its button is 44px. The browser's bar takes the theme chosen in Trail. Each prototype keeps its own width.
- **Alternatives:** One width for all: a calendar, a table and a reading list need different ones. A header that hides while scrolling, or a full-screen button: the way back must stay in view (C-27). A device preview: nobody asked for one, and the browser window already is one.
- **Trade-offs:** Only 12px more height. The empty sides on wide screens came from Stockroom's and Nightwire's own limits, and were theirs to change (C-30, C-29).

### C-33: The gallery says what Trail is for, and sorts prototypes into apps and design tools
- **Who:** Claude, 2026-12-30, for the first-impression pass the owner asked for.
- **Context:** The introduction said what the entries were, not why they exist. The same thing was called a prototype, an experiment and an entry. Five unrelated cards sat in one list, whichever was edited last on top, and the first one started 550px down. The sign-in page explained nothing, and a crash showed the framework's own message.
- **Decision:** The introduction leads with the purpose. Two sections, worked out from the tags, each newest first (R09). "Prototype" is the only word for a prototype. The sign-in page says that the gallery is private and how to get access. `app/error.tsx` offers a reload and a way back, and like the 404 names nothing, as signed-out visitors can see it.
- **Atrium's name (Owner, 2026-12-30):** The Meeting Room prototype is shown as "Atrium", the name of the real product it copies. Its description says it isn't connected to that product. The slug, route, storage key and entry number stay `meeting-room`'s.
- **More projects (2026-12-30):** Below the two sections, a hand-written list shows work outside Trail at its real stage (`components/gallery/more-projects/projects.ts`). It isn't counted, searched or given entry numbers, because nothing in it runs here. A picture says whether it is a screenshot or a mock-up, and is imported, so the gate covers it. The cards had no page of their own; C-36 gives each one.
- **Searching for one (2026-12-30):** "No prototypes match" beside a visible Pebble card read as a mistake. When a search finds no prototype but does find one of these, the message adds that it is a separate project, listed under More projects. The count and the results stay about prototypes.
- **Alternatives:** A `group` key in `metadata.json`: its keys are fixed by the brief (D-08). A list of slugs per section: a registry to forget (D-09). A "Start here" button: it would pick one prototype for everyone, and the first card already says Open.
- **Trade-offs:** The newest prototype overall is no longer always the first card. A design tool without one of the four tags lands under Apps.

### C-34: Trail's region is Kuwait, set in one place
- **Who:** the owner set the standard on 2026-12-30; Claude implemented it.
- **Context:** The gallery counted days in UTC and Nightwire in the device's time zone, so a late evening in one place could be another day in the other. Stockroom and Atrium each had their own copy of Kuwait's time. Stockroom's prices were in pounds.
- **Decision:** `lib/region.mjs` holds the region: English (`en-KW`), `Asia/Kuwait`, dinars with three decimals, a 24-hour clock, and dates with the day first ("31 Dec 2026"). Every prototype takes its days, times, money and typed amounts from it. Never use the browser's time zone, a fixed UTC offset or a formatter of your own.
  - **Three kinds of value stay apart:** an instant (stored in UTC), a calendar day ("2026-12-31", with no time zone), and a length of time.
  - **Dates are formatted as `en-GB`:** browsers and Node have no `en-KW` data and fall back to American English, with the month first and a 12-hour clock.
  - **Money is whole fils,** shown and typed as "KWD 1.250". A comma only separates thousands, so "0,500" is refused, not read as 500.
  - **Nightwire's today** is Kuwait's day, and an open page moves on at midnight there. Saved due dates are plain days and weren't changed: one saved from a word like "tomorrow" on a device in another time zone may be a day off, and can't be told apart.
  - **Motion Tuner's duration** reads commas the same way. Its curve values keep the comma as a decimal, and the code it copies is never localised.
- **Prices:** This replaces "GBP only" in D-20. Stockroom's 60 costs are illustrative: chosen to be believable in Kuwait, a few with local listings as a guide, and not quotations. As a reference only, a pound was about 0.395 dinars on 30 December 2026; at that rate, 47 of the new costs are below the old ones, one is the same and 12 are above. The most a unit can cost keeps its stored number (10,000,000), which now means KWD 10,000 instead of £100,000.
- **Nightwire's week starts on Sunday** (Owner, 2026-12-30, after the final review), as Atrium's does: "next week" is the coming Sunday, in the reschedule menu and in what is typed, and "next friday" is the Friday of that week. "This sunday" is never one that has passed, and "this weekend" is that week's Saturday, so on a Sunday it is the one ahead. Saved due dates don't change.
- **After the 31 December submission:** Arabic digits in Motion Tuner's fields; Undo with an Arabic keyboard; an Arabic interface.
- **Trade-offs:** Someone travelling sees Kuwait's day, not their own. Another region means another configuration in that file, and costs written for it.

### C-35: Nightwire Tuner remembers the look a design started from
- **Who:** the owner asked for the fix on 2026-12-30; Claude chose how.
- **Context:** A component's changes were counted against Nightwire's own look, whatever look was in use. With the Ice preset chosen, its round buttons already read as "1 change", and resetting it made them square.
- **Decision:** The design keeps the look last chosen whole (a preset, a saved look or a random one), under `trail:nightwire-tuner:start`. Changes are counted from it and reset to it. The Reset in the bar still goes back to Nightwire as shipped. Undo restores it with the rest.
- **Alternatives:** Storing only which preset it was: a saved or random look has none. Always guessing the preset from the current values: any change to a token would lose it.
- **Trade-offs:** A design saved before this release has no start stored. Its preset is recognised by its colours, effects and font. If one of those had been changed, its components still reset to Nightwire's own shapes until a look is chosen again.

### C-36: Each project under More projects has a page that describes it
- **Who:** the owner asked for the screen on 2026-12-31; Claude chose how. It deliberately replaces part of C-33, where a project's card opened nothing inside Trail.
- **Context:** A card had room for one sentence and a small picture. It could not say what a status means, what exists and what does not, or that LaunchPad's picture is a design while Loop's is a screenshot.
- **Decision:** Each card has a "View project details" link to `/projects/<slug>`, one template for all five (`components/gallery/more-projects/project-details.tsx`). It shows, in the same order on every page: the category, name and description; the stage, marked on a strip of five (Research, Concept, In development, Working prototype, Deployed; none is deployed) with what that status means; the picture if one already existed, with what kind of picture it is; what exists today and what is not built yet, drawn alike; more from the project's own documents where there is any; the public link if there is one; and the line that says where the facts come from. Without a picture it says in a sentence that no interface preview is available; there is no empty frame, and nothing is drawn to stand in for one. "More projects" in the header leads back to the list.
- **Still true from C-33:** these are not prototypes. They have no folder under `app/prototypes`, no entry number, no thumbnail and no public route, the count and the search leave them out, and every page says the project does not run here. The page is signed-in only (`requireAccess()` first, in the page and its metadata), and a slug is only ever looked up in the hand-written list, so an unknown one is a 404.
- **What a page may say (2026-12-31, after the independent inventory of the five projects):** only what the project's own documents say, as reviewed on 31 December 2026. Where a document gives the words, they are copied: EcoDrop's four-step journey, its five routes and its status table are its README's. LaunchPad's page says its score is a keyword heuristic and not a validated ATS score, and that the 28% in its mock-up is not a real result. Veridian's gives its safety principles and what it is not. No Figma link or frame is shown. One figure from the inventory was left out because the project's own folder did not bear it out: the number of files in Veridian's repository. A page is a snapshot: it goes out of date when its project moves, and has to be revised by hand.
- **Alternatives:** Expanding the card in place: five cards of different heights in a grid, and no address to share. A dialog: the same content with no address, and more to get wrong on a phone. A prototype folder for each: they would be counted, numbered and searched as things that run here, which they do not.
- **Trade-offs:** The route is dynamic and shared, which D-17 forbids for prototypes; it is safe here because it imports no prototype, only the list and its two pictures, and nothing public loads it. The gallery check that no project link stayed inside Trail is replaced by one that each card has exactly one, to its own page.

### C-37: Covers, not screenshots, and a gallery that says what runs here
- **Who:** the owner set the direction on 2026-12-31 (a portfolio discovered through ten recognisable covers, never ten screenshots); Claude chose the art direction and the implementation.
- **Context:** Every gallery card showed a thumbnail of the prototype's own screen, and two projects under More projects showed a screenshot or a mock-up. Ten pictures of interfaces read as ten dashboards, and a mock-up on a card could pass for something that works.
- **Decision — covers:** Each of the ten (Atrium, Stockroom, Nightwire, Nightwire Tuner, Motion Tuner; Loop, LaunchPad, EcoDrop, Pebble, Veridian) has a cover: original artwork about its idea, drawn as inline SVG in `components/covers/`. One system: a 640 × 400 plate, flat shapes with ink outlines, shared corner marks, and six tokens per cover derived in oklch from one hue and one accent hue, with a paper ground in the light theme and an ink ground in the dark. Each has its own composition: a floor plan, a rack of boxes, a night wire carrying tasks, one component in six shapes, an easing curve, a ring around kitchen goods, steps under a rising line, a phone with five paths, two groups of pebbles, source sheets traced into one record. A cover holds no text and no interface, so it cannot be read as evidence. It is cropped from the centre, never stretched, and hidden from screen readers: the card beside it names the project.
- **Decision — the gallery:** The hero states what Trail is and counts the two kinds of thing in it, "Runs here" and "Described here", each a link to its part of the page. Every section heading carries the same mark (filled for what runs, hollow for what is described). Prototype cards and project cards share one structure and one set of hover, press and focus states; a project card shows its stage as five small steps beside the status, and says "View project details", never "Open". The count, the search, the tag filter, the routes and the access checks are unchanged, and the five prototypes and five projects stay separate.
- **Decision — project details:** The pages of C-36 keep their content and order and are laid out as case studies: the cover beside the name, the five-stage strip, "What exists today" and "Not built yet" side by side at the same size and weight, then the real screenshot or mock-up where one exists, labelled, with a sentence saying the cover is artwork. Each page ends with the way back to the gallery and the next project.
- **Where the real pictures went:** Loop's screenshot and LaunchPad's mock-up are no longer on the cards; they are on the details pages only, labelled "Screenshot" and "Mock-up".
- **Thumbnails:** still captured and served by the gated route, for public link previews and the README. The gallery no longer shows them. The private CSS for covers is a CSS module, so their class names stay behind the gate.
- **Alternatives:** Raster illustrations: heavier, one file per theme, and an external source. Generated images: not original, and not consistent. One template with a different icon per project: ten copies of one picture. Keeping thumbnails on prototypes and covers only on projects: two visual languages in one gallery.
- **Trade-offs:** A card no longer previews the real screen; the prototype is one press away. Each new prototype needs a cover drawn; `check:ui` fails on the generic plate so it can't be forgotten.

### C-38: Review Mode: a guided review of each prototype, kept in the browser
- **Who:** the owner asked for it on 2026-12-31 as the next capability; Claude chose the design and the implementation.
- **Context:** A prototype could be opened and explored, but nothing helped someone evaluate it in order, or kept what they saw.
- **Decision:** Each prototype that runs in Trail has a review page at `/review/<slug>`, opened from its header. A reviewer names a review and starts it, follows the prototype's test plan (three scenarios, six or seven tasks), marks each task Not started, Completed, Blocked or Not applicable, writes findings on a task or on the prototype as a whole, and finishes. A finding is an observation, or an issue with a severity (Critical, High, Medium, Low). The summary counts tasks by status, names the blocked ones and lists findings by severity; it can be copied as text, reopened, or deleted.
- **The plans** are written by hand in `components/review/plans.ts`, from each prototype's own HOW_IT_WORKS.md: every task is something the prototype does, with what it should do. They are fixed in code and not editable in the app: an editor would need its own storage, validation and a way to reconcile saved reviews with changed tasks. A plan changes in the same commit as its prototype. The five projects under More projects have no plan and no review: they don't run here, and their addresses under `/review/` are 404s.
- **Storage:** the browser's `localStorage`, under `trail:review:<slug>`, through `usePersistentState`, with a sanitizer that turns anything stale or damaged into valid reviews. No API, no database, nothing sent anywhere, no screenshots, nothing recorded while the prototype is used. Up to 20 reviews a prototype and 200 findings a review; one review open at a time. The page says so, and says that anyone who signs in on that browser can read them. Unlike drafts, reviews stay after signing out: they are the work's result, and the page warns against writing passwords or personal details.
- **Kept apart from the prototypes:** the review page imports no prototype and never reads or writes a prototype's keys; the prototype opens in another tab. Using a prototype during a review still changes that prototype's own data as it always does (Stockroom's is shared), and each plan says so first.
- **What it never claims:** findings are labelled as a person's observations, not verified defects. There is no score, rating, percentage or pass mark: only counts of what the reviewer recorded. The summary says that a finished review does not approve the prototype for production. "No findings" says that nothing was written down, not that nothing is wrong.
- **Build identification:** the page shows the id of the build being served (`.next/BUILD_ID`, "development" under `npm run dev`) and the prototype's last update, and each review keeps the build it began on.
- **Access:** signed in only: `requireAccess()` first in the page and its metadata; the slug is looked up among discovered prototypes, then among the plans. The route is dynamic and shared, like `/how-it-works/[slug]`, and is safe for the same reason: it imports no prototype (D-17).
- **Borrowed, not copied:** the order of a moderated usability test (scenario, task, outcome), a status as a word with a shape, and notes written where the thing was seen.
- **Alternatives:** A server store: shared reviews, but a backend, a write path and private text to protect, for a first version. An overlay inside the prototype: it would cover the thing under review and tie the review to each prototype's code. A panel beside an iframe: prototypes are built for the whole width, and an iframe changes how they behave. Editable plans: see above.
- **Refined (Owner, 2026-12-31), after review:**
  - **Focus and scroll** move only when a press asks for a new screen. Stored reviews appearing after the page loads, or a change from another tab, move nothing: the page holds its height until storage is read, scroll anchoring is off inside Review Mode, and a focus request is spent once.
  - **After a finding is saved, cancelled or deleted,** focus returns to the control it came from: Add a finding, the finding's Edit, or its Delete when it was kept. A deleted finding's place is taken by Add a finding. None of these saves or deletes on a second Enter.
  - **Discard this review** deletes the review in progress, after a confirmation that says what would be lost. Leaving the page never discards.
  - **Export** is Markdown: the title, the dates and the build, the results as a list, every task's result under its scenario with the findings noted on it, findings by severity, and what the record is not. Typed text is escaped, and a note of several lines stays one list item.
  - **Kept after sign-out, on purpose.** Everyone who can sign in already sees every prototype, and clearing on sign-out would destroy the work a review is; unlike unsaved input (`lib/unsaved.ts`), a review is the product, not a draft. The page now says reviews stay. Revisit this if sign-in ever becomes per person.
  - **Deferred, by the owner:** deleting every review in the browser at once, and a result for a task completed with difficulty. Until then a hard-won task is recorded as Completed with an issue noted on it.
- **Trade-offs:** A review exists in one browser; moving it means copying the summary as Markdown. The reviewer switches between two tabs. Plans can go stale if a prototype changes without its plan; the rule is in CLAUDE.md, and nothing enforces it.

### C-39: Two levels of checking, and a browser suite that says what it ran
- **Who:** the owner asked for it on 2026-12-31, for the January sprint (phase 0.5), after an independent read-only audit of the test tooling; Claude implemented it.
- **Context:** One level existed: everything, about 23 minutes on this computer, of which Stockroom's reliability groups were about 14 in the last recorded run. The runner could already run chosen reliability groups, but nothing on the command line reached that. It printed one total and no times. An error thrown in one group ended the run with a stack trace and no summary.
- **Decision — observability:** `check:ui` times every group and ends with a table: each group, passed, failed, stopped or not run, its checks and its time, then the failed checks by name, what was skipped and why, and what isn't in the build. `finish`, `check:fast` and `check:full` time every step and end with a table of steps. The reliability group is listed part by part.
- **Decision — selection:** `--only <groups>` (comma-separated or repeated; `reliability:<name>` for one part) and `--skip-reliability`. An unknown name is refused with the list of names, before any build. With no selection the run is exactly the suite as before: the same groups, checks and waits, in the same order, and the last line still starts `check:ui passed:` or `check:ui FAILED:`. Any other run starts `check:ui PARTIAL`, counts "n of m groups", and says it is not release evidence.
- **Decision — failure isolation:** groups still run one after another on one server and one browser. A group that throws is recorded as "stopped", Stockroom's shared data is reset, and the next group runs, but only if the server still answers and the browser is still connected. If not, or if the reset fails, the run stops: the remaining groups are "not run", never counted as failures. Any stopped or unrun group fails the run.
- **Decision — commands:** `npm run check:fast` picks browser groups from the changed files and always keeps the platform, sign-in and Stockroom's basic checks; a file it doesn't know means `check:full`. `npm run check:full` is CI's commands in CI's order (`fullSteps` in `scripts/lib/steps.mjs`; a tool test compares the list with the workflow file), with metadata compared with the base branch, which is what CI's `--base HEAD^1` means in its merge checkout. It reproduces CI's commands, not CI's machine: CI runs on `ubuntu-24.04` with Node 22 and repeats the unit tests on Node 20.11.0; `check:full` runs once on this system's Node and says so, and is never a CI result. `check:fast` compares with the commit where the branch left its base (`origin/main` unless named), prints it, and counts every commit since with everything staged, unstaged and untracked; it runs `check:full` with the same base when the base can't be resolved or no file differs. Comparing a clean, pushed branch with its last commit alone was tried and dropped: it checked too little without saying so. CI's workflow is unchanged and runs the whole suite; the partial paths are refused when `CI` is set.
- **Also:** the Stockroom checks that found the Category menu by its label now find it by role (`combobox` named "Category"), as one already did: a label also matches the hidden copy Next streams on a cold server. Twelve selectors; no assertion changed.
- **Not done, on purpose:** running groups in parallel, or more than one server or browser at a time. Stockroom's data is shared, and the memory headroom on this computer is small.
- **Alternatives:** A separate fast suite: two sets of checks to keep true. Tags on individual checks: thousands of lines to annotate, and easy to get wrong. Trusting file paths more widely: a wrong guess is a missed regression, so unknown means full.
- **Trade-offs:** `check:fast` can miss a regression that crosses the boundaries it assumes; that is why it is labelled partial and why `check:full` is still required for evidence. The mapping from files to groups is one more list to keep current.

### C-40: Each prototype has a record, and Trail has one lifecycle
- **Who:** the owner asked for both on 2027-01-01, for the January sprint, with the constraints below; Claude chose the implementation.
- **Context:** Each prototype explained how it works, but nothing said what question it answers, who asked, what was decided or what comes next (the gap named in the post-demo roadmap, section 2). Stages existed only for the five projects under More projects, with their own wording.
- **Decision, records:** every prototype has a `RECORD.md` in its own folder, beside `HOW_IT_WORKS.md`, with ten sections in one order: Purpose, Problem or question, Requested by, Success test, Stage, What exists, Decisions, Guided review, Iterations, Next action. It is read in the app at `/record/<slug>`, signed in only, through the same page and the same Markdown reader as the documentation; the two pages link to each other. A record says "Not asked yet" where nobody asked, and "none was set" where no success test was: the five written on 2027-01-01 record no request from a colleague and no observed use, because there has been none.
- **Decision, lifecycle:** one list, `lib/lifecycle.mjs`: Research, Concept, In development, Working prototype, Deployed, each with one meaning. A prototype's stage is the first line under `## Stage` in its record; a project's is its `status` in `projects.ts`. Both cards draw it with one component (five steps and the word), and a record's page and a project's page explain it in the same sentence. The five prototypes are Working prototype: they run on the computer Trail is built on, and "Working prototype" says in its own meaning that it is not deployed. Nothing is Deployed; a unit test fails if a record claims it.
- **Decision, from a review to the record:** by hand. A finished review says so and links to the record: copy the summary as Markdown, read it with the owner, and write what was agreed as a dated entry. Nothing in the app writes to a record, turns a finding into a defect or changes a stage. Promoting and archiving are the owner's decisions and have no control in the app.
- **What it does not add:** no key in `metadata.json` (D-08 holds: seven keys), no database, no editor, no create or edit path in the app (D-18), no second metadata system: the one value code reads out of a record is its stage. `/record/[slug]` is a shared dynamic route like `/how-it-works/[slug]` and is safe for the same reason: it reads Markdown and imports no prototype (D-17). A slug is looked up among discovered prototypes and the file is read by the name discovery returned.
- **Enforced by:** `lib/records.test.mjs` in `test:units` (every prototype has a sound record: the sections, in order, a stage from the list, dated iterations) and the `records` group of `check:ui`. `npm run finish` does not require a record yet: its fixtures and tests would all have to change, and the unit test already fails the same pull request.
- **Alternatives:** a `stage` key in `metadata.json`: breaks D-08, and separates the stage from the reasons for it. A section inside `HOW_IT_WORKS.md` (the post-demo roadmap's item 3.1): mixes how it is built with why it exists, and gives the gallery nothing it can read reliably. A journal screen in the app: a second source of truth, storage and an editor. Records for the five projects under More projects: proposed for February; their facts live in their own repositories.
- **Trade-offs:** a record goes stale unless it is kept; only its shape is checked, never its truth. Editing one bumps the prototype's `updatedAt`, so the gallery's order now also reflects record-keeping. "Paused" stays as a project status outside the five stages; no project uses it.

### C-41: The sign-in page is redesigned; signing in is not
- **Who:** the owner asked for the redesign on 2027-01-01 and ruled out any change to authentication; Claude chose the design.
- **Decision, what it looks like:** two columns from `lg:` up: Trail's own artwork with the wordmark and one sentence about what Trail is on one side, the form on the other. Below that, a short band of the same artwork (112px on a phone) and then the form, which is whole on the first screen at 320 × 568. The artwork is Trail's mark made into a place: a dotted trail over contour lines with three stops and a blaze, drawn as SVG in Trail's tokens. The trail draws once when the page opens, and not at all with reduced motion.
- **Decision, what the form gained:** a show-password button inside the field (a toggle with a pressed state; the field's name, autocomplete and value are untouched), a note when Caps Lock is on, and "Signing in…" while the answer is on its way, during which a second Enter sends nothing. All three need scripts; without them the form still signs in.
- **What did not change:** the form still posts `password` and `next` to `/api/auth/login` as an ordinary form. `lib/access/`, `proxy.ts` and both auth routes are untouched: the origin check, the limits, the session cookie, the redirects, `safeNextPath` and the closed (503) states are as they were, and so are the three error messages and their `role="alert"`.
- **The signal colour in the artwork (clarified 2027-01-02, proposed):** the artwork fills four shapes in signal, the three dots and the blaze, which are Trail's mark at a larger size; `IDENTITY.md` draws the mark in signal. The contours and the dotted path are ink. `CLAUDE.md` now lists the mark among signal's uses. If the owner rejects this, the four shapes become ink and the rule goes back.
- **What a signed-out visitor can now read:** that this is a private prototype lab, and the sentence "Ideas become prototypes. Prototypes are tested. Findings become decisions." No prototype, project, count, number or cover. The artwork is not one of the gallery's covers: importing those would have put their class names in files a signed-out visitor loads. The page's own CSS module holds only the drawing's animation.
- **Checked by:** the `sign-in` group of `check:ui`, which now also signs in for real with the run's throwaway password: a wrong password, the right one, the return to the page first asked for, the cookie's flags, sign-out, four widths in both themes, the keyboard order, and that an address outside Trail is never kept as the way back. Three Stockroom selectors and two older ones that found the field by its label now ask for the exact label, because the new button's name contains the word; no assertion changed.
- **Alternatives:** the gallery's covers as a collage: it would show what is private. A theme menu on the page: one more control between a visitor and the field. Hiding the show-password button until scripts run: a flash for everyone to save a dead button for almost no one.
- **Trade-offs:** with scripts off, the show-password button does nothing. The page loads a little more script than before (one small client component). A wrong address still gets the plain 403 from D-21, not this page.

### C-42: Prism, a sixth prototype and Trail's first game
- **Status:** proposed. Built on the branch on 2027-01-02.
- **Who:** the owner asked for one additional, game-like experiment on 2027-01-02 and set its limits (small, self-contained, no multiplayer, leaderboards, accounts, analytics, engine or timer pressure); the owner's brief says the supervisor had allowed one more experiment, which is not recorded elsewhere. Claude chose the design.
- **Decision:** `app/prototypes/prism`, entry № 006: five handmade puzzles of mirrors and a beam. The rules are pure code with unit tests that try every position of every puzzle, so each is proven to start unsolved and to have exactly one solution. It follows every rule the other prototypes follow: seven metadata keys, its own folder, a record, a review plan, a cover, both themes, a browser group.
- **Decision, the gallery:** a third section, Games, for the tag `game` (`components/gallery/groups.ts`). A game is not an app for doing a task and should not lead the Apps section. The space above the first card is a little tighter (24px above and below the opening text, 20px under the filters) and the tags sit 6px apart, so that one more tag does not push the first card's text off a 1280 × 800 screen.
- **Decision, records:** a record needs one dated iteration, not two; every iteration must be dated. A prototype built today has one.
- **Not decided:** whether Prism stays. Its success test is a proposal.

### C-43: A public page about Trail, made for the owner's portfolio; nothing published
- **Status:** proposed. The page is made and sits in the repository; **it has not been published anywhere.**
- **Who:** the owner, on 2027-01-02: a recruiter cannot see inside a private workspace. Claude found where recruiters are actually sent and made the page.
- **What was found:** the address recruiters get is the owner's portfolio, a static site on GitHub Pages in its own repository, which does not mention Trail. Trail itself is not hosted.
- **Decision:** no public route inside Trail. D-17's gate, the 404 for private names and the rule that public prototypes need an og:image and og:video all stay as they are, and nothing about them is needed for this. Instead, `docs/showcase/`: one static HTML file with no script, made by `docs/showcase/make.mjs` from each prototype's `metadata.json`, the stage in its record, the covers as drawn in the gallery, and the facts about the five other projects already written in `projects.ts`.
- **What it never reads:** a review, a record's text, a decision, the roadmap, an entry number, a session. It links to nothing in the workspace.
- **How it would be published, if the owner approves:** copy `index.html` and `shots/` into the portfolio repository as a folder, link to it from the portfolio's work section, and push that repository. That is a separate approval. Publishing changes nothing in Trail.
- **Who did what:** the page says nothing unless `docs/showcase/owner.json` exists with `confirmedByOwner` true; the script refuses it otherwise. Only the owner writes it. `owner.example.json` holds drafts and is never read.
- **For the owner to decide:** which projects may be shown; how the owner's own contribution is worded.

### C-17: accepted as D-22
The gallery card naming was accepted by the owner; see D-22.

---

## Pending (owner input needed)

### P-01: Visual identity
- **Resolved 2026-12-21 by D-19.** The history below is kept.
- **Context:**
  - A standalone style tile (v1) was prepared outside the repo for review. It compares Instrument Sans + Geist Mono with Inter + JetBrains Mono, three accents (Ink 262, Moss 152, Clay 42) on a neutral OKLCH ramp, and thumbnails at 4:3 and 16:10.
  - The app currently uses **Geist and shadcn's default neutral tokens as placeholders**. That is not an approved direction.
- **Claude's recommendation:** type pair A, the Moss accent, 16:10 thumbnails.
- **Needed:** the owner's choice, or changes to the tile. The tokens then go into `app/globals.css` and the decision is recorded here as accepted.
- **Note:** the tile file sits in a temporary folder and may be cleared. Copy it somewhere durable if it should be kept.

### P-02: Hosting provider and account
- **Options:**
  - Vercel through git integration, with previews per PR. Hobby is for non-commercial use only; company use needs a Pro team.
  - Vercel CLI deploys run by the owner.
  - Another host with preview deploys.
- **Depends on:** whether the project moves to company ownership. Nothing will be connected or deployed without the owner's approval (D-04, D-05).

### P-03: Access model and gate mechanism
- **Options for the model:** a shared password (as in the brief), SSO, or per-person accounts.
- **Proposed mechanism** (from planning, not yet accepted):
  - Three separate layers: request routing in `proxy.ts`, session checks in one `getSession()` (the only part that changes for SSO later), and resource checks in pages and API routes.
  - `/p/<slug>` rewrites to the internal route with a signed, slug-specific "public surface" header. Without it, a request is treated as internal and needs a session.
  - Thumbnails are served through an authorised route rather than from `public/`.
  - Public OG assets come from a public-only route.
- **Constraints already accepted:** D-06 and D-16.
- **Experiments (2026-12-20):** done; see [ACCESS_ARCHITECTURE.md](ACCESS_ARCHITECTURE.md). They support a deny-by-default gate that also covers static files, and one route file per public prototype in place of the signed header proposed above.
- **Decided (Owner, 2026-12-20):** the overall architecture (D-17).
- **Still needed:** a shared rate-limit store or host firewall rule, which depends on the host (P-02); the owner's review of the gate (C-15); repeating the leak tests on the host.

### P-04: How og:video is produced and stored
- **Options:**
  - Record with Playwright, then convert webm to mp4 (adds ffmpeg).
  - Generate a clip some other way.
  - Storage: in the repo, or with the host.

### P-05: Second prototype
- **Resolved 2026-12-21 by D-20 (Stockroom).** The history below is kept.
- **Context:** Milestone 2 needs a second prototype to show that prototypes really are independent.
- **Options:**
  - Motion Tuner springs. Listed as a candidate, but they extend the existing prototype rather than testing independence.
  - A structurally different prototype, such as product UI with a protected API route and mock data. Claude recommends this, because it also exercises D-06.
- **Direction (Owner, 2026-12-20):** a structurally different prototype, built after the access work. Which one is still open.
