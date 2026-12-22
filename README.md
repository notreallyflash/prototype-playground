# Trail

The company's prototype playground: one Next.js app that holds many small, self-contained prototypes (apps, games, simulations, tools), each built by a coding agent and shown in a gallery.

**Status:** milestone M2. The production sign-in gate is built and in review. Not hosted: nothing may be deployed until the gate's leak tests also pass on the host (see [ROADMAP.md](ROADMAP.md) and [docs/DECISIONS.md](docs/DECISIONS.md)).

## Getting started

Requirements:

- **Git**, to clone, and because `npm run check:metadata` compares against the last commit.
- **Node 22 LTS** (includes npm). Node ≥ 20.11 is the minimum, but the checks are verified on Node 22.

```
git clone https://github.com/notreallyflash/prototype-playground.git
cd prototype-playground
npm ci                            # installs exactly what package-lock.json lists
npx playwright install chromium   # headless browser for thumbnails and check:ui
npm run dev                       # http://localhost:3000, this computer only, no sign-in
```

Use `npm ci` on a fresh clone. `npm install` also works, but it can rewrite `package-lock.json`; use it only when adding or upgrading a dependency.

**Windows:** in PowerShell, `npm` and `npx` may fail with "running scripts is disabled on this system". Use Git Bash or Command Prompt, call `npm.cmd` / `npx.cmd` instead, or allow signed scripts for your account once with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. Line endings are normalised to LF by `.gitattributes`, so no Git line-ending setup is needed.

To run the production build as it will be hosted, with the sign-in gate on:

```
npm run password                  # generates the shared password (shown once) and two lines
                                  # put both lines in .env.local (never commit it), with
                                  # TRAIL_ORIGIN=http://localhost:3000
npm run build
npm start                         # http://localhost:3000, this computer only
```

Without both values Trail refuses every request (503), by design. Without `TRAIL_ORIGIN` nobody can sign in or change anything, even on this computer: every state-changing request must come from exactly that origin (D-21), so open the address it names (`localhost` and `127.0.0.1` are different origins). Stockroom's changes in `npm run dev` need it too. To try it on your phone, on a network you trust: set `TRAIL_ORIGIN=http://<your computer's LAN address>:3000` in `.env.local`, run `npm run start:lan` instead of `npm start`, and open that address. Without `TRAIL_ORIGIN`, Trail answers only on this computer. `npm run dev` is never reachable from other devices. The LAN mode is plain HTTP, so the password crosses your network unencrypted.

**Not production-ready yet.** The gate has not been tested on a host. Before any hosted release, the hosting layer must provide what C-15 in `docs/DECISIONS.md` lists, including HTTPS and HSTS, `TRAIL_ORIGIN`, a single instance or a shared store for the sign-in limits (which are in memory), and rate limiting at the edge (without it, a flood of sign-in attempts makes sign-in fail for everyone).

**To change the password or sign everyone out:** run `npm run password`, replace both lines in `.env.local` (or the host's secret settings), and restart. Every existing session ends.

Before finishing any change:

```
npm run verify                    # metadata, lint, typecheck, production build
npm run check:ui -- --no-build    # browser checks against that build
```

Every pull request runs the same checks in GitHub Actions (`.github/workflows/ci.yml`), and compares `updatedAt` with the base branch. To run that comparison yourself:

```
git fetch origin
npm run check:metadata -- --base origin/main
```

## Adding a prototype

Prototypes are built by a coding agent in this repository, not through the website.

1. Start from an idea: what it is, and what should be adjustable.
2. Ask the agent to build it, following [CLAUDE.md](CLAUDE.md). It creates `app/prototypes/<slug>/` with `prototype.tsx` (the entry point), `page.tsx`, `metadata.json`, `HOW_IT_WORKS.md` and any assets.
3. Run `npm run dev`. Trail finds the folder by itself: it's in the gallery and at `/prototypes/<slug>`.
4. The agent runs the checks and opens a pull request. You review and merge it.

New prototypes are private. To make one public, ask for that prototype specifically: the agent sets `"public": true` and runs `npm run routes`, which adds its `/p/<slug>` page to the pull request for you to see.

Private prototypes, their code and their thumbnails need a signed-in session in production (see "Access and privacy" in CLAUDE.md). Trail is still not hosted: the leak tests must be repeated on the host first.

## Where things are documented

- [CLAUDE.md](CLAUDE.md): the rules for building a prototype, the commands and the folder structure. Agents and people both start here.
- [ROADMAP.md](ROADMAP.md): milestones, requirements, status and verification evidence.
- [docs/DECISIONS.md](docs/DECISIONS.md): what was decided and why, including where Trail departs from the original brief.
- `app/prototypes/<slug>/HOW_IT_WORKS.md`: how each prototype works.
