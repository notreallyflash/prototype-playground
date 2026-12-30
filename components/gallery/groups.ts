import type { Prototype } from "@/lib/prototypes";

type Group = { id: string; title: string; description: string };

const APPS: Group = {
  id: "apps",
  title: "Apps",
  description: "Do a real task from start to finish. The data is made up, so explore freely.",
};
const DESIGN_TOOLS: Group = {
  id: "design-tools",
  title: "Design tools",
  description: "Change how an interface looks or moves, and see the result at once.",
};

/** Any of these makes a prototype a design tool. Everything else is an app. */
const DESIGN_TAGS = new Set(["design system", "theming", "motion", "easing"]);

/**
 * The gallery's sections, worked out from the tags, so a new prototype needs
 * no registering. Each keeps the order it is given (newest first), and an
 * empty one is left out.
 */
export function groupPrototypes<T extends Prototype>(prototypes: T[]): (Group & { prototypes: T[] })[] {
  const isTool = (p: T) => p.tags.some((tag) => DESIGN_TAGS.has(tag));
  return [
    { ...APPS, prototypes: prototypes.filter((p) => !isTool(p)) },
    { ...DESIGN_TOOLS, prototypes: prototypes.filter(isTool) },
  ].filter((group) => group.prototypes.length > 0);
}
