import type { Finding, FindingKind, Plan, Session, Severity, Store, TaskStatus } from "./types";

// Review sessions as plain data: making, cleaning and counting them. No React
// and no DOM, except the browser's random numbers for ids.

export const STATUSES: { id: TaskStatus; label: string }[] = [
  { id: "todo", label: "Not started" },
  { id: "done", label: "Completed" },
  { id: "blocked", label: "Blocked" },
  { id: "na", label: "Not applicable" },
];

/** Most serious first. `rank` is how many of the four bars are filled. */
export const SEVERITIES: { id: Severity; label: string; rank: number; meaning: string }[] = [
  { id: "critical", label: "Critical", rank: 4, meaning: "The task can't be finished." },
  { id: "high", label: "High", rank: 3, meaning: "The task is finished only with real difficulty." },
  { id: "medium", label: "Medium", rank: 2, meaning: "It slows the task or causes a mistake." },
  { id: "low", label: "Low", rank: 1, meaning: "A small irritation." },
];

export const KINDS: { id: FindingKind; label: string }[] = [
  { id: "observation", label: "Observation" },
  { id: "issue", label: "Issue" },
];

export const EMPTY: Store = { sessions: [] };
export const TITLE_MAX = 80;
export const TEXT_MAX = 2000;
/** Per prototype. Older finished sessions must be deleted to start another. */
export const SESSIONS_MAX = 20;
export const FINDINGS_MAX = 200;

/** Works on plain-HTTP addresses too, where crypto.randomUUID is missing. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const isText = (v: unknown): v is string => typeof v === "string";
const isInstant = (v: unknown): v is string => isText(v) && !Number.isNaN(Date.parse(v));
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(list: { id: T }[], v: unknown): v is T => list.some((item) => item.id === v);

function cleanFinding(v: unknown): Finding | null {
  if (!isRecord(v) || !isText(v.id) || !isText(v.text) || !v.text.trim() || !oneOf(KINDS, v.kind) || !isInstant(v.createdAt)) return null;
  // An issue always has a severity and an observation never does, whatever was stored.
  const severity = v.kind === "issue" ? (oneOf(SEVERITIES, v.severity) ? v.severity : "medium") : null;
  return {
    id: v.id,
    kind: v.kind,
    severity,
    text: v.text.slice(0, TEXT_MAX),
    taskId: isText(v.taskId) ? v.taskId : null,
    createdAt: v.createdAt,
    updatedAt: isInstant(v.updatedAt) ? v.updatedAt : v.createdAt,
  };
}

function cleanSession(v: unknown): Session | null {
  if (!isRecord(v) || !isText(v.id) || !isText(v.title) || !v.title.trim() || !isInstant(v.startedAt)) return null;
  const tasks: Record<string, TaskStatus> = {};
  if (isRecord(v.tasks)) for (const [id, status] of Object.entries(v.tasks)) if (oneOf(STATUSES, status) && status !== "todo") tasks[id] = status;
  const seen = new Set<string>();
  const findings = (Array.isArray(v.findings) ? v.findings : [])
    .map(cleanFinding)
    .filter((f): f is Finding => f !== null && !seen.has(f.id) && Boolean(seen.add(f.id)))
    .slice(0, FINDINGS_MAX);
  return {
    id: v.id,
    title: v.title.slice(0, TITLE_MAX),
    startedAt: v.startedAt,
    finishedAt: isInstant(v.finishedAt) ? v.finishedAt : null,
    build: isText(v.build) ? v.build.slice(0, 64) : "",
    tasks,
    findings,
  };
}

/**
 * Whatever the browser holds, stale or damaged, as a valid store. A session
 * that can't be read is dropped. Only one may be unfinished: the newest stays
 * open and older ones are left as they are but treated as finished when it began.
 */
export function sanitizeStore(stored: unknown): Store {
  if (!isRecord(stored) || !Array.isArray(stored.sessions)) return EMPTY;
  const seen = new Set<string>();
  const sessions = stored.sessions
    .map(cleanSession)
    .filter((s): s is Session => s !== null && !seen.has(s.id) && Boolean(seen.add(s.id)))
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .slice(0, SESSIONS_MAX);
  let open = false;
  return {
    sessions: sessions.map((s) => {
      if (s.finishedAt !== null) return s;
      if (!open) return (open = true), s;
      return { ...s, finishedAt: s.startedAt };
    }),
  };
}

export function startSession(title: string, build: string, now: number): Session {
  return { id: newId(), title: title.trim().slice(0, TITLE_MAX), startedAt: new Date(now).toISOString(), finishedAt: null, build, tasks: {}, findings: [] };
}

export const statusOf = (session: Session, taskId: string): TaskStatus => session.tasks[taskId] ?? "todo";

