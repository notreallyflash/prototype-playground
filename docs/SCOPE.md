# Trail: what is in scope

Trail follows the supervisor's brief ("Designers, you need a prototype playground"), and aims to do it exceptionally well (D-18 in [DECISIONS.md](DECISIONS.md)). This page sorts every idea into one of four groups, so that research never quietly becomes a requirement.

Only the owner moves an item between groups. Agents must treat groups 3 and 4 as information, not as work to do.

## 1. Current requirements

From the brief, plus what the owner has added. The full list, with status, is the requirements register in [ROADMAP.md](../ROADMAP.md#requirements-register).

- **How prototypes are made:** Claude Code (or another coding agent) creates each prototype as a folder in the repository, from an idea the owner gives it. Trail discovers it from `metadata.json`. **There is no Add Prototype button, no API that creates prototypes, no AI generation service and no coding agent for employees inside Trail.**
- **The gallery:** cards, search, tag filters, light and dark thumbnails, newest first.
- **Every prototype:** self-contained in its folder, with `metadata.json`, `prototype.tsx`, `page.tsx`, `HOW_IT_WORKS.md`, a control panel when it has parameters, working at 375 px and on desktop, in light and dark.
- **Access:** private by default. A shared-password gate in production, always on and fail-closed. Public prototypes at `/p/<slug>`, each checked on the server.
- **Public prototypes** have an og:image and an og:video.
- **Quality:** CI on every PR, browser checks, documentation and a handover.

A prototype may have its own API, under `app/api/<slug>/`, that serves or changes its own mock data. That is allowed and must check access like any other route. What is ruled out is an API that creates *prototypes*.

## 2. Accepted decisions

Recorded as `D-` entries in [DECISIONS.md](DECISIONS.md). The ones that shape the current work:

| Decision | In short |
|---|---|
| D-04 | Claude handles routine Git; the owner controls what reaches `main` and is the only named author |
| D-05, D-06 | Build locally first; production authentication is mandatory before any hosted release |
| D-16 | Shared password for v1 (SSO later), seven-day signed sessions, real rate limiting, fail-closed, checks at every layer |
| D-17 | One app with a deny-by-default gate that also covers static files; one generated route per public prototype; `prototype.tsx` as the entry point (merged in PR #6; the gate in PR #8) |
| D-18 | Follow the brief; the runtime platform is a future direction only |
| D-19, D-20 | The Field Notes identity (PR #10); Stockroom as the second, API-backed prototype (PR #13) |
| D-21 | Every state-changing request must come from `TRAIL_ORIGIN` exactly (PR #12) |
| D-22 | Gallery cards are named by their title; the rest of the card is its description |

## 3. Proposed improvements within the brief

Ideas that fit the assignment. Each needs the owner's approval before it is built or treated as settled. Most of this list has since been decided or built (state on 2026-12-23):

- **Product identity (P-01):** decided as D-19 (Field Notes) and built (PR #10).
- **The gate's implementation details:** built (PRs #8 and #12). How the build-time allowlist, sessions, rate limiting and thumbnail delivery work is recorded in C-15, which is still a Proposed entry awaiting the owner's review, like C-01 to C-16 as a whole.
- **Local development security:** built (C-16, PR #8). The development server listens on this computer only; `npm run start:lan` is the explicit command for a phone.
- **The next prototype (P-05):** decided as D-20 and built as Stockroom (PR #13).
- **og:video production (P-04):** still open, and so is og:image (R21).

## 4. Outside the current assignment

Kept as research for a possible later phase. None of it is planned, and none of it may be built without the owner's decision and the supervisor's approval.

- **A runtime-managed prototyping platform:** employees describe an idea in Trail, and an AI agent builds and versions it in isolated environments. See [future/PLATFORM_ARCHITECTURE_REVIEW.md](future/PLATFORM_ARCHITECTURE_REVIEW.md) and [future/PLATFORM_IMPLEMENTATION_PLAN.md](future/PLATFORM_IMPLEMENTATION_PLAN.md).
- In-app prototype creation, a generation API or service, an employee-facing coding agent.
- Individual accounts, a database, and serving prototypes from a separate preview domain.
- Company SSO itself. The v1 session code is designed so that SSO can replace it (D-16).
