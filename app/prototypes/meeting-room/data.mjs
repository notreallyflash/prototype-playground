/** @import { Room } from "./types" */

// Everything here is invented for the demo: no real people, meetings or bookings.

export const SLOT_MINUTES = 30;
/** Office hours, Kuwait time, on working days: Sunday (0) to Thursday (4). */
export const OPEN = "08:00";
export const CLOSE = "18:00";
export const WORKING_DAYS = [0, 1, 2, 3, 4];

export const VISITOR = "Layla Haddad";

/** Atrium's four rooms, by name. @type {Room[]} */
export const ROOMS = [
  {
    id: "classroom",
    name: "Classroom",
    capacity: 20,
    description: "Rows of desks facing the screen, for training sessions and all-team briefings.",
    amenities: ["display", "speakerphone", "wheelchair_access", "whiteboard"],
  },
  {
    id: "focus-room",
    name: "Focus Room",
    capacity: 4,
    description: "Small room for quick stand-ups and one-to-one conversations.",
    amenities: ["display", "whiteboard"],
  },
  {
    id: "meeting-room",
    name: "Meeting Room",
    capacity: 10,
    description: "Large meeting table for leadership reviews and client meetings.",
    amenities: ["display", "speakerphone", "video_conferencing", "wheelchair_access"],
  },
  {
    id: "workspace",
    name: "Workspace",
    capacity: 6,
    description: "Flexible room for team workshops and brainstorming.",
    amenities: ["display", "video_conferencing", "whiteboard"],
  },
];

/**
 * A working week, repeated around today: weekday → [room, start, end, title, who].
 * `who` is a colleague's name, or, for the visitor's own, what only they can see.
 * @typedef {{ attendees?: number, description?: string, cancelled?: boolean }} Mine
 * @type {Record<number, [string, string, string, string, string | Mine][]>}
 */
export const WEEK = {
  0: [
    ["classroom", "10:00", "12:00", "New starter induction", "Yousef Rahman"],
    ["focus-room", "09:00", "09:30", "Support stand-up", "Maha Saleh"],
    ["focus-room", "13:30", "14:30", "Interview: analyst", "Dana Mansour"],
    ["meeting-room", "09:00", "10:00", "Weekly team sync", { attendees: 8, description: "Plan the week and agree who covers what." }],
    ["meeting-room", "11:00", "12:30", "Supplier review", "Omar Nasser"],
    ["workspace", "14:00", "16:00", "Process mapping workshop", "Sara Khalil"],
  ],
  1: [
    ["classroom", "13:00", "15:00", "Safety training", "Yousef Rahman"],
    ["focus-room", "09:00", "09:30", "Support stand-up", "Maha Saleh"],
    ["focus-room", "11:00", "11:30", "One-to-one with Omar", { attendees: 2 }],
    ["meeting-room", "10:00", "11:30", "Budget review", "Dana Mansour"],
    ["meeting-room", "14:00", "15:00", "Client call: renewals", "Omar Nasser"],
    ["workspace", "10:30", "12:00", "Design critique", "Sara Khalil"],
    ["workspace", "15:00", "16:00", "Retrospective", { attendees: 5, cancelled: true }],
  ],
  2: [
    ["classroom", "09:30", "11:30", "Customer onboarding", "Omar Nasser"],
    ["focus-room", "09:00", "09:30", "Support stand-up", "Maha Saleh"],
    ["focus-room", "14:00", "15:00", "Interview: coordinator", "Dana Mansour"],
    ["meeting-room", "10:00", "11:00", "Leadership meeting", "Yousef Rahman"],
    ["meeting-room", "13:00", "14:30", "Project planning", { attendees: 6, description: "Confirm the milestones and the open risks." }],
    ["workspace", "11:00", "13:00", "Data clean-up session", "Sara Khalil"],
    ["workspace", "15:30", "17:00", "Prototype testing", "Maha Saleh"],
  ],
  3: [
    ["classroom", "13:00", "15:00", "Training session", "Yousef Rahman"],
    ["focus-room", "09:00", "09:30", "Support stand-up", "Maha Saleh"],
    ["focus-room", "15:00", "16:00", "Quarterly check-in", "Dana Mansour"],
    ["meeting-room", "09:30", "11:00", "Vendor presentation", "Omar Nasser"],
    ["meeting-room", "14:00", "15:30", "Operations review", "Sara Khalil"],
    ["workspace", "10:30", "11:30", "Roadmap workshop", { attendees: 5, description: "Bring the shortlist from last week." }],
  ],
  4: [
    ["classroom", "10:00", "11:00", "Company briefing", "Yousef Rahman"],
    ["focus-room", "09:00", "09:30", "Support stand-up", "Maha Saleh"],
    ["focus-room", "13:00", "14:00", "Mentoring", "Omar Nasser"],
    ["meeting-room", "11:00", "12:30", "Client meeting", "Dana Mansour"],
    ["meeting-room", "15:00", "16:00", "Week wrap-up", { attendees: 7, description: "What went well, and what carries over." }],
    ["workspace", "09:30", "11:30", "Brainstorm: spring campaign", "Sara Khalil"],
    ["workspace", "14:00", "15:00", "Release checklist", "Maha Saleh"],
  ],
};
