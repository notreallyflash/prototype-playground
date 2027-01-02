import type { StaticImageData } from "next/image";
import { STAGES as LIFECYCLE, STAGE_MEANING, type Stage } from "@/lib/lifecycle.mjs";
import launchpad from "./launchpad.webp";
import loop from "./loop.webp";

/** More from a project's own documents, in its own words: a numbered journey, a list, or pairs such as work and its state. */
export type Extra = { title: string; intro?: string } & ({ steps: string[] } | { items: string[] } | { columns: [string, string]; rows: [string, string][] });

export type Project = {
  /** Its address here: /projects/<slug>. */
  slug: string;
  name: string;
  /** One sentence: what it does for someone. Only what the project's own README or design supports. */
  description: string;
  category: string;
  /** Where it really is today, from the project's own documents. */
  status: Exclude<Stage, "Deployed"> | "Paused";
  /** A picture that already existed. `kind` says on the card what it is; `note` says on its page what must not be read into it. */
  preview?: { image: StaticImageData; alt: string; kind: "Screenshot" | "Mock-up"; note?: string };
  /** Only an address that anyone can open. Private repositories are left out. */
  link?: { label: string; href: string };
  /** On its page, below the description: what kind of project it is, from its own documents. */
  about: string;
  /** What exists today, from the project's own documents (C-36). */
  exists: string[];
  /** What is not built yet, said as plainly. */
  missing: string[];
  extras?: Extra[];
};

/** The stages every page shows, in order, with the project's own marked. None of these projects is deployed. */
export const STAGE_STRIP = LIFECYCLE;

/**
 * What each status means: Trail's one lifecycle (lib/lifecycle.mjs), the same
 * words a prototype's record uses. "Paused" is not a stage: it says work on a
 * project has stopped, wherever it had reached. No project is paused today.
 */
export const STAGES: Record<Project["status"], string> = {
  ...STAGE_MEANING,
  Paused: "Work on it has stopped for now.",
};

/** On every page: where its facts come from. */
export const SOURCE = "Based on the project's own documentation reviewed 31 December 2026.";

/** The project at /projects/<slug>, or nothing: the page looks a slug up here and never uses it otherwise. */
export const findProject = (slug: string) => PROJECTS.find((project) => project.slug === slug);

/**
 * Work outside Trail, listed by hand. These are not prototypes: they have no
 * folder, entry number or page here, and the gallery's count and results leave
 * them out; a search that finds only their names says where they are. Those with
 * a picture come first. Each has a page that describes it (C-36); none runs here.
 * Every fact comes from the project's own documents; where one gives the words
 * (EcoDrop's journey, routes and status), they are copied, not rewritten.
 */
