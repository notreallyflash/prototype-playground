import type { StaticImageData } from "next/image";
import launchpad from "./launchpad.webp";
import loop from "./loop.webp";

export type Project = {
  /** Its address here: /projects/<slug>. */
  slug: string;
  name: string;
  /** One sentence: what it does for someone. Only what the project's own README or design supports. */
  description: string;
  category: string;
  /** Where it really is today, from the project's own documents. */
  status: "Working prototype" | "In development" | "Research" | "Concept" | "Paused";
  /** A picture that already existed. `kind` says on the card what it is. */
  preview?: { image: StaticImageData; alt: string; kind: "Screenshot" | "Mock-up" };
  /** Only an address that anyone can open. Private repositories are left out. */
  link?: { label: string; href: string };
  /** What exists today. Only what the card already says, or what the picture and link show. */
  exists: string[];
  /** What does not exist yet, said as plainly. */
  missing: string[];
};

/** What each status means, the same words for every project that has it. */
export const STAGES: Record<Project["status"], string> = {
  "Working prototype": "It runs and can be used, outside Trail. It is a prototype, not a finished product.",
  "In development": "It is being built, and is not finished.",
  Research: "An investigation into a problem. It is not a product.",
  Concept: "A defined idea. It is not an application yet.",
  Paused: "Work on it has stopped for now.",
};

/** The project at /projects/<slug>, or nothing: the page looks a slug up here and never uses it otherwise. */
export const findProject = (slug: string) => PROJECTS.find((project) => project.slug === slug);

/**
 * Work outside Trail, listed by hand. These are not prototypes: they have no
 * folder, entry number or page here, and the gallery's count and results leave
 * them out; a search that finds only their names says where they are. Those with
 * a picture come first. Each has a page that describes it (C-36); none runs here.
 */
export const PROJECTS: Project[] = [
  {
    slug: "loop",
    name: "Loop",
    description: "Shows which food at home to use first, and keeps a record of what was used and what was thrown away.",
    category: "Household",
    status: "Working prototype",
    preview: { image: loop, alt: "Loop's Today screen on a phone: eight items need attention, with the most urgent listed first.", kind: "Screenshot" },
    exists: ["A working prototype, outside Trail.", "A screenshot of its Today screen on a phone."],
    missing: ["A finished product: it is a prototype."],
  },
  {
    slug: "launchpad",
    name: "LaunchPad",
    description: "Reads a PDF resume and shows the skills it finds, the keywords it misses and what to improve.",
    category: "Careers",
    status: "In development",
    preview: { image: launchpad, alt: "Mock-up of LaunchPad's phone app: a resume's score above the skills found in it.", kind: "Mock-up" },
    link: { label: "Backend on GitHub", href: "https://github.com/notreallyflash/LaunchPad" },
    exists: ["Backend code, public on GitHub.", "A mock-up of the phone app."],
    missing: ["A screenshot of a working app: the picture is a design."],
  },
  {
    slug: "ecodrop",
    name: "EcoDrop",
    description: "Guides someone through preparing a used phone before they sell, donate, repair or recycle it.",
    category: "Sustainability",
    status: "Concept",
    exists: ["The idea, as described above."],
    missing: ["An application.", "A picture of an interface."],
  },
  {
    slug: "pebble",
    name: "Pebble",
    description: "Keeps your own money private, and shares only chosen wallets and expenses with your family. The backend is being built; the apps aren't yet.",
    category: "Personal and family finance",
    status: "In development",
    exists: ["A backend, being built."],
    missing: ["The apps.", "A picture of an interface."],
  },
  {
    slug: "veridian",
    name: "Veridian",
    description: "Explores how to match and check scattered clinical records without losing track of where each value came from.",
    category: "Health data",
    status: "Research",
    exists: ["The research question, as described above."],
    missing: ["An application.", "A picture of an interface."],
  },
];
