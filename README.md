# Trail

The company's prototype playground: one Next.js app that holds many small, self-contained prototypes (apps, games, simulations, tools), each built by a coding agent and shown in a gallery.

**Status:** local foundation (milestone M1). Not hosted. Nothing may be deployed until the production access gate exists, and `public/thumbnails/` must not be served as-is (see [ROADMAP.md](ROADMAP.md) and D-06 in [docs/DECISIONS.md](docs/DECISIONS.md)).

## Getting started

Requires Node ≥ 20.11 and npm.

```
npm install
npx playwright install chromium   # for thumbnails and browser checks
npm run dev
```

Before finishing any change:

```
npm run verify                    # metadata, lint, typecheck, production build
npm run check:ui -- --no-build    # browser checks against that build
```

## Where things are documented

- [CLAUDE.md](CLAUDE.md): the rules for building a prototype, the commands and the folder structure. Agents and people both start here.
- [ROADMAP.md](ROADMAP.md): milestones, requirements, status and verification evidence.
- [docs/DECISIONS.md](docs/DECISIONS.md): what was decided and why, including where Trail departs from the original brief.
- `app/prototypes/<slug>/HOW_IT_WORKS.md`: how each prototype works.