export const PROJECTS: Project[] = [
  {
    slug: "loop",
    name: "Loop",
    description: "Shows which food at home to use first, and keeps a record of what was used and what was thrown away.",
    category: "Household",
    status: "Working prototype",
    preview: { image: loop, alt: "Loop's Today screen on a phone: eight items need attention, with the most urgent listed first.", kind: "Screenshot" },
    about: "A household inventory and expiry tracker, built with React and Supabase.",
    exists: [
      "A feature-complete MVP with eight screens: Today, Inventory, Add and edit item, Item details, Shopping list, Reminders, Insights and Account.",
      "Sign-in with email and password, with each household's data kept apart from every other's.",
      "Three date types that are never merged: use by, best before and expiry date.",
      "Prices in Kuwaiti dinars, with three decimals.",
      "Unit tests, database-access tests and end-to-end tests.",
    ],
    missing: ["A deployment: it runs locally only.", "Sharing a household between people: it is not part of the MVP."],
  },
  {
    slug: "launchpad",
    name: "LaunchPad",
    description: "Reads a PDF resume and shows the skills it finds, the keywords it misses and what to improve.",
    category: "Careers",
    status: "In development",
    preview: {
      image: launchpad,
      alt: "Mock-up of LaunchPad's phone app: a resume's score above the skills found in it.",
      kind: "Mock-up",
      note: "The 28% in the picture is part of the design. It is not the result of a real resume.",
    },
    link: { label: "Backend on GitHub", href: "https://github.com/notreallyflash/LaunchPad" },
    about: "A resume review and career-preparation prototype: a Python backend, and an Android client written in Kotlin. The public repository contains the backend only.",
    exists: [
      "PDF upload and text extraction.",
      "Sector estimation from keyword lists, for Developer, Marketing and Finance roles.",
      "Resume feedback: matched skills, missing keywords, a score and a short suggestion.",
      "Interview-preparation and cover-letter endpoints. They return templates.",
      "A separate ESCO skill recognizer. It is not connected to the backend.",
    ],
    missing: [
      "The Android client in the public repository: its Kotlin source exists but is not published, and it has not been built or run for this page.",
      "Saving anything to a database from the backend.",
      "Interview or cover-letter content written by an AI model: those endpoints return templates.",
      "A connection between the skill recognizer and the backend.",
    ],
    extras: [{ title: "How to read the score", items: ["The resume score is a simple keyword-based heuristic. It is not a validated ATS score."] }],
  },
  {
    slug: "ecodrop",
    name: "EcoDrop",
    description: "Guides someone through preparing a used phone before they sell, donate, repair or recycle it.",
    category: "Sustainability",
    status: "Concept",
    about:
      "A concept for preparing a used phone and handing it over, whether it is sold, traded in, donated, repaired or recycled. It began as a college project, an e-waste pickup app, and changed direction after desk research.",
    exists: [
      "Desk research: the main research is done, with some questions open.",
      "Product decisions: the scope of the first version is decided, with some design questions open.",
      "A clickable design prototype of five handover routes, for iPhone and Android. It is not yet accepted as finished.",
    ],
    missing: [
      "Application code: there is no app to install.",
      "Testing by hand, and research with real users. Neither has started.",
      "A chosen technology, launch market or business model.",
      "A final name: \"EcoDrop\" is provisional.",
    ],
    extras: [
      {
        title: "How the journey works",
        steps: [
          "Describe the phone and answer a few safety questions, such as whether the battery is swollen.",
          "Choose a route, or ask for help deciding.",
          "Prepare it with the steps for that route.",
          "Hand it over and keep a record that shows who each item came from.",
        ],
      },
      {
        title: "Where a phone can go",
        intro: "There are four routes. \"Sell or trade in\" splits in two, which makes five variants.",
        columns: ["Route", "What the design focuses on"],
        rows: [
          ["Private sale", "Preparing the phone, choosing when to erase it, and an optional link for the buyer's notes"],
          ["Trade-in programme", "Following the programme's own instructions first"],
          ["Donation", "The programme's instructions, and always removing the account and lock"],
          ["Repair", "Not erasing before diagnosis, and what to ask before sharing a passcode"],
          ["Recycling", "Battery safety first, and why removing an account doesn't erase data"],
        ],
      },
      {
        title: "Current status",
        intro: "EcoDrop is in Stage 1, concept design. The prototype is not yet accepted as finished.",
        columns: ["Work", "State"],
        rows: [
          ["Desk research", "Main research done, some questions open"],
          ["Product decisions", "Scope of the first version decided, some design questions open"],
          ["Clickable prototype", "Built, with known issues still open"],
          ["Scripted and automated checks", "Passed for the parts tested"],
          ["Testing by hand", "Not started"],
          ["Latest round of design changes", "Built in the prototype, waiting to be tested by hand"],
          ["Final design review", "Not started"],
          ["Research with real users", "Not started"],
        ],
      },
    ],
  },
  {
    slug: "pebble",
    name: "Pebble",
    description: "Keeps your own money private, and shares only chosen wallets and expenses with your family. The backend is being built; the apps aren't yet.",
    category: "Personal and family finance",
    status: "In development",
    about:
      "A personal and family finance platform. Each person has a private space and can join family spaces, sharing only chosen wallets and expenses. Android is planned as the full app, with a web companion.",
    exists: [
      "A product definition, personas and user journeys.",
      "Low-fidelity flows, approved.",
      "One round of user research: a questionnaire with 10 responses, mostly from students. Slow entry was the main barrier to tracking.",
      "Backend foundations: a local database stack, a backend skeleton, sign-in and sessions.",
      "Work on spaces and wallets, committed on 30 December 2026.",
    ],
    missing: ["An Android app.", "A hosted service.", "Finished application tables: they are partly in progress.", "Registration and password reset: they await review."],
  },
  {
    slug: "veridian",
    name: "Veridian",
    description: "Explores how to match and check scattered clinical records without losing track of where each value came from.",
    category: "Health data",
    status: "Research",
    about:
      "A research project on extracting, matching and standardising scattered clinical records, keeping the source of each value, with human review for uncertain cases.",
    exists: ["A research question, a specification and a research protocol.", "Architecture and database-design documents.", "A repository foundation, in one commit."],
    missing: ["Any application capability: none has been implemented."],
    extras: [
      {
        title: "Safety principles",
        items: [
          "Synthetic data only, during initial development and evaluation.",
          "Never silently invent missing clinical information.",
          "Do not automatically merge uncertain patient identities.",
          "Not for diagnosis or clinical decision-making.",
        ],
      },
      {
        title: "What it is not",
        items: ["Veridian is a research and engineering project. It is not an electronic health record system, hospital management system, diagnostic tool or certified medical device."],
      },
    ],
  },
];
