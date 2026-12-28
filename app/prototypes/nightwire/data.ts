import { addDays } from "@/components/nightwire/dates.mjs";
import type { Filter, Priority, Status, Task } from "@/components/nightwire/types.mjs";

export const TASKS_KEY = "nightwire:tasks";
export const NO_FILTER: Filter = { day: null, project: null };
export const GUIDE_KEY = "nightwire:guide";
export const EXAMPLE = "Call the printer tomorrow !high #launch";
export const UNDO_MS = 8000;
/** how long quick add says what it added */
export const ADDED_MS = 6000;

type Sample = [title: string, project: string | null, priority: Priority, dueIn: number | null, status: Status, notes?: string];

/** Their words and order are how a stored one is recognised (untouchedSamples): add to the end, never reword. */
const SAMPLES: Sample[] = [
  ["Trace the packet loss on the Osaka relay", "infra", "high", 0, "doing", "Starts around 02:00 and clears by itself. Compare the relay's logs with the upstream provider's."],
  ["Rewrite the onboarding emails", "launch", "medium", 2, "doing"],
  ["Rotate the staging API keys", "security", "high", -2, "todo", "Two services still read the old key: billing and search."],
  ["Reply to the pen-test report", "security", "high", 0, "todo"],
  ["Book a room for the launch review", "launch", "low", 0, "todo"],
  ["Cut the cold start below 400 ms", "infra", "medium", 1, "todo"],
  ["Record the product walkthrough", "launch", "high", 3, "todo"],
  ["Check the backup restore on a clean machine", "infra", "medium", 3, "todo"],
  ["Send the beta invites", "launch", "medium", 3, "todo"],
  ["Review access for people who left", "security", "low", 5, "todo"],
  ["Replace the office door reader", null, "low", null, "todo"],
  ["Patch the VPN gateway", "security", "high", -1, "done"],
  ["Agree the launch date", "launch", "medium", -3, "done"],
  ["Book the dentist", "home", "medium", 4, "todo"],
  ["Plan Sunday lunch", "home", "low", 6, "todo", "Eight people, two of them vegetarian."],
];

/** The tasks shown until the first change; dated from today, so the week is never empty. */
export function sampleTasks(today: string): Task[] {
  return SAMPLES.map(([title, project, priority, dueIn, status, notes = ""], index) => ({
    id: `sample-${index + 1}`,
    title,
    notes,
    project,
    priority,
    due: dueIn === null ? null : addDays(today, dueIn),
    status,
    createdAt: `${addDays(today, -7)}T09:${String(index).padStart(2, "0")}:00.000Z`,
  }));
}
