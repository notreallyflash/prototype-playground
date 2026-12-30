// @ts-check
// The code a curve leaves with. Pure text: no React, no DOM. Tested in
// snippets.test.mjs, and by the browser checks, which run it.
import { toCssEasing } from "./easing.mjs";
/** @import { MotionSettings, UseId } from "./types" */

/** The parts, for code that has a place for them already. @param {MotionSettings} settings */
export function valuesFor({ duration, curve }) {
  const easing = toCssEasing(curve);
  return [
    { name: "Easing", what: "how it speeds up and slows down", code: easing },
    { name: "Duration", what: "how long it takes", code: `${duration}ms` },
    { name: "Transition", what: "both, as one complete line", code: `transition: transform ${duration}ms ${easing};` },
  ];
}

/** Where an easing is used most, and what moves there. @type {{ id: UseId, label: string, what: string }[]} */
export const USES = [
  { id: "button", label: "Button", what: "Lifts when pointed at." },
  { id: "card", label: "Card", what: "Grows a little when pointed at." },
  { id: "dialog", label: "Dialog", what: "Rises into place when it gets the class “open”." },
  { id: "page", label: "Page", what: "Rises into place as the page loads." },
];

/** People who ask their device for less motion get none. @param {string} name @param {string} property */
const calm = (name, property) => `

@media (prefers-reduced-motion: reduce) {
  .${name} { ${property}: none; }
}`;

/** Ready to paste into a stylesheet. @param {UseId} use @param {MotionSettings} settings */
export function cssFor(use, { duration, curve }) {
  const timing = `${duration}ms ${toCssEasing(curve)}`;
  if (use === "page")
    return `.page {
  animation: page-in ${timing};
}

@keyframes page-in {
  from { opacity: 0; transform: translateY(24px); }
}${calm("page", "animation")}`;
  if (use === "dialog")
    return `.dialog {
  opacity: 0;
  transform: translateY(24px);
  transition:
    opacity ${timing},
    transform ${timing};
}

.dialog.open {
  opacity: 1;
  transform: none;
}${calm("dialog", "transition")}`;
  const end = use === "button" ? "translateY(-4px)" : "scale(1.04)";
  return `.${use} {
  transition: transform ${timing};
}

.${use}:hover {
  transform: ${end};
}${calm(use, "transition")}`;
}

/** For the browser's own element.animate(), which no CSS rule for reduced motion reaches. @param {MotionSettings} settings */
export const scriptFor = ({ duration, curve }) => `const lessMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

element.animate(
  [
    { transform: "translateY(24px)" },
    { transform: "none" },
  ],
  {
    duration: lessMotion ? 0 : ${duration},
    easing: "${toCssEasing(curve)}",
  },
);`;

/** Tailwind CSS 4: a theme line, then the classes. @param {MotionSettings} settings */
export const tailwindFor = ({ duration, curve }) => `@theme {
  --ease-custom: ${toCssEasing(curve)};
}

/* class="transition-transform duration-${duration} ease-custom motion-reduce:transition-none" */`;
