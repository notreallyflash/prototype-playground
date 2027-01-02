# Trail documentation

Each document has one job. Start with the [README](../README.md) for what Trail is and how to run it.

## Current

| Document | What it is for |
|---|---|
| [../CLAUDE.md](../CLAUDE.md) | The rules for building a prototype: structure, design system, mobile, motion, access, workflow, and the lessons learned. Written for coding agents; the reference for people too |
| [ACCESS_ARCHITECTURE.md](ACCESS_ARCHITECTURE.md) | Why the sign-in gate is built the way it is: the experiments, what leaked in the usual setup, and the design that didn't |
| [DECISIONS.md](DECISIONS.md) | Every decision and its reasoning. `D-` entries are accepted by the owner, `C-` entries were made during implementation and await review, `P-` entries are open |
| [STOCKROOM-TECHNICAL.md](STOCKROOM-TECHNICAL.md) | How Stockroom is built: its rules for lost answers and repeated presses, its API, and where everything is. Its guide in the app is for visitors |
| [SCOPE.md](SCOPE.md) | What is in scope, what is proposed, and what is deliberately outside the assignment |
| [../ROADMAP.md](../ROADMAP.md) | Milestones, the requirements register (R01–R45) with the status of each, and the verification evidence |
| [SUPERVISOR-DEMO-GUIDE.md](SUPERVISOR-DEMO-GUIDE.md) | The 31 December demonstration: what to show, in what order, and what to say |
| [DEMO-OPERATIONS.md](DEMO-OPERATIONS.md) | Running, checking and recovering Trail for that demonstration, and what was tested |
| [HANDOVER.md](HANDOVER.md) | The state on 23 December 2026, kept as a record: what was done, known limitations, and the hosting work that remains |
| [SPRINT-2027-01.md](SPRINT-2027-01.md) | The sprint of 1–3 January 2027: each item as Complete, In progress, Blocked or Deferred, with its evidence, and what is ready for independent review |
| [POST-DEMO-ROADMAP.md](POST-DEMO-ROADMAP.md) | A proposal for what comes after the demonstration. Not approved work |

Each prototype documents itself in its own folder: [Motion Tuner](../app/prototypes/motion-tuner/HOW_IT_WORKS.md), [Stockroom](../app/prototypes/stockroom/HOW_IT_WORKS.md), [Nightwire](../app/prototypes/nightwire/HOW_IT_WORKS.md), [Nightwire Tuner](../app/prototypes/nightwire-tuner/HOW_IT_WORKS.md), [Atrium](../app/prototypes/meeting-room/HOW_IT_WORKS.md).

## Design

| Document | What it is for |
|---|---|
| [design/IDENTITY.md](design/IDENTITY.md) | Field Notes, Trail's visual identity: colour, type, the entry numbers and the reasoning |
| [design/FIELD_NOTES_PLAN.md](design/FIELD_NOTES_PLAN.md) | How the identity was implemented, commit by commit |
| [design/identity-tile.html](design/identity-tile.html) | The style tile. Open it in a browser |

## Historical

Kept as a record of how the work was planned. The code and the documents above are the source of truth where they differ.

| Document | What it is for |
|---|---|
| [proposals/P-05-stockroom.md](proposals/P-05-stockroom.md) | The proposal for Stockroom as the second prototype |
| [proposals/P-05-stockroom-plan.md](proposals/P-05-stockroom-plan.md) | Its implementation plan |

## Outside the current scope

Research only (D-18). Nothing here is a requirement or planned work.

| Document | What it is for |
|---|---|
| [future/PLATFORM_ARCHITECTURE_REVIEW.md](future/PLATFORM_ARCHITECTURE_REVIEW.md) | A review of Trail as a runtime platform where employees create prototypes inside the app |
| [future/PLATFORM_IMPLEMENTATION_PLAN.md](future/PLATFORM_IMPLEMENTATION_PLAN.md) | An implementation plan for that direction |

## Images

`handover/` holds the screenshots used by HANDOVER.md, and `readme/` those used by the README, plus `social-preview.png` (1280×640) for the repository's social preview. All are captures of the running app.