/** What the reviewer recorded, counted. Counts only: no score, and no verdict. */
export function summarize(session: Session, plan: Plan) {
  const tasks = plan.scenarios.flatMap((scenario) => scenario.tasks);
  const count = (status: TaskStatus) => tasks.filter((task) => statusOf(session, task.id) === status).length;
  const issues = session.findings.filter((f) => f.kind === "issue");
  return {
    total: tasks.length,
    marked: tasks.length - count("todo"),
    done: count("done"),
    blocked: count("blocked"),
    na: count("na"),
    todo: count("todo"),
    blockedTasks: tasks.filter((task) => statusOf(session, task.id) === "blocked"),
    issues: SEVERITIES.map((severity) => ({ severity, findings: issues.filter((f) => f.severity === severity.id) })).filter((group) => group.findings.length > 0),
    issueCount: issues.length,
    observations: session.findings.filter((f) => f.kind === "observation"),
  };
}

/** Where a finding was noted, in words: its scenario and task, or the prototype as a whole. */
export function placeOf(finding: Finding, plan: Plan): string {
  for (const scenario of plan.scenarios) {
    const index = scenario.tasks.findIndex((task) => task.id === finding.taskId);
    if (index >= 0) return `${scenario.title}, task ${index + 1}`;
  }
  return "The prototype as a whole";
}

/** A line a person typed, shown by Markdown as they typed it: nothing in it starts a list, a heading, a table or a tag. */
const plain = (line: string) =>
  line
    .trim()
    .replace(/([\\`*_|<>#[\]~])/g, "\\$1")
    .replace(/^(\d+)([.)])/, "$1\\$2")
    .replace(/^([-+])/, "\\$1");
/** One line: a title, a task. */
const inline = (text: string) => plain(text.replace(/\s*\n\s*/g, " "));
/**
 * A note of several lines, inside a list item: each line stays a line (a
 * hard break), and the later ones are indented to stay in the item. Empty
 * lines go, as one would end the list.
 */
const note = (text: string, indent: string) =>
  text
    .split("\n")
    .map(plain)
    .filter(Boolean)
    .join("\\\n" + indent);
const label = (status: TaskStatus) => STATUSES.find((s) => s.id === status)?.label ?? "";

/**
 * The summary as Markdown, to paste into a document or an issue: the review's
 * title and dates, the result of every task under its scenario with the
 * findings noted on it, the findings by severity, and what the record is not.
 */
export function summaryMarkdown(session: Session, plan: Plan, prototype: string, when: (instant: string) => string): string {
  const s = summarize(session, plan);
  const known = new Set(plan.scenarios.flatMap((scenario) => scenario.tasks.map((task) => task.id)));
  const tag = (f: Finding) => (f.kind === "issue" ? `Issue, ${SEVERITIES.find((x) => x.id === f.severity)?.label ?? "Medium"}` : "Observation");
  const lines = [
    "# " + inline(session.title),
    "",
    "- **Prototype:** " + inline(prototype),
    "- **Started:** " + when(session.startedAt),
    "- **Finished:** " + (session.finishedAt ? when(session.finishedAt) : "not finished"),
    ...(session.build ? ["- **Build:** " + inline(session.build)] : []),
    "",
    "## Task results",
    "",
    "- **Completed:** " + s.done,
    "- **Blocked:** " + s.blocked,
    "- **Not applicable:** " + s.na,
    "- **Not started:** " + s.todo,
    "- **In the plan:** " + s.total,
  ];
  for (const scenario of plan.scenarios) {
    lines.push("", "### " + inline(scenario.title), "");
    scenario.tasks.forEach((task, index) => {
      lines.push(index + 1 + ". **" + label(statusOf(session, task.id)) + ":** " + inline(task.instruction));
      for (const f of session.findings.filter((x) => x.taskId === task.id)) lines.push("   - " + tag(f) + ": " + note(f.text, "     "));
    });
  }
  lines.push("", "## Findings", "");
  if (session.findings.length === 0) lines.push("None were recorded. That says nothing was written down, not that nothing is wrong.");
  const placed = (f: Finding) => "- " + note(f.text, "  ") + " (" + inline(placeOf(f, plan)) + ")";
  for (const group of s.issues) lines.push("### " + group.severity.label + " issues", "", ...group.findings.map(placed), "");
  if (s.observations.length > 0) lines.push("### Observations", "", ...s.observations.map(placed), "");
  const general = session.findings.filter((f) => f.taskId === null || !known.has(f.taskId));
  if (general.length > 0) lines.push("### On the prototype as a whole", "", ...general.map((f) => "- " + tag(f) + ": " + note(f.text, "  ")), "");
  if (lines.at(-1) !== "") lines.push("");
  lines.push(
    "## What this record is",
    "",
    "> These are one reviewer's observations. They were not verified automatically, and they are not confirmed defects.",
    "> A finished review does not approve the prototype for production, and nothing here is a score.",
  );
  return lines.join("\n") + "\n";
}
