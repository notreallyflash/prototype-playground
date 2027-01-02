# Trail roadmap

The central tracker for Trail: milestones, requirements, priorities, dependencies, acceptance criteria, completed work and deferred items. **Changes need the owner's approval.**

- **Sources:** the original brief ("Designers, you need a prototype playground"), especially its section 5 (Definition of Done), and the decisions in [docs/DECISIONS.md](docs/DECISIONS.md) (`D-` accepted, `C-` proposed, `P-` pending).
- **Last updated:** 2027-01-01 (the January 2027 section added, under [January 2027](#january-2027): the sprint of 1–3 January and what is proposed after it; nothing in the milestones, the register or the 31 December section was changed). Before that, 2026-12-31 (the project details pages now carry each project's documented facts; before that the same day, the pages recorded as built but not in the demonstration; before that the same day, the release position added, under [Release position, 31 December 2026](#release-position-31-december-2026); nothing in the milestones or the register below was changed). Before that, 2026-12-23 (M4, Internal Pilot Readiness, added as a proposed milestone with nothing in it started. Before that, `main` = `da600c7`, after PRs #1–#19: an independent read-only audit of `065239a`, and its corrections in PR #19: Stockroom on plain-HTTP LAN addresses, stale statuses, and the D-06 review recorded as partial). The state on 23 December in one place: [docs/HANDOVER.md](docs/HANDOVER.md).

## Legend

- **Status:**
  - `Done`: built and checked as stated in the Verified column
  - `Done*`: built, but not covered by a re-runnable check (see Verification evidence)
  - `In review`: waiting for the owner
  - `Partial`, `Not started`, `Blocked`: as named
  - `Deferred`: required, but scheduled later (never dropped silently)
- **Source:**
  - `E`: the brief explicitly requires it
  - `S`: the brief suggests it ("suggested", "consider", "e.g.")
  - `A`: added by us
- **Priority:** `P0` is needed for the milestone; `P1` is wanted for the milestone; `P2` is nice to have.

The M1 foundation is on `main`: PR #1 (`chore/m1-foundation`) was merged on 2026-12-19 as merge commit `d9310d2`. At the time, all git operations were the owner's (D-04, since amended). That handover's commit, push and merge were done by Claude with the owner's explicit authorisation. The merge puts the code in `main`, but it isn't the owner's M1 sign-off: that is still the "Owner review of the foundation" row below.

---

## Milestones

### M1: local foundation (first demo, Sun 20 Dec 2026)

**Must work**
- The app runs locally and builds for production.
- The visual identity and shared tokens are in place: Field Notes (D-19), merged in PR #10.
- A gallery with metadata, search and tags.
- One polished, independently reachable prototype with controls: Motion Tuner (D-01).
- Light and dark themes, plus mobile testing.
- An initial CLAUDE.md.

**How it is tested**
- `npm run verify`, which runs check:metadata, lint, typecheck and build.
- `npm run check:ui`: re-runnable browser checks (see Verification evidence).
- A manual gallery check: search, tag filter, hidden toggle, sort order.
- Motion Tuner: controls persist across a reload; Reset and Randomize work.
- No horizontal scroll at 375px, and tap targets of at least 44px.
- Both themes, on a real phone over the local network (D-05).
- Reduced motion emulated.

**Done when**
- Every P0 item is Done and has been reviewed by the owner, and the owner has signed off the demo.

**Dependencies and risks**
- Resolved: Field Notes (D-19) is on `main` (PR #10), and Stockroom is the second gallery entry (PR #13).

**Can be deferred without hurting the core**
- Spring controls for Motion Tuner.
- Final brand tokens. The demo can run on placeholder tokens, provided they are labelled as such.

**Not in M1:** a preview deployment. Under D-05 and D-06, nothing is hosted before the production gate exists.

| Item | Ref | Pri | Status | Verified |
|---|---|---|---|---|
| App runs locally and builds for production | R01 | P0 | Done | `npm run verify` passed, 2026-12-19 |
| Gallery sorted by `updatedAt`, with search, tags, a hidden toggle, and static light/dark thumbnails switched by CSS | R09–R13 | P0 | Done | `check:ui` (search, tags, no-match, overflow, targets); sort and hidden toggle not yet automated (only one prototype) |
| Gallery filtering animates (view transitions; instant with reduced motion) | R35, C-10 | P0 | Done | `check:ui` |
| "No preview yet" fallback for missing thumbnails (replaced on 2026-12-31 by covers and their generic plate, C-37) | R12 | P0 | Done* | Seen in a 375px screenshot on 2026-12-17 (build made before capture); not in `check:ui` |
| Thumbnail script for one, several or missing only (`npm run thumbnails`) | R14–R15 | P0 | Done | All prototypes, `motion-tuner` and `--missing` run on 2026-12-17; argument errors (`--only`/`--port` with no value, bad port, unknown option or slug) exit 1 with a message |
| Metadata matches the brief exactly; validated at build; updatedAt bump check (`check:metadata`, `touch`) | R25, D-08 | P0 | Done | `check:metadata` passed inside verify. Bump check: fails without a bump and passes after `touch` (throwaway git copy). App and scripts share one discovery module (C-09): bad folder name, missing or invalid JSON are reported the same way |
| Motion Tuner v1: one object, easing presets, duration and curve controls, live replay, Reset, Randomize | R44, D-01 | P0 | Done | `check:ui`: animation runs, presets, CSS readout, persistence, Reset, reduced motion |
| Randomize never overshoots; manual sliders still allow −0.5 to 1.5 | D-12 | P0 | Done | `check:ui` (60 random samples, slider bounds) |
| Simple shared control panel: side panel on desktop; bottom sheet on mobile by default, in-flow drawer as a Motion Tuner exception | R31, D-02, D-11 | P0 | Done | Drawer: `check:ui`. Default sheet: one-off check with a temporary fixture prototype (44px trigger and close, opens and closes, no errors), deleted afterwards; not in `check:ui` until a prototype uses it |
| Replay and Controls icon-only below `sm:`, with accessible names | R33, D-14 | P0 | Done | `check:ui` |
| Light/dark themes via tokens, dark by default, with a Light / Dark / System selector | R05, D-13 | P0 | Done | `check:ui`: dark by default; Light, System (light and dark OS) and persistence |
| Mobile pass at 375px: tap targets ≥ 44px, no horizontal overflow | R33 | P0 | Done | `check:ui` at 375px and 1280px; real-device check still open (M3) |
| Root `CLAUDE.md` with brief sections 2 and 3, adapted to the project's git workflow | R24, R45, D-04 | P0 | Done* | Reviewed against the brief on 2026-12-17; no automated check possible |
| Repo hygiene: default favicon and boilerplate removed, `.gitattributes` (LF), `.env.example` allowed, unused `tw-animate-css` removed | C-11 | P1 | Done | `npm run verify`; `git ls-files --eol` |
| Visual identity approved and applied (type, accent, ratio) | D-19 | P0 | Done | Merged in PR #10 (`b5bb34d`): `check:ui` identity checks (tokens, no flash, typefaces, contrast, focus outlines, entry numbers) in both themes at 375 and 1280px; number leak test in `test:routes` |
| Owner review of the foundation | — | P0 | Not started | — |

### M2: access, sharing, CI (Mon 21 – Tue 22 Dec 2026)

**Order (Owner, 2026-12-20)**
1. M2.1: CI. Done.
2. Access-control decisions (P-03). Done: D-16, D-17 ([report](docs/ACCESS_ARCHITECTURE.md)). Rate limiting waits for the host (P-02).
3. M2.2: generated public routes and `prototype.tsx`. Done (PR #6).
4. M2.3: security implementation: the gate, authorisation checks, static files, thumbnails, rate limiting, localhost by default (C-15, C-16). Done locally (PR #8); the hosting requirements in C-15 are still open.

**Next (approved 2026-12-21)**
5. Product identity and gallery (D-19). Done (PR #10).
6. Write protection: every state-changing request must come from `TRAIL_ORIGIN` exactly (D-21), before the first API that changes data. Done (PR #12).
7. The next, structurally different, API-backed prototype: Stockroom (D-20). Done (plan PR #11, implementation PR #13).
8. og:image for public prototypes, then og:video (P-04). Not started.
9. Hosted preview (P-02): CDN and cache behaviour, a shared rate-limit store, and the leak tests repeated on the host. Not started; waits for P-02.

**Must work**
- The production gate and the public/private routes (D-06).
- The complete thumbnail workflow.
- CI checks.
- A second, independent prototype.
- og:image.

**How it is tested**
- Automated tests (Playwright) covering:
  - signed-out access to `/` and `/prototypes/*` leads to login
  - `/prototypes/<public-slug>` still needs a session
  - `/p/<private or unknown slug>` returns 404, even when signed in
  - a tampered cookie is rejected
  - API routes return 401 without a session
  - private thumbnails can't be fetched when signed out
  - OG routes serve public prototypes only
- CI runs green on an owner-opened PR, and a PR that changes a prototype without bumping `updatedAt` fails.
- The second prototype was built from CLAUDE.md alone, without changing shared code; any shared change it needed is recorded as a finding. Stockroom's findings are in D-20's implementation notes: `test:units` for pure logic, its checks in `check:ui`, thumbnail capture waiting for `aria-busy`, and build-test fixtures leaving out a prototype's own API.

**Done when**
- The security tests pass in CI and decisions P-02 to P-05 are resolved or recorded.

**Dependencies and risks**
- Rate limiting depends on the host (P-02).
- P-02 (hosting) blocks any hosted check.
- Thumbnails: moved out of `public/` in M2.3. Purple Piano's uncommitted thumbnails are still in `public/thumbnails/` in its own worktree and must move to `thumbnails/` when it is committed.
- Installing Playwright in CI.

**Can be deferred**
- og:video (R22; see "Deferred and at risk").

| Item | Ref | Pri | Status |
|---|---|---|---|
| **Production gate, mandatory before any hosted release** | R17, D-06, D-16 | P0 | Done locally (M2.3, PR #8, C-15); not yet on a host |
| ↳ `proxy.ts` gate on every request, built files included, except `/p/*`, the sign-in page, the auth routes and the build-time allowlist | D-06, D-17 | P0 | Done (M2.3, PR #8) |
| ↳ Server-side authorisation in every protected page, `generateMetadata`, API route and data function as well (defence in depth), enforced by `check:access` | D-06 | P0 | Done (M2.3, PR #8) |
| ↳ Internal `/prototypes/*` stays gated even for public prototypes; only `/p/<slug>` is public | D-06 | P0 | Done (M2.3, PR #8) |
| ↳ No temporary or local-only placeholder password | D-06 | P0 | Holding (nothing added; missing secrets close Trail) |
| ↳ Rate limiting on sign-in | D-16 | P0 | Done (M2.3, PR #8): generated-only password (~119 bits), a global throttle with no long lockout, and a per-client limit behind a trusted proxy (shared by everyone behind one address). **In memory, so not suitable for several instances**, and a sustained flood makes sign-in fail for everyone: edge rate limiting per address is required before any hosted release (P-02) |
| ↳ Hosting requirements for the gate | C-15 | P0 | Listed in C-15: HTTPS and HSTS, `TRAIL_ORIGIN` (without it Trail refuses other addresses), one instance or a shared store, edge rate limiting and DDoS protection, a trusted client header only if overwritten, no shared cache for private responses, a body-size limit. To be checked on the host before any hosted release |
| ↳ Gate hardening after the second review | C-15 | P0 | Done (M2.3, PR #8): gate fixed at build time (a production build started with `NODE_ENV=development` served everything before), requests to other addresses refused without `TRAIL_ORIGIN`, `private, no-store` on signed-in and API responses, sessions bound to the password hash, access checker parses the code and covers layouts, metadata routes and server actions |
| ↳ Leak tests in CI (`test:access`), shown to fail when the gate is broken | D-17 | P0 | Done (M2.3, PR #8) |
| Local development on this computer only; `start:lan` for phones (C-16) | Owner, 2026-12-21 | P1 | Done (M2.3, PR #8) |
| Exact-origin check for every `POST`, `PUT`, `PATCH` and `DELETE`, sign-in included, in `proxy.ts` and in every handler; enforced by `check:access` | D-21 | P0 | Done (PR #12, `c0dead4`): unit, checker and production-build tests, each layer shown to fail when removed |
| M2.2 Public route `/p/<slug>`: one generated route per `"public": true` prototype, same `prototype.tsx`, 404 otherwise (D-17, C-14) | R19 | P0 | Done (PR #6) |
| Thumbnails gated like their prototype: moved out of `public/`, served by a route that checks the session or the public flag | D-06, C-05 | P0 | Done (M2.3, PR #8) |
| og:image for public prototypes | R21 | P1 | Not started |
| **og:video for public prototypes: mandatory, deferred** | R22, D-07 | P2 | Deferred |
| M2.1 CI: check:metadata against the base branch, lint, typecheck, build and `check:ui` on every PR (C-13) | R40, R41 | P0 | Done: merged in PR #3 (`fd9d611`). Passes on GitHub, and fails when `updatedAt` isn't bumped |
| ↳ Make the "Checks" job required on `main` | R41, D-15 | P2 | Deferred: not available for a private repo on the current GitHub plan. Manual rule until then: merge only on green CI. Revisit with P-02 |
| Second prototype: Stockroom (D-20) | A1 | P0 | Done (PR #13, `88f53f2`): W1–W9, API behind the gate, 164 checks in `check:ui`, 42 unit tests (also on Node 20.11). Shared in-memory demo data: see the limitations in [docs/HANDOVER.md](docs/HANDOVER.md#5-known-limitations) |

### M3: testing and handover (Wed 23 Dec 2026; Thu 24 Dec is a buffer only)

**Must work**
- Testing, debugging and a security review.
- Responsive and accessibility checks.
- Documentation and contribution guidance.
- A demonstration of the complete workflow.
- Every outstanding requirement documented.

**How it is tested**
- A full test pass logged in `docs/TESTING.md`.
- A security checklist: cookie flags, secrets kept server-side, `/p` leaks, the static-asset caveat.
- 375 / 768 / 1280px layouts and a real phone.
- An axe accessibility scan, a keyboard-only walkthrough and a screen-reader spot check.
- An agent creating a throwaway prototype from CLAUDE.md alone.

**Done when**
- Every `E` requirement is Done or Deferred with a record.
- There are no open P0 bugs.
- The owner has signed off `docs/HANDOVER.md`.

**If Wednesday turns out to be the last day**
- Docs are updated at each milestone, so Wednesday is for checking rather than writing.
- og:video is decided by Tuesday evening.
- Proposed extras (contribution guidance) are dropped first.

| Item | Ref | Pri | Status |
|---|---|---|---|
| Unit tests for pure logic (`easing.ts`, `components/gallery/filter.ts`, `lib/metadata.mjs`) | A5 | P1 | Partial: `npm run test:units` exists and covers Stockroom's logic (42 tests, CI on Node 22 and 20.11); the files listed here have none yet |
| Real-device phone check (both themes) | R33 | P0 | Not started on a physical phone (Android or iOS Safari). Emulated mobile QA on 2026-12-22, in Chromium with touch at 320, 360, 375 and 412px plus 1280px, light and dark: 532/532 after PR #16. It covered an axe-core scan (0 violations; the gallery-card finding is accepted as D-22, was C-17), a keyboard-only walkthrough, touch workflows, reduced motion and console errors. Emulation is not equivalent; WebKit was not tested. The audit of 2026-12-23 found that Stockroom could not record a movement on a plain-HTTP LAN address, which is how a phone reaches it; fixed in PR #19 and checked on an emulated LAN origin, still not on a phone |
| Security review against D-06 | D-06 | P0 | Partial (2026-12-23). **Checked locally, point by point:** nothing is hosted and there is no placeholder password; every page, `generateMetadata`, API route and data function checks access itself (`check:access`; `test:access` also passes with `proxy.ts` removed); private and unknown `/p/` slugs give the same 404 (`test:routes`); thumbnails follow the same split (`test:access`). The M3 checklist: the session cookie is `HttpOnly`, `SameSite=Lax`, seven days, and `Secure` when `TRAIL_ORIGIN` is https (read from the response, 2026-12-23); no browser file names the secrets or holds a hash; signed out, every built file outside the allowlist is refused (`test:access`). An independent read-only audit (2026-12-23) repeated the signed-out crawl and probed headers, cookies and origins by hand, and found no defect in the gate. **Still open, so not Done:** D-06's OG routes don't exist yet (R21); no test asks for the internal page of a *public* prototype while signed out (it follows from `proxy.ts` and `requireAccess()`, but is unproven); nothing has been repeated on a host (C-15); no browser security headers are set; and every review so far was made with the assistant that built the gate: the owner's review of C-15 is not recorded |
| Accessibility check (axe, keyboard, screen reader) | A | P1 | Partial: axe scan and keyboard-only walkthrough done (emulated, 2026-12-22). Their findings were fixed in PR #16: a Motion Tuner `<h1>`, interrupted view transitions, and the slider's hit area. Gallery card names were kept, accepted by the owner as D-22 (proposed as C-17). `check:ui` checks one `<h1>` per prototype page, focus outlines, contrast, accessible names and 44px targets. **No screen-reader pass yet** (TalkBack, VoiceOver) |
| `docs/HANDOVER.md` | A | P0 | Drafted (2026-12-22), awaiting the owner's sign-off; it includes the verification of `main` and a demonstration walkthrough. Corrected on 2026-12-23 (PR #19) |
| `docs/TESTING.md`, contribution guidance | A | P1 / P2 | Not started; verification is recorded below and in the handover |
| A demonstration of the complete workflow (prompt → prototype → checks → owner commit), as an agent building a throwaway prototype from CLAUDE.md alone | A (M3 plan) | P0 | Not started. This row came from M3's own plan above and was wrongly referenced to R24 until 2026-12-23. R24 in the brief is the rules file covering prototype creation from start to PR: see the register (Done*, adapted, D-04). Stockroom was built under CLAUDE.md, but with shared changes (D-20's notes), so it is not this demonstration |

---

### M4: Internal Pilot Readiness (proposed; not started)

Added on 2026-12-23 at the owner's request, after the handover work. The aim is the loop the brief describes, an idea becoming a link the team can open, for a small internal pilot. It is a sequence of seven steps, estimated at 7–9 working days of 4–5 focused hours each. The range allows for the hosting pull request and the preview workflow taking longer than a day; how previews are set up on the host has not been confirmed yet. Time spent waiting for approval is not counted. **No dates are promised:** the hosted steps start only when their approval gates are met, and the days that need no approval come first.

**Unresolved until approved** (nothing below may be treated as decided):
- **Hosting approval:** the supervisor's agreement to host Trail with a third party. The deployed image would contain the source of every prototype, private ones included.
- **Company account:** a company-owned hosting account and its billing (P-02). The proposal is one always-on container, with Fly.io as the suggested provider; a personal account is not to be used for company work without approval.
- **Rate-limiting decision:** C-15 requires per-client limiting on sign-in at the edge. Either the in-app per-client limit is accepted for the pilot, or an edge service with a company domain is put in front (the open part of P-03).
- **Deployment credentials:** who holds them and where they are stored. The owner generates and sets the hosted password and secrets; nothing is generated, stored or deployed by an agent.
- **Decisions to record first:** a hosted pilot amends D-05 (build locally before hosting) and item 4 of C-15's hosting list. Both are recorded in `docs/DECISIONS.md` before M4.1 is deployed.

**Must work**
- **M4.1 Secure hosting:** one instance reachable by link, over HTTPS only, with browser security headers, the existing password gate unchanged, and leak checks run against the hosted address.
- **M4.2 Prototype previews:** each pull request gets its own protected preview link, with its own password and secret, removed when the pull request closes.
- **M4.3 In-app documentation:** each prototype's `HOW_IT_WORKS.md` can be read from its gallery card or its page, signed in only.
- **M4.4 Agent workflow:** one finishing command that handles the entry number, `updatedAt`, public routes, thumbnails and the checks.
- **M4.5 Real-world validation:** one small prototype requested by a colleague, built through this workflow; 2–3 team members try Trail and their feedback is written down; a security review by someone who did not build it.
- **M4.6 Final assessment:** usefulness, technical quality and adoption readiness reviewed against the evidence the earlier steps produced.

**Sequence**

One step may move later if its gate is not met; a later step never starts before the steps it depends on.

| Step | Estimate | Work | Depends on | Approval gate | Deliverable |
|---|---|---|---|---|---|
| 1 | 1–1.5 days | M4.1, repository part: container build, host configuration, security headers with tests, a hosted check script, Stockroom caps on products and categories, hosting documentation | Nothing | The owner approves the pull request. No deployment | A merged pull request with CI green |
| 2 | 1 day | M4.3 and M4.4 | Nothing | The owner approves each pull request | Two merged pull requests; CLAUDE.md describes the finishing command |
| 3 | 1 day | M4.1, deployment: the owner sets the secrets and runs the first deploy; hosted checks; sign-in from a physical phone | Step 1 | **Hosting approval, company account, rate-limiting decision, credentials** | A working link, not yet shared; the check results recorded here |
| 4 | 1–2 days | M4.2 | Step 3 | The owner approves storing a deploy credential for the workflow, and the pull request | A preview link on a test pull request, and its removal on close |
| 5 | 1 day | M4.5, the requested prototype, timed from request to merge | Step 2; step 4 for the preview link | A colleague's request; the owner approves the pull request | A merged prototype and a measured time |
| 6 | 1 day | M4.5, the trial and the independent security review; fix the most serious findings | Step 3 for the trial. The review needs no host: it can start once a reviewer is available | The supervisor names who gets access to the trial | Written feedback; a review record |
| 7 | 1–1.5 days | M4.6; documents brought up to date | Steps 1–6, as far as they got | The owner | An assessment with its evidence; HANDOVER and this roadmap updated |

If the gates for step 3 are not met, steps 1, 2 and 5 (without a preview link) and the independent security review can still be completed. Step 3, step 4 and the team trial wait.

**How it is tested**
- **M4.1:** `test:access` covers the security headers. The hosted check requests every built file signed out and gets only the allowlisted ones; private pages redirect to sign-in; the API and thumbnails return 401; private and unknown `/p/` addresses return the same 404; HTTP redirects to HTTPS; a write from another origin gets 403; a forged client-address header is not trusted. Sign-in works from a physical phone, and replacing both secrets ends every session.
- **M4.2:** a preview is reachable only with its own password; it never receives the pilot's password or secret; the workflow's credential is not printed in logs; closing the pull request removes the preview.
- **M4.3:** signed out, the documentation page redirects to sign-in like any private page, and `check:access` covers it; it reads correctly at 375px in both themes; no new dependency.
- **M4.4:** on a throwaway prototype, the one command leaves `verify` and `check:ui` passing, and fails clearly when a step fails.
- **M4.5:** the prototype's pull request passes CI; the time from request to merge is recorded; each trial participant's feedback is recorded as given; the reviewer's findings are recorded with what was done about each.
- **M4.6:** every claim in the assessment points to a recorded result.

**Done when**
- A team member who has never cloned the repository can open the link, sign in, open a prototype and read how it works.
- A pull request produces a preview link without manual steps.
- The trial feedback and the independent review are recorded, and nothing they marked as serious is open.
- Anything not reached is listed here as Not started, Blocked or Deferred, with the reason.

**Out of scope for M4:** accounts or single sign-on; a database for Stockroom or new Stockroom features; creating prototypes inside the app (D-18); comments, ratings or analytics; more than one server instance; og:image and og:video (R21, R22), since nothing is made public in the pilot.

| Item | Ref | Pri | Status |
|---|---|---|---|
| M4.1 Secure hosting: repository changes (container build, headers, hosted check, Stockroom caps) | R17, C-15 | P0 | Not started |
| M4.1 Secure hosting: one deployed instance, hosted checks passed | R07, P-02 | P0 | Blocked: hosting approval, company account, rate-limiting decision and credentials are unresolved |
| M4.2 Preview link per pull request, with its own secrets | R07, R39 | P0 | Blocked: needs M4.1 deployed |
| M4.3 `HOW_IT_WORKS.md` readable in the app | A | P0 | Not started |
| M4.4 One finishing command for agents | A (R24) | P1 | Not started |
| M4.5 A prototype requested by a colleague, built through the workflow and timed | A | P1 | Not started. Separate from M3's workflow demonstration, which stays its own item |
| M4.5 Trial with 2–3 team members; feedback recorded | A | P0 | Blocked: needs M4.1 deployed |
| M4.5 Independent security review | D-06 | P0 | Not started. Completes the part of the D-06 review that M3 left open; needs a reviewer who did not build Trail, but not a hosted instance |
| M4.5 Sign-in and one prototype checked on a physical phone | R33 | P0 | Blocked: needs M4.1 deployed |
| M4.6 Final assessment against the evidence | A | P0 | Not started |

### Release position, 31 December 2026

The milestones above and the register below record the state on 23 December and are left as written. This section records the release prepared since then, on branch `feat/trail-kuwait-localization` (pull request #38). **It is not on `main`.**

**Completed, on the branch**
- **Five prototypes are in Trail:** Atrium, Stockroom, Nightwire, Nightwire Tuner and Motion Tuner. The gallery sorts them into apps and design tools (C-33).
- **More projects:** a hand-written list of work outside Trail, each at its real stage: Loop (working prototype), LaunchPad and Pebble (in development), EcoDrop (concept), Veridian (research). They do not run in Trail and are not counted or searched as prototypes.
- **Kuwait localization (C-34):** Kuwait time, a 24-hour clock, the day first, a week that starts on Sunday, and Kuwaiti dinars with three decimals, from one module (`lib/region.mjs`).
- **Showcase polish (`65bc540`):** Pebble's card, Motion Tuner's thumbnail and the README's picture.
- **Stockroom (`38d6c96`):** a delivery saved while Sign out is pressed keeps its confirmation if the sign-out fails. The demonstration served this commit until the final build replaced it.
- **Project details pages (C-36), after the demonstration's build:** each card under More projects leads to a page at `/projects/<slug>` that describes the project: its stage, its picture if one already existed, what exists and what does not. Nothing runs there, and the five prototypes, the count and the search are unchanged. Each page then took its facts from the project's own documents, after an independent inventory of the five: a strip of five stages with the project's own marked, what exists today beside what is not built yet, and the line "Based on the project's own documentation reviewed 31 December 2026." Checked in Chromium on its own build at 1280, 375 and 320px in both themes. The pages are a snapshot of that day and are revised by hand.
- **Covers and gallery redesign (C-37), after the details pages:** every prototype and project has a drawn cover in place of a screenshot; the hero and section headings say what runs here and what is only described; cards share one structure; the details pages are laid out as case studies. Counts, search, routes and access are unchanged. Real pictures (Loop's screenshot, LaunchPad's mock-up) are on the details pages only, labelled. `npm run verify` and all 1,704 browser checks passed on its build, which is the one the demonstration serves.
- **Review Mode (C-38), after the demonstration's build:** each of the five prototypes has a guided review at `/review/<slug>`, opened from its header: a hand-written test plan, a status for each task, observations and issues with a severity, and a summary. Kept in the browser only; no backend, no telemetry, no score. More projects have none. **It is not in the demonstration,** which still serves the build before it.
- **Documentation:** the demonstration guides, the README and the documents index match the build being served. The commits from `38d6c96` to `b12f2eb` change documents only; the one after them adds the project details pages.
- **Mobile at 320px:** an independent review looked at Motion Tuner and Nightwire and recommended no change; the owner reports both passed.
- **Demonstration:** served on this computer at `http://localhost:3132` from a production build of the branch's final commit (build ID `ZS-hPAaT9D9XYfJelAqpk`). It does not include Review Mode; a separate preview of the branch head may run on port 3150. The earlier servers on ports 3120, 3130 and 3131 were stopped, so Stockroom starts from its original data. The owner confirmed signing in on the earlier server; signing in to this one is still to be confirmed by hand, and the demonstration's steps were not walked through again on this build. *(Note added 1 January 2027: this server was found stopped on that day. Nothing listens on port 3132. See [January 2027](#january-2027).)*

**Outstanding release blockers**
- **No GitHub check has run on this release.** GitHub did not start the "Checks" job on any commit of pull request #38, because of a billing restriction on the account. The rule that the job must be green on the latest commit before merging (D-15) is **not met**. The evidence for the release is local only: [docs/DEMO-OPERATIONS.md](docs/DEMO-OPERATIONS.md#what-was-checked-and-what-wasnt). *(Note added 1 January 2027: true when written. The job has since run: it failed one browser check on two commits, the fault was corrected, and run 53185139776 passed every step on `2592c39`, on Ubuntu, with the unit tests on Node 20.11.0. See [docs/SPRINT-2027-01.md](docs/SPRINT-2027-01.md#githubs-checks). Not merged.)*
- **Pull request #38 is open and not merged.** GitHub reports it mergeable, with no conflicts. Its head was `5b92a06` when this section was written; this roadmap update is the one commit after it, and the project details pages the two after that.
- **The owner's approval to merge,** once that job has run and passed.

**Not done, and not part of this release**
- **Deferred by the owner:** Arabic, and the Friday and Saturday weekend convention.
- **After a sign-out that works,** Stockroom does not say afterwards what became of a delivery that was still being saved. It is counted once and is in the product's history.
- **Still untested:** physical phones, Safari, Firefox and a screen reader. Everything was checked in Chromium, with phones simulated.
- **Hosting, and everything in M4,** is as recorded above: proposed, not started, waiting on the approvals listed there. R22 and R07 / R39 remain deferred.
- **Proposals for afterwards** are in [docs/POST-DEMO-ROADMAP.md](docs/POST-DEMO-ROADMAP.md). None is approved work.

### January 2027

Added on 1 January 2027 at the owner's request. Everything above is left as written. This section says where Trail is going next and what the sprint of 1–3 January did about it. The living checklist for that sprint, with the evidence for each item, is [docs/SPRINT-2027-01.md](docs/SPRINT-2027-01.md). **All of it is on branch `feat/trail-kuwait-localization` (pull request #38) and none of it is on `main`.**

**Server state, checked 1 January 2027:** no Trail server is running on this computer. Port 3132, where the 31 December demonstration was served, had nothing listening and there was no Node process; when it stopped is not known. No replacement has been started. The owner asked for one verified demonstration server at the end of the sprint, after the independent review.

**Direction (owner, 2027-01-01): a private prototype lab.** Ideas become prototypes. Prototypes are tested. Findings become decisions. The gallery stays the way in; what Trail is for is the line from a question, to the prototype built to explore it, to a review of it, to a written decision.

**January: the approved sprint and its foundation**

| Item | Ref | Status |
|---|---|---|
| Sign-in page redesigned; signing in itself unchanged | C-41 | Built on the branch; see the checklist for its checks. Awaiting the independent review |
| A record for each of the five prototypes (`RECORD.md`, read at `/record/<slug>`) | C-40 | Built on the branch. Each says "Not asked yet" where nobody asked; no success test has been agreed by the owner yet |
| One lifecycle everywhere: Research, Concept, In development, Working prototype, Deployed | C-40 | Built on the branch. The five prototypes are Working prototype. Nothing is Deployed |
| Review findings reach a record by hand, through the owner | C-40 | Built on the branch: a finished review says so and links to the record. Nothing writes to a record |
| Review Mode v1 and its reliability fixes | C-38 | Built on the branch on 31 December; unchanged in this sprint except the link to the record |
| Ten covers and the gallery reviewed | C-37 | See the checklist |
| Fast and full verification | C-39 | Built on 31 December. A whole `check:full` in one command on the final code: see the checklist |
| Independent product, accessibility and security review of the sprint | — | Not started: it is made by a separate session that did not build this, after the work is pushed |
| A trial with colleagues | M4.5 | Blocked: only if the owner and the supervisor arrange it. Trail is not hosted, so it would be at the owner's computer |
| Truthful GitHub and release status | D-15 | Holding: pull request #38 is open and unmerged. GitHub's "Checks" job is no longer blocked by billing: it failed one browser check on `1bf40a9` and `d3a3a06` (a Motion Tuner layout fault on Linux, corrected in `2592c39`) and passed every step on `2592c39` (run 53185139776, Ubuntu, Node 22.23.5 and 20.11.0). The green-before-merge rule is met for that commit; merging is still the owner's decision |
| What a recruiter can see, inspected | C-43 | Done on 2 January: recruiters are sent to the owner's portfolio, which does not mention Trail; Trail is not hosted; its repository is public |
| A public, read-only page about Trail for the portfolio | C-43 | Made on the branch (`docs/showcase/`), proposed. **Not published:** publishing is a change to the portfolio's repository and waits for the owner |
| Prism, a sixth prototype and the first game; a Games section in the gallery | C-42 | Built on the branch on 2 January, proposed. A Working prototype; its success test is a proposal |
| Design system and colour review | D-19 | Done on 2 January by the author: no palette change; the signal rule's wording clarified as a proposal |
| The author's seven-role audit of 2 January | — | In the checklist, with each finding's level. It is not the independent review |

**February: proposed, not approved**
- Publishing the public page, if approved, and keeping it current when a stage changes.
- A guided review of Prism by one person who did not build it.
- The whole path for one prototype, end to end: brief, prototype, review, decision, each written down.
- An explicit way to promote or archive a prototype, as an owner's decision recorded in its record. Not a button.
- Safer scaffolding for a new prototype through the agent workflow (`npm run finish` to require and check a record).
- More projects moved towards the same record structure, from their own documents.
- A trial with two or three colleagues, if approved.

**March: proposed, not approved**
- Preparing for hosting, only with the owner's explicit approval (M4.1's repository part).
- A security review by someone who did not build Trail (M4.5).
- A colleague trial on the local network or a host, subject to approval and to that review.
- Whether collaboration would solve a need that has actually been seen.

**Longer term**
- A place where a colleague's problem becomes a prototype they can try within days, ending with a written decision.
- Command discovery, comparing versions and single sign-on: only if real demand justifies them.

**Nothing in February, March or "Longer term" is done, started or decided.** M4 and hosting stay as recorded above: proposed, with M4.1's deployment, M4.2 and the trial blocked on the approvals listed there.

**Decisions that are the owner's to make** (none is made by this section)
- [ ] Merge pull request #38, once the "Checks" job has run and passed on its latest commit (D-15). *(1 January 2027: the job now runs, and passed on `2592c39`. Check it is green on whatever the latest commit is when merging. The decision to merge is still open.)*
- [ ] Accept, change or reject C-36 to C-43, the choices made while building since 31 December. C-01 to C-35 also still await review; they are not approved by being listed here.
- [ ] **Whether Trail's repository stays public.** It has been public since 16 December 2026: its code, records, decisions and this roadmap can be read by anyone. No secret was ever committed. Nothing was changed.
- [ ] Whether to publish the page in `docs/showcase/` to the portfolio, which projects it may show, and the sentence about the owner's own contribution, which the page does not yet make.
- [ ] Whether Prism and the Games section stay (C-42), and Prism's proposed success test.
- [ ] Whether the signal colour's rule may name Trail's own mark on the sign-in page (proposed wording in `CLAUDE.md` and C-41).
- [ ] Whether editing a `RECORD.md` should count as an edit to its prototype and move it up the gallery.
- [ ] For each of the five prototypes: agree or replace the success test proposed in its record, and say what happens next (take it further, change it, or stop).
- [ ] Nightwire and Nightwire Tuner: say what question each should answer. Their records say none is recorded.
- [ ] Atrium: whether showing free times at rest should be proposed to the people who run the live product.
- [ ] Whether a prototype's record should become a required file for `npm run finish` (proposed for February).
- [ ] Whether and when to ask the supervisor for introductions to two or three colleagues (approved in principle on 29 December; not yet recorded as asked).
- [ ] Hosting: P-02, the rate-limiting part of P-03, and everything under M4's "Unresolved until approved".
- [ ] P-04 (how og:video is made), before anything is made public.
- [ ] The sign-offs still open from December: the M1 foundation, the handover, and the owner's review of C-15.

---

## Requirements register

This covers everything the brief requires or suggests, plus our additions. Rules that apply to every prototype are enforced through CLAUDE.md and checked against Motion Tuner.

| ID | Requirement | Src | Milestone | Status |
|---|---|---|---|---|
| R01 | Next.js App Router + TypeScript (our chosen baseline) | S | M1 | Done |
| R02 | Tailwind CSS | S | M1 | Done |
| R03 | shadcn/ui: **installed only as needed** (the brief says all up front) | S | M1 | Done (D-03) |
| R04 | next-themes | S | M1 | Done |
| R05 | Light and dark via shared tokens; dark-first; never a hardcoded `dark` class | E | M1 | Done (`check:ui`; D-13 adds System) |
| R06 | Shared components and tokens only; no hardcoded colours | E | M1 | Done* |
| R07 | Host with preview deploys per branch or PR | S | after P-02 + gate | Not started (D-05) |
| R08 | Folder structure (`app/prototypes/<slug>/`, `lib/prototypes.ts`, `components/ui`, `scripts/`) | E | M1 | Done; no `[slug]` route (C-03) |
| R09 | Gallery lists every prototype, sorted by `updatedAt` | E | M1 | Done* |
| R10 | Gallery search, tags and hidden toggle | E | M1 | Done* |
| R11 | Static thumbnail images, never iframes | E | M1 | Done* |
| R12 | "No preview yet" fallback that doesn't break the build | E | M1 | Done* |
| R13 | Light/dark thumbnails switched by CSS, with no flash | E | M1 | Done* |
| R14 | Capture script: production build, headless browser, light and dark | E | M1 | Done* |
| R15 | Capture modes: one, several, missing only | E | M1 | Done* |
| R16 | Re-capture on visual change; review images before committing (process rule) | E | M1 | In CLAUDE.md* |
| R17 | Password gate in production (proxy, login page, auth route) | E | M2 | Done locally (M2.3, PR #8, C-15); not yet on a host |
| R18 | Private by default; `"public": true` flag | E | M1/M2 | Enforced by the gate (M2.3, PR #8) |
| R19 | `/p/<slug>` renders the same component; private or unknown slugs return 404 | E | M2 | Done (M2.2, PR #6) |
| R20 | A prototype is made public only when the owner asks for that specific one | E | M1 | In CLAUDE.md* |
| R21 | og:image for public prototypes | E | M2 | Not started |
| R22 | **og:video for public prototypes** | E | M2/M3 | **Deferred, still mandatory** (D-07) |
| R23 | No in-app create button or create API | E | all | Holding |
| R24 | Rules file covers creating a prototype from start to PR | E | M1 → M3 | Done*, adapted (D-04) |
| R25 | `metadata.json` with the brief's exact fields; bump `updatedAt` on every edit | E | M1 | Done (D-08) |
| R26 | `HOW_IT_WORKS.md` with every section the brief lists | E | M1 | Done* |
| R27 | Self-contained; no dependency on another prototype | E | M1 | Done* (structural only, D-09) |
| R28 | Decomposed: page.tsx around 60 lines, plus types, data, pure logic and per-component files | E | M1 | Done* |
| R29 | Check a component's source before assuming a prop exists | E | M1 | In CLAUDE.md* |
| R30 | Clean and minimal by default | E | M1 | Done* |
| R31 | Control panel with Randomize and Reset; side panel on desktop, bottom sheet on mobile | E | M1 | Done: the sheet is the shared default; Motion Tuner uses an in-flow drawer as a recorded exception (D-11) |
| R32 | Schema-driven control library | S | — | Not doing for now (D-02) |
| R33 | Mobile first: 375px, 44px targets, icon-only buttons below `sm:`, no hover-only interactions, wrapping code, modal prev/next | E | M1/M3 | Done for 375px, targets and icon-only (`check:ui`, D-14); emulated at 320–412px with touch (2026-12-22); physical device in M3, not yet performed |
| R34 | `useTheme` only when behaviour must change by theme | E | M1 | In CLAUDE.md* |
| R35 | Motion: height animations, decelerating curves, reduced motion, check animations actually run | E | M1 | Done (`check:ui`: drawer, gallery view transitions, reduced motion; C-10) |
| R36 | AI-backed prototypes: server-side calls, defensive JSON parsing, try/catch with status codes | E | — | In CLAUDE.md*; untested (no AI prototype yet) |
| R37 | localStorage wrapped in try/catch, loaded on mount, keys namespaced | E | M1 | Done (C-08) |
| R38 | Branch → PR → build check + preview | E | — | Adapted: Claude opens PRs and CI checks them; the owner approves merges (D-04). Previews wait for P-02 |
| R39 | End each task with the preview link | E | after hosting | Waiting on P-02 |
| R40 | Lint, typecheck and build before finishing | E | M1/M2 | `npm run verify` and `npm run check:ui` exist; CI runs both on every PR (M2.1) |
| R41 | CI runs the R40 checks on every PR (GitHub Actions) | A | M2 | Done (PR #3, C-13); GitHub-enforced merge blocking deferred (D-15) |
| R42 | Lessons get added to the rules file | E | ongoing | CLAUDE.md has a Lessons section* |
| R43 | Add suggested libraries only when a prototype needs one | S | ongoing | Holding |
| R44 | One example prototype that follows every rule | E | M1 | Done* (Motion Tuner) |
| R45 | Rules file contains brief sections 2 and 3, written as instructions | E | M1 | Done*, adapted (D-04) |
| A1 | Second prototype to test independence | A | M2 | Done (Stockroom, D-20, PR #13) |
| A2 | Server-side authorisation beyond `proxy.ts` | A | M2 | Done (M2.3, PR #8; write checks D-21, PR #12; enforced by `check:access`) |
| A5 | Unit tests for pure logic; Playwright security tests | A | M2/M3 | Security tests done (`test:access`, `test:routes`); unit tests partial (Stockroom only) |

`*` means built but not covered by a re-runnable check. See "Verification evidence" below for what is.

---

## Verification evidence

How to reproduce (from a clean checkout, after `npm install` and `npx playwright install chromium`):

```
npm run verify                  # check:metadata + lint + typecheck + production build
npm run check:ui -- --no-build  # browser checks against that build (drop --no-build to build first)
```

`check:ui` (`scripts/check-ui.mjs`) runs Playwright's headless Chromium against `next start`, at 375×740 ("mobile", with touch enabled) and 1280×800 ("desktop"), with a device scale factor of 1. It covers:
- dark default; the Light / Dark / System selector, including OS changes and persistence;
- theme selector semantics: a `group` named "Theme" of native buttons with `aria-pressed`, no radio roles or `aria-checked`, and exactly one pressed button, which follows the choice and survives a reload;
- no horizontal overflow, and every visible tap target ≥ 44px, on the gallery and on every prototype;
- no console errors; 404 for unknown prototypes;
- gallery search (fast typing keeps every character), tag filter, the no-match message, and view-transition filtering (instant with reduced motion);
- Motion Tuner: icon-only Replay and Controls on mobile and a labelled Replay on desktop, checked by rendering (see below), each with its accessible name; the animation really runs (computed transform changes); the in-flow drawer keeps the object visible; presets, the CSS readout, persistence across reload, Reset; 60 random curves with y in 0–1; manual y range −0.5 to 1.5; reduced motion.
- Field Notes identity (`scripts/lib/identity-checks.mjs`, since PR #10): tokens and no theme flash, the three typefaces, text contrast, a visible 2px focus outline on every Tab stop, entry numbers, the 404 and the sign-in page, in both themes at both sizes.
- Stockroom on a plain-HTTP LAN address (`scripts/lib/lan-checks.mjs`, since PR #19): a second server on this computer, reached through a private address that Chromium resolves to it, so the page is an insecure context without `crypto.randomUUID`. A delivery whose answer is lost is retried with the same request id and counts once; a shipment and a stocktake are recorded.
- Stockroom (`scripts/lib/stockroom-checks.mjs`, since PR #13): its API behind the gate (401, 403 for writes from other origins, 415, 413, 400, 404, the full flow, no-store), workflows W1–W9 in both themes at both sizes, the status display and its contrast, and the loading, error, empty, signed-out and saving states.

Recorded runs (Node 22.23.5, Windows 11). Runs up to 2026-12-19 20:13 UTC used the uncommitted working tree; later runs say what they ran on. `check:ui -- --no-build` ran against the build from the `verify` run just before it, while a plain `check:ui` builds first:

| Date | Command | Result |
|---|---|---|
| 2026-12-22 | Fresh checkout of `main` at `88f53f2` (PR #13 merged), after `npm ci` (Windows, Node 22.24.0): `verify`, `check:ui` (full build), `test:units`, `test:access`, `test:routes`, `test:metadata`, `check:metadata --base c0dead4` | All pass: `check:ui` 297/297 (164 of them Stockroom's); `test:units` 42/42; `test:access` 120/120; `test:routes` 25/25; `test:metadata` 29/29. GitHub Actions on the merged head `42f5a86` ([run](https://github.com/notreallyflash/prototype-playground/actions/runs/51029964325)): the same, plus `test:units` 42/42 on Node 20.11.0 |
| 2026-12-22 | Local production demo on `88f53f2` with a fresh `.env.local` (`TRAIL_ORIGIN=http://localhost:3000`) | At `localhost`: sign-in, a delivery and a reset work. At `127.0.0.1`: sign-in refused (403). A write with a valid session from `127.0.0.1` or with no `Origin`: 403; from `localhost`: 200. `npm run dev`: writes work from `localhost` with `TRAIL_ORIGIN` set and are refused without it |
| 2026-12-22 | Fresh checkout of `main` at `c0dead4` (PR #12 merged), after `npm ci` | All pass: `check:ui` 122/122; `test:access` 120/120; `test:routes` 25/25; `test:metadata` 29/29 |
| 2026-12-21 | M2.3 gate after the final security review and hardening, local (Windows, Node 22): `verify`, `check:ui` (full build), `test:access`, `test:routes`, `test:metadata` | All pass: `check:ui` 64/64; `test:access` 84/84 (units, the access checker, the gate and hardening builds); `test:routes` 24/24; `test:metadata` 13/13. Each hardening fix was shown to be caught when the old behaviour was put back, including the exact old `NODE_ENV` check |
| 2026-12-17 | `npm run verify` | Passed: metadata OK (1 prototype), lint clean, types OK, production build OK |
| 2026-12-17 (before 11:40 UTC) | `npm run check:ui` | Historical: passed 44/44, before the six checks below were added. Superseded by the 50/50 runs |
| 2026-12-17 (11:54 UTC) | `npm run check:ui -- --no-build` | Passed: 50/50 checks, Chromium 160.0.8195.19 (headless), viewports 375×740 and 1280×800 |
| 2026-12-19 | `npm run verify` | Passed (pre-sync re-run, no code changes since 2026-12-17): metadata OK (1 prototype), lint clean, types OK, production build OK; `npm audit`: 0 vulnerabilities |
| 2026-12-19 (20:13 UTC) | `npm run check:ui -- --no-build` | Passed: 50/50 checks, Chromium 160.0.8195.19 (headless), viewports 375×740 and 1280×800 |
| 2026-12-19 (20:25 UTC) | Clean clone of `chore/m1-foundation` at `a8ccf69`: `npm ci`, `npm run verify`, `npm run check:ui -- --no-build` | Passed: install from the lockfile, verify OK, 50/50 checks. Chromium was already installed on this machine, so `npx playwright install chromium` was not exercised |
| 2026-12-19 | `npm run verify` on the PR #1 head content (`eae20a1`: foundation plus README setup and a CLAUDE.md lesson) | Passed: metadata OK (1 prototype), lint clean, types OK, production build OK |
| 2026-12-19 (20:32 UTC) | `npm run check:ui` (with its own build) on the same content | Passed: 50/50 checks, Chromium 160.0.8195.19 (headless), viewports 375×740 and 1280×800. `main` after the merge (`d9310d2`) has the identical tree |
| 2026-12-20 (09:37 UTC) | M2.1 on `chore/m2-ci` (uncommitted): `npm run test:metadata`, `npm run verify`, `npm run check:ui -- --no-build` | Passed: 13/13 metadata tests (6 of them fail against the old script, as intended), verify OK, 50/50 checks |
| 2026-12-20 (09:38 UTC) | Local rehearsal of `ci.yml`: its own commands, in a throwaway depth-2 clone of a PR merge commit, starting from `npm ci` | Passed on Windows, except `playwright install --with-deps`, which was skipped. Linux and that step were first covered by the GitHub runs below |
| 2026-12-20 (10:01 UTC) | GitHub Actions on PR #3, `fa7bdfc` ([run](https://github.com/notreallyflash/prototype-playground/actions/runs/50610579923)), Ubuntu 24.04 | Passed, every step: 13/13 metadata tests, verify OK, 50/50 `check:ui` |
| 2026-12-20 (10:02 UTC) | Negative test on GitHub, `bea704b` ([run](https://github.com/notreallyflash/prototype-playground/actions/runs/50610819487)): a temporary Motion Tuner edit without a new `updatedAt` | Failed as intended, at "Metadata, compared with the base branch", naming `motion-tuner` |
| 2026-12-20 (10:04 UTC) | Edit reverted, `8689aea` ([run](https://github.com/notreallyflash/prototype-playground/actions/runs/50610896253)) | Passed, every step; files identical to `fa7bdfc` |
| 2026-12-22 | Emulated mobile QA of `82afdc9` (scratch Playwright script, not in the repo): Chromium device emulation with touch at 320/360/375/412px and 1280px, both themes, plus axe-core 4.14.1 (already installed, via eslint-plugin-jsx-a11y) | 528 checks. Four findings (F1–F4); the remaining failures were errors in the script, each investigated |
| 2026-12-22 | PR #16 (`7bf5df5`, merged as `277bbce`): F2–F4 fixed, F1 recorded as C-17, `check:ui` checks for each, and the W6 test race fixed | Each new check was shown to fail on the old code. W6 alone 40/40, then `check:ui` five consecutive runs at 309/309. CI green on `7bf5df5`. Emulated QA on the branch: 532/532 |
| 2026-12-22 | Fresh clone of `main` at `277bbce`: `npm ci`, `check:metadata --base 82afdc9`, `verify`, `check:ui`, `test:units`, `test:access`, `test:routes`, `test:metadata` | All pass: 526 packages, 0 vulnerabilities; `check:ui` 309/309; 42/42, 120/120, 25/25, 29/29. Working tree clean afterwards, no `AGENTS.md` |
| 2026-12-22 | PR #17 (ROADMAP and HANDOVER update, `849ffa1`) merged as `a308786`; C-17 accepted by the owner as D-22 | Documentation only |
| 2026-12-22 | PR #18 (`7e00930`, merged as `065239a`): D-22 recorded as accepted. Fresh clone of `main` at `065239a`, full suite | Documentation only. All pass, as at `277bbce`: `check:ui` 309/309; 42/42, 120/120, 25/25, 29/29 |
| 2026-12-23 | Independent read-only audit of `065239a` (code reading, plus probes of a gated production server: a signed-out crawl of every built file, path and header tricks, cookie tampering, write origins, sign-in; Stockroom's handlers called directly) | No defect in the gate or in Stockroom's stock rules. One defect: on a plain-HTTP LAN address Stockroom's Record threw (`crypto.randomUUID is not a function`) and sent nothing. Stale documents and lower-priority hardening are listed under "Later / ideas" |
| 2026-12-23 | PR #19, code commit `7ad7a07`: the request-id fallback, with `scripts/lib/lan-checks.mjs` in `check:ui` | The new check on the old build: 6 of 7 fail (no request sent). On the fix: 7/7, three runs. Fresh clone at `7ad7a07` after `npm ci`: `check:metadata --base 065239a` OK, `verify` passed, `check:ui` 316/316 (309 as before, plus 7), `test:units` 47/47 (42, plus 5), `test:access` 120/120, `test:routes` 25/25, `test:metadata` 29/29 |
| 2026-12-23 | PR #19 merged as `da600c7` (head `1d8ddc5`, CI green). Fresh clone of `main` at `da600c7`, after `npm ci`, full suite | All pass: `check:ui` 316/316; `test:units` 47/47; `test:access` 120/120; `test:routes` 25/25; `test:metadata` 29/29. Working tree clean afterwards |

**The six checks added since the earlier 44/44 run** (same date; superseded by the 50/50 run at 11:54 UTC):
- **Theme selector (+3):**
  - semantics: a group of native buttons with `aria-pressed`, no radio roles in the group;
  - no radio roles anywhere on the page;
  - the pressed state moves to the button that was clicked.

  Two existing checks were also tightened to require exactly one pressed button: Dark by default, and System after a reload.
- **Button labels (+3):** an accessible-name check for each of mobile Replay, mobile Controls and desktop Replay. The existing icon-only and labelled checks now compare rendered pixels instead of DOM widths alone: each button is screenshotted with its text visible and then hidden (layout unchanged).
  - Mobile Replay and Controls render identically, so no text is visible.
  - Desktop Replay renders differently, so the label is visible. This also serves as a positive control for the method.

**Automated is not real-device testing.** All of the above is emulated in headless Chromium on Windows. Touch is emulated, there is no real mobile browser engine (Safari/WebKit was not tested) and the device scale factor is 1. No real-device testing has been done yet. The phone check over the local network is still open (M3, R33).

One-off checks that are not in a script (re-run by hand if they matter):
- **Default bottom sheet** (no prototype uses it yet): a temporary hidden fixture prototype confirmed a 44px icon-only trigger, a 44×44 close button, open/close, Reset and Randomize inside, and no errors. The fixture was deleted and the app rebuilt.
- **updatedAt bump check**: in a throwaway git copy, editing `data.ts` without a bump failed; after `npm run touch` it passed; an unknown key failed.
- **Discovery consistency**: in a throwaway copy, a non-kebab folder, a folder with no metadata.json and invalid JSON were all reported; `_private` and `(group)` folders were skipped.
- **Thumbnail CLI errors**: `--only` or `--port` with no value, `--port abc`, `--port=0`, an unknown option and an unknown slug each exit 1 with a message.

## Deferred and at risk

### R22: og:video for public prototypes (mandatory)
- **Status:** Deferred (D-07). It stays on this roadmap until it's done.
- **Impact if still missing at handover:** Public links would still preview with og:image, and the core product is unaffected. Shared links are less rich, and support for og:video varies by platform anyway.
- **Remaining work:**
  1. Choose how it's produced and stored (P-04).
  2. Record a short clip of each public prototype.
  3. Convert it to mp4.
  4. Serve it from a public-only route (D-06).
  5. Add the `og:video` meta tags (`og:video:type`, `og:video:width`, `og:video:height`).
  6. Re-record whenever a prototype's visuals change.
  7. Check the result in OG validators.
- **Estimate:** about half a day once R21 and the public route exist.
- **Depends on:** R19, R21, P-04.

### R07 / R39: preview deploys and preview links
- **Status:** Waiting on P-02 and the production gate (D-05, D-06). Until then, the local-network check covers mobile testing. Planned as M4.1 and M4.2, which are blocked on the approvals listed there.

---

## Open decisions (owner)

Full context is in [docs/DECISIONS.md](docs/DECISIONS.md#pending-owner-input-needed).

- **P-01:** decided (D-19, Field Notes).
- **P-02:** hosting provider and account, personal or company; preview deploys per PR. Still open. M4 proposes one always-on container on a company-owned account; it needs the supervisor's approval.
- **P-03:** decided (D-16, D-17), except rate limiting, which depends on P-02. Still open: the in-app per-client limit, or limiting at the edge (M4).
- **P-04:** how og:video is produced and where it's stored.
- **P-05:** decided (D-20, Stockroom); built and merged (PR #13).
- **`AGENTS.md`:** resolved in PR #15. `next dev` no longer writes it (`agentRules: false` in `next.config.ts`).

## Later / ideas

- Motion Tuner: spring controls.
- Hardening noted by the audit of 2026-12-23, none of it blocking a local handover:
  - Stockroom: cap products and categories as movements are capped (anyone signed in can add them without limit until a reset); planned in M4.1;
  - browser security headers (a Content-Security-Policy with `frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`; `X-Powered-By` off), with the hosting work; planned in M4.1, except the Content-Security-Policy beyond `frame-ancestors`;
  - a lint rule or check for "a prototype never imports from another prototype" (R27 is a convention today);
  - Stockroom's validators record a refused key by assignment, so a key named `__proto__` isn't reported (its value is never used);
  - a test for the internal page of a public prototype, signed out;
  - `check:ui` in a second browser engine (WebKit), which needs an install the owner hasn't approved.
- Owner and status metadata, CONTRIBUTING, PR template, CODEOWNERS (company adoption; needs a decision, because D-08 currently limits metadata to the brief's fields).
- Real sandboxing (iframes on a separate origin), if prototypes ever handle sensitive data.
- **Outside the current assignment (D-18):** a runtime-managed platform where employees create prototypes inside Trail. Research only, in [docs/future/](docs/future/); see [docs/SCOPE.md](docs/SCOPE.md). Needs the owner's decision and the supervisor's approval.

---

## Completed log

| Date | Item | By | Verified |
|---|---|---|---|
| 2026-12-17 | M1 foundation implemented (see the M1 table) | Claude-assisted, uncommitted | `npm run verify` passed; owner review pending |
| 2026-12-17 | Audit fixes: shared discovery (C-09), CLI argument errors, repo hygiene (C-11), icon-only mobile buttons (D-14), gallery transitions (C-10), non-overshooting Randomize (D-12), theme selector with System (D-13), sheet default and drawer exception (D-11), `check:ui` | Claude-assisted, uncommitted | `verify` passed; `check:ui` 50/50 (latest run 2026-12-19; see Verification evidence) |
| 2026-12-19 | M1 foundation merged into `main`: PR #1, merge commit `d9310d2` (commits `a8ccf69` foundation, `eae20a1` README fresh-machine setup and CLAUDE.md lesson) | Committed by the owner (`a8ccf69`); `eae20a1` and the merge by Claude with the owner's explicit authorisation | `verify` passed; `check:ui` 50/50 at 20:32 UTC; clean clone passed; `main` tree identical to the reviewed PR head |
| 2026-12-20 | M2.1 CI merged into `main`: PR #3, squash commit `fd9d611` | Claude, with the owner's approval to merge | "Checks" green on the PR head `ba174d7`, whose files are identical to `main` after the merge; negative test failed as intended |
| 2026-12-21 | M2.2 public routes (PR #6, `159cde9`), M2.3 production gate (PR #8, `4e7b18b`), scope D-18 (PR #7, `82bc6d2`), identity and Stockroom decisions (PR #9, `77774ca`) | Claude, with the owner's approval to merge | CI green on each PR head |
| 2026-12-22 | Field Notes identity (PR #10, `b5bb34d`) and the Stockroom plan (PR #11, `af43a87`) | Claude, with the owner's approval to merge | CI green on each PR head |
| 2026-12-22 | Write protection D-21 (PR #12, `c0dead4`) | Claude, with the owner's approval to merge | CI green on `b146a10`; fresh checkout of `main` passed (see Verification evidence) |
| 2026-12-22 | Stockroom (PR #13, `88f53f2`) | Claude, with the owner's approval to merge | CI green on `42f5a86`; fresh checkout of `main` passed (see Verification evidence) |
| 2026-12-22 | Handover document (PR #14, `e28ff40`); `next dev` no longer writes `AGENTS.md` (PR #15, `82afdc9`); emulated-QA corrections (PR #16, `277bbce`); QA results and D-22 recorded (PRs #17 and #18, `a308786`, `065239a`) | Claude, with the owner's approval to merge | CI green on each PR head; fresh clones of `main` at `277bbce`, `a308786` and `065239a` passed |
| 2026-12-23 | Final corrections (PR #19): Stockroom on plain-HTTP LAN addresses; documentation corrected | Claude, with the owner's approval to merge (`da600c7`) | CI green on the head `1d8ddc5`; fresh clones at `7ad7a07` and of `main` at `da600c7` passed (see Verification evidence) |
| 2026-12-31 | The 31 December release prepared on `feat/trail-kuwait-localization` (PR #38, **not merged**): five prototypes, More projects, Kuwait localization (C-34), showcase polish (`65bc540`), Stockroom's sign-out confirmation (`38d6c96`) and the demonstration documents | Claude-assisted; commits by the owner's account, pushed to the branch only | Local only: see Release position. No GitHub check has run |
| 2026-12-31 | Project details pages for More projects (C-36), on the same branch, **not merged** and not in the demonstration | Claude-assisted; commit by the owner's account | Local only: its own build, 141 browser checks of the pages and the gallery group, in Chromium. No GitHub check has run |
| 2026-12-31 | Project details pages given each project's documented facts, the five-stage strip and the source line, **not merged** and not in the demonstration | Claude-assisted; commit by the owner's account | Local only: its own build, 373 browser checks of the pages, in Chromium. No GitHub check has run |

## Change log

| Date | Change | Approved |
|---|---|---|
| 2026-12-17 | Initial roadmap created | Pending owner review |
| 2026-12-17 | Restructured: legend, M1–M3 acceptance criteria, requirements register, deferred and open-decision sections. All earlier items kept; no implementation changed | Pending owner review |
| 2026-12-17 | Audit fixes recorded; M1 statuses moved to Done where `check:ui` or a recorded check covers them; Verification evidence section added; hosting blocker for `public/thumbnails/` made explicit | Owner-approved fixes; document pending owner review |
| 2026-12-17 | Verification evidence updated to the 50/50 `check:ui` run (theme semantics and rendered button-label checks added); automated vs real-device testing distinguished | Owner requested |
| 2026-12-19 | Pre-sync review: verification re-run and recorded; header updated; Completed log points to the latest 50/50 run, with 44/44 kept as a historical row in the verification table; stub README replaced (not a roadmap change, noted here for the record) | Owner requested; pending owner review |
| 2026-12-19 | Post-merge update: state statement now records PR #1 merged into `main` (`d9310d2`); clean-clone and pre-merge runs added to Verification evidence; merge added to the Completed log. Historical results unchanged; no real-device testing claimed | Owner requested |
| 2026-12-20 | M2.1 CI recorded as in review; M2 order and the direction for P-05 added; verification evidence added | Owner approved the implementation for review, 2026-12-20; M2.1 is not complete |
| 2026-12-20 | M2.1: PR #3 opened; GitHub runs and the negative test recorded. Still in review | Owner requested |
| 2026-12-20 | Required "Checks" on `main` deferred in favour of a manual rule (D-15); no longer a condition for completing M2.1 | Owner decided |
| 2026-12-20 | M2.1 marked Done after PR #3 was merged; git workflow rows updated to match the amended D-04 | Owner approved (PR #4) |
| 2026-12-20 | P-03 directions recorded (D-16); access experiments and report added; no implementation | Owner approved (PR #5) |
| 2026-12-20 | Access architecture approved (D-17); M2.2 added and in review; M2 order extended with the hosted preview; P-05 is now API-backed | Owner decided; M2.2 pending owner review |
| 2026-12-21 | M2.3 production gate added and in review (C-15, C-16); proposed order for the rest of M2 recorded as awaiting approval | Owner requested the security work and localhost default; order pending owner approval |
| 2026-12-21 | Scope decision D-18 recorded; platform research added under `docs/future/` as outside the assignment; `docs/SCOPE.md` added; no requirement changed | Owner decided (D-18) |
| 2026-12-21 | Status corrected after the merges: M2.2 (PR #6) and M2.3 (PR #8) marked done; the gate is local only until the C-15 hosting requirements are met | Owner approved (PR #7) |
| 2026-12-21 | Field Notes identity accepted (D-19, resolves P-01) with its implementation plan; Stockroom accepted as the next prototype (D-20, resolves P-05), after the identity | Owner decided (PR #9) |
| 2026-12-21 | Field Notes (D-19) implemented on `feat/field-notes`; status only, nothing marked done until the owner reviews and merges it | Awaiting owner review |
| 2026-12-22 | Status brought up to date after PRs #10–#13: Field Notes, D-21 and Stockroom marked done; M3 items marked partial where checks exist; verification of `main` recorded; `docs/HANDOVER.md` added | Proposed in the handover PR; awaiting owner approval |
| 2026-12-22 | QA results recorded after PR #16; C-17 accepted as D-22 | Owner approved (PRs #17 and #18) |
| 2026-12-23 | Corrections after the independent audit: the M3 row "End-to-end workflow demo" no longer cites R24 (R24 is the rules file, Done*); "Security review against D-06" moved from Not started to Partial, with its evidence and what is open; the stale `AGENTS.md` item closed; audit hardening added under "Later / ideas"; verification and completed logs brought up to PR #19 | Owner approved (PR #19, merged as `da600c7`) |
| 2026-12-23 | M4, Internal Pilot Readiness, added as a proposed milestone: secure hosting, previews per pull request, in-app documentation, a finishing command, real-world validation and a final assessment, estimated at 7–9 working days. Hosting approval, the company account, the rate-limiting decision and deployment credentials are recorded as unresolved. P-02, P-03, R07/R39 and two Later items now point to it. No status of existing work changed | Owner requested; awaiting approval of this pull request |
| 2026-12-31 | Release position for 31 December added: completed work on the branch, the outstanding blockers (no GitHub check has run; PR #38 unmerged) and what is deferred. One row added to the Completed log. No milestone, requirement or earlier entry changed | Owner approved, 2026-12-31 |
| 2026-12-31 | Review Mode refined after review (C-38): focus and scroll only on a press, focus returned after a finding is saved, cancelled or deleted, Discard this review with confirmation, Markdown export, and the notice that reviews stay after sign-out. Deferred: bulk deletion and a completed-with-difficulty result. `check:full` made to match CI's commands, with the branch-base metadata step; `check:fast` compares with where the branch left its base (C-39). A signed-out review route added to the access fixture tests | Owner asked for it and for this update, 2026-12-31 |
| 2026-12-31 | Two levels of checking recorded (C-39): `check:fast` and `check:full`, group selection, per-group and per-step times, failure isolation. CI unchanged | Owner asked for it and for this update, 2026-12-31 |
| 2026-12-31 | Review Mode recorded (C-38): on the branch, not merged, not in the demonstration | Owner asked for the capability and for this update, 2026-12-31 |
| 2026-12-31 | Covers and the gallery redesign recorded (C-37): on the branch, not merged. The demonstration moved to port 3132 and the final build; the guides were updated to match | Owner asked for the redesign and for this update, 2026-12-31 |
| 2026-12-31 | Project details pages recorded (C-36): built on the branch, not in the demonstration, their facts awaiting the independent inventory. The statement that later commits change documents only is corrected | Owner approved the screen and this update, 2026-12-31 |
| 2026-12-31 | Project details pages: their facts now come from each project's own documents, after the independent inventory; the note that they awaited it is removed | Owner requested, 2026-12-31 |
| 2027-01-01 | January 2027 section added: the direction (a private prototype lab), the sprint of 1–3 January with each item's state, February and March as proposals, and the decisions that are the owner's. Two decisions recorded as proposed: C-40 (records and one lifecycle) and C-41 (the sign-in redesign). No milestone, requirement or earlier entry changed; M4 and hosting stay proposed or blocked | Owner asked for the section and its framework, 2027-01-01; its contents await the owner's review |
| 2027-01-01 | GitHub's check recorded as it actually ran: billing-blocked up to `b55cb6c`; failed one browser check on `1bf40a9` and `d3a3a06`; passed on `2592c39` after Motion Tuner's panel buttons were made to fit on Linux. Three stale statements that the job was billing-blocked are corrected or annotated. No milestone, decision or proposal changed state | Owner requested, 2027-01-01 |
| 2027-01-02 | January table and decision list extended: what a recruiter can see, the public page made and not published (C-43), Prism and the Games section (C-42), the design system review, and the repository's visibility as an owner's decision | Owner's brief of 2 January 2027 |
