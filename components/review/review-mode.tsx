"use client";

import { useEffect, useRef, useState } from "react";
import { useIsSaved, usePersistentState } from "@/components/control-panel/use-persistent-state";
import { region } from "@/lib/region.mjs";
import type { Draft } from "./finding-editor";
import { Runner } from "./runner";
import { EMPTY, newId, sanitizeStore, startSession } from "./session";
import { Start } from "./start";
import { Summary } from "./summary";
import type { Plan, Session } from "./types";

const DAY = { day: "numeric", month: "short", year: "numeric" } as const;
/** An instant in Kuwait's day and clock: "31 Dec 2026, 14:05". */
const when = (instant: string) => `${region.formatInstant(instant, DAY)}, ${region.formatTime(instant)}`;

/**
 * Review Mode for one prototype (C-38): start a review, work through the
 * plan, finish, read the summary. Everything is kept in this browser under
 * trail:review:<slug>, apart from the prototype's own data, which a review
 * never reads or writes. Nothing is sent anywhere.
 */
export function ReviewMode({ slug, prototype, plan, build, today }: { slug: string; prototype: string; plan: Plan; build: string; today: string }) {
  const key = `review:${slug}`;
  const [store, setStore] = usePersistentState(key, EMPTY, sanitizeStore);
  const saved = useIsSaved(key);
  /** A finished review whose summary is open. */
  const [viewing, setViewing] = useState<string | null>(null);

  const active = store.sessions.find((session) => session.finishedAt === null) ?? null;
  const viewed = store.sessions.find((session) => session.id === viewing && session.finishedAt !== null) ?? null;
  const screen = viewed ? `summary:${viewed.id}` : active ? `run:${active.id}` : "start";

  // Each screen starts at its heading, for the keyboard and for screen readers. Not on arrival.
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "start" });
  }, [screen]);

  const update = (id: string, change: (session: Session) => Session) => setStore({ sessions: store.sessions.map((session) => (session.id === id ? change(session) : session)) });
  const now = () => new Date().toISOString();
  const fields = (draft: Draft) => ({ kind: draft.kind, severity: draft.kind === "issue" ? draft.severity : null, text: draft.text });

  return (
    <div className="mt-8 flex flex-col gap-6">
      {!saved && (
        <p role="alert" className="rounded-xl border border-destructive bg-card p-3 text-sm font-medium text-pretty sm:p-4">
          This browser refused to save the review. It is kept in this tab only, and will be lost when the tab closes.
        </p>
      )}
      {viewed ? (
        <Summary
          session={viewed}
          plan={plan}
          prototype={prototype}
          heading={heading}
          when={when}
          onClose={() => setViewing(null)}
          onReopen={active ? undefined : () => (update(viewed.id, (s) => ({ ...s, finishedAt: null })), setViewing(null))}
        />
      ) : active ? (
        <Runner
          session={active}
          plan={plan}
          heading={heading}
          when={when}
          onStatus={(taskId, status) =>
            update(active.id, (s) => {
              const tasks = { ...s.tasks, [taskId]: status };
              if (status === "todo") delete tasks[taskId];
              return { ...s, tasks };
            })
          }
          onAdd={(taskId, draft) => update(active.id, (s) => ({ ...s, findings: [...s.findings, { id: newId(), taskId, createdAt: now(), updatedAt: now(), ...fields(draft) }] }))}
          onChange={(id, draft) => update(active.id, (s) => ({ ...s, findings: s.findings.map((f) => (f.id === id ? { ...f, ...fields(draft), updatedAt: now() } : f)) }))}
          onDelete={(id) => update(active.id, (s) => ({ ...s, findings: s.findings.filter((f) => f.id !== id) }))}
          onFinish={() => (update(active.id, (s) => ({ ...s, finishedAt: now() })), setViewing(active.id))}
        />
      ) : (
        <Start
          prototype={prototype}
          plan={plan}
          sessions={store.sessions}
          heading={heading}
          today={today}
          when={when}
          onStart={(title) => setStore({ sessions: [startSession(title, build, Date.now()), ...store.sessions] })}
          onOpen={setViewing}
          onDelete={(id) => setStore({ sessions: store.sessions.filter((session) => session.id !== id) })}
        />
      )}
    </div>
  );
}
