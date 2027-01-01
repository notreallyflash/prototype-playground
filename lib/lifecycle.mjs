// Trail's one lifecycle: the stages a piece of work moves through, in order,
// and what each means. The same words everywhere a stage is shown: on a
// prototype's card and record, and on a project's card and page.
// Types: lifecycle.d.mts.
//
// A stage is a statement of fact, set by hand in the work's own record
// (RECORD.md for a prototype, projects.ts for a project). Nothing in the app
// changes one: promoting or archiving is the owner's decision.

/** In order. Nothing in Trail is Deployed today. */
export const STAGES = ["Research", "Concept", "In development", "Working prototype", "Deployed"];

/** What each stage means, for a prototype here and a project elsewhere alike. */
export const STAGE_MEANING = {
  Research: "An investigation into a problem. It is not a product.",
  Concept: "A defined idea. It is not an application yet.",
  "In development": "It is being built, and is not finished.",
  "Working prototype": "It runs and can be used where it was built. It is a prototype, not a finished product, and it is not deployed.",
  Deployed: "It is hosted where the people it is for can reach it.",
};

/** @param {unknown} value */
export const isStage = (value) => typeof value === "string" && STAGES.includes(value);

/** How far along a stage is, from 0; -1 for anything that isn't one. */
export const stageIndex = (value) => (isStage(value) ? STAGES.indexOf(value) : -1);
