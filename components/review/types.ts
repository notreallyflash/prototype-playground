/** What a reviewer says became of a task. Nothing here is measured: it is their word. */
export type TaskStatus = "todo" | "done" | "blocked" | "na";
export type Severity = "critical" | "high" | "medium" | "low";
export type FindingKind = "observation" | "issue";

export type Task = {
  /** Stable within its plan: saved sessions refer to it. Never reuse one for a different task. */
  id: string;
  /** What to do, as one instruction. */
  instruction: string;
  /** What the prototype does when it works, from its own documentation. */
  expect: string;
};

export type Scenario = { id: string; title: string; goal: string; tasks: Task[] };

/** A prototype's test plan: written by hand from what the prototype really does. */
export type Plan = {
  /** What a reviewer must know about the prototype's own data before starting. */
  data: string;
  scenarios: Scenario[];
};

/** Something the reviewer wrote down. A person's observation, never a verified defect. */
export type Finding = {
  id: string;
  kind: FindingKind;
  /** Issues have one; observations don't. */
  severity: Severity | null;
  text: string;
  /** The task it was noted on, or null for the prototype as a whole. */
  taskId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Session = {
  id: string;
  title: string;
  /** Instants, in UTC. */
  startedAt: string;
  finishedAt: string | null;
  /** The build of Trail the review began on. */
  build: string;
  /** Only tasks that were marked; the rest are "todo". */
  tasks: Record<string, TaskStatus>;
  findings: Finding[];
};

/** Everything kept for one prototype, under trail:review:<slug>. */
export type Store = { sessions: Session[] };
