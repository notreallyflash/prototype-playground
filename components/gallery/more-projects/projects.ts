import type { StaticImageData } from "next/image";
import launchpad from "./launchpad.webp";
import loop from "./loop.webp";

export type Project = {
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
};

/**
 * Work outside Trail, listed by hand. These are not prototypes: they have no
 * folder, entry number or page here, and the gallery's count and results leave
 * them out; a search that finds only their names says where they are. Those with
 * a picture come first.
 */
export const PROJECTS: Project[] = [
  {
    name: "Loop",
    description: "Shows which food at home to use first, and keeps a record of what was used and what was thrown away.",
    category: "Household",
    status: "Working prototype",
    preview: { image: loop, alt: "Loop's Today screen on a phone: eight items need attention, with the most urgent listed first.", kind: "Screenshot" },
  },
  {
    name: "LaunchPad",
    description: "Reads a PDF resume and shows the skills it finds, the keywords it misses and what to improve.",
    category: "Careers",
    status: "In development",
    preview: { image: launchpad, alt: "Mock-up of LaunchPad's phone app: a resume's score above the skills found in it.", kind: "Mock-up" },
    link: { label: "Backend on GitHub", href: "https://github.com/notreallyflash/LaunchPad" },
  },
  {
    name: "EcoDrop",
    description: "Guides someone through preparing a used phone before they sell, donate, repair or recycle it.",
    category: "Sustainability",
    status: "Concept",
  },
  {
    name: "Pebble",
    description: "Keeps your own money private, and shares only chosen wallets and expenses with your family. The backend is being built; the apps aren't yet.",
    category: "Personal and family finance",
    status: "In development",
  },
  {
    name: "Veridian",
    description: "Explores how to match and check scattered clinical records without losing track of where each value came from.",
    category: "Health data",
    status: "Research",
  },
];
