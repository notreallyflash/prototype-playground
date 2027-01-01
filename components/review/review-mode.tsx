"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  useIsSaved,
  usePersistentState,
} from "@/components/control-panel/use-persistent-state";
import { region } from "@/lib/region.mjs";
import type { Draft } from "./finding-editor";
import { Runner } from "./runner";
import { EMPTY, newId, sanitizeStore, startSession } from "./session";
import { Start } from "./start";
import { Summary } from "./summary";
import type { Plan, Session } from "./types";

const never = () => () => {};
const DAY = { day: "numeric", month: "short", year: "numeric" } as const;
/** An instant in Kuwait's day and clock: "31 Dec 2026, 14:05". */
const when = (instant: string) =>
  `${region.formatInstant(instant, DAY)}, ${region.formatTime(instant)}`;

/**
 * Review Mode for one prototype (C-38): start a review, work through the
 * plan, finish, read the summary. Everything is kept in this browser under
 * trail:review:<slug>, apart from the prototype's own data, which a review
 * never reads or writes. Nothing is sent anywhere.
 */
export function ReviewMode({
  slug,
  prototype,
  plan,
  build,
  today,
}: {
  slug: string;
  prototype: string;
  plan: Plan;
  build: string;
  today: string;
}) {
  const key = `review:${slug}`;
  const [store, setStore] = usePersistentState(
    key,
    EMPTY,
    sanitizeStore,
  );
  const saved = useIsSaved(key);
  // False on the server and while hydrating, when the browser's storage can't
  // be read yet; true in the same pass that reads it. Until then the page
  // shows neither the start screen nor a review: showing the start screen
  // first made a short page, and the browser, putting the page back where it
  // had been scrolled to, stopped short.
  const loaded = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  /** A finished review whose summary is open. */
  const [viewing, setViewing] = useState<string | null>(null);

  const active =
    store.sessions.find((session) => session.finishedAt === null) ?? null;
  const viewed =
    store.sessions.find(
      (session) => session.id === viewing && session.finishedAt !== null,
    ) ?? null;

  // A new screen starts at its heading, for the keyboard and for screen
  // readers, but only when a press here asked for that screen: `go` says so.
  // A stored review appearing after the page loads, or one changed in another
  // tab (a storage event), moves neither focus nor the page.
  const heading = useRef<HTMLHeadingElement>(null);
  const [arrive, setArrive] = useState(0);
  const go = () => setArrive((n) => n + 1);
  // A request is spent once: an effect run twice (React's Strict Mode), or a
  // render for any other reason, does not move focus again.
  const arrived = useRef(0);
  useEffect(() => {
    if (arrive === arrived.current) return;
    arrived.current = arrive;
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "start" });
  }, [arrive]);

  const update = (id: string, change: (session: Session) => Session) =>
    setStore({
      sessions: store.sessions.map((session) =>
        session.id === id ? change(session) : session,
      ),
    });
  const remove = (id: string) =>
    setStore({
      sessions: store.sessions.filter((session) => session.id !== id),
    });
  const now = () => new Date().toISOString();
  const fields = (draft: Draft) => ({
    kind: draft.kind,
    severity: draft.kind === "issue" ? draft.severity : null,
    text: draft.text,
  });

  return (
    // No scroll anchoring in here: when a stored review replaces the start screen
    // just after the page loads, the browser would otherwise follow the section
    // below it down the page.
    <div className="mt-8 flex flex-col gap-6 [overflow-anchor:none]">
      {!saved && (
        <p
          role="alert"
          className="rounded-xl border border-destructive bg-card p-3 text-sm font-medium text-pretty sm:p-4"
        >
          This browser refused to save the review. It is kept in this tab only,
          and will be lost when the tab closes.
        </p>
      )}
      {!loaded ? (
        <div data-review-loading className="min-h-[400vh]" />
      ) : viewed ? (
        <Summary
          session={viewed}
          plan={plan}
          prototype={prototype}
          slug={slug}
          heading={heading}
          when={when}
          onClose={() => (setViewing(null), go())}
          onReopen={
            active
              ? undefined
              : () => (
                  update(viewed.id, (s) => ({ ...s, finishedAt: null })),
                  setViewing(null),
                  go()
                )
          }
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
          onAdd={(taskId, draft) =>
            update(active.id, (s) => ({
              ...s,
              findings: [
                ...s.findings,
                {
                  id: newId(),
                  taskId,
                  createdAt: now(),
                  updatedAt: now(),
                  ...fields(draft),
                },
              ],
            }))
          }
          onChange={(id, draft) =>
            update(active.id, (s) => ({
              ...s,
              findings: s.findings.map((f) =>
                f.id === id ? { ...f, ...fields(draft), updatedAt: now() } : f,
              ),
            }))
          }
          onDelete={(id) =>
            update(active.id, (s) => ({
              ...s,
              findings: s.findings.filter((f) => f.id !== id),
            }))
          }
          onFinish={() => (
            update(active.id, (s) => ({ ...s, finishedAt: now() })),
            setViewing(active.id),
            go()
          )}
          onDiscard={() => (remove(active.id), go())}
        />
      ) : (
        <Start
          prototype={prototype}
          plan={plan}
          sessions={store.sessions}
          heading={heading}
          today={today}
          when={when}
          onStart={(title) => (
            setStore({
              sessions: [
                startSession(title, build, Date.now()),
                ...store.sessions,
              ],
            }),
            go()
          )}
          onOpen={(id) => (setViewing(id), go())}
          onDelete={(id) => (remove(id), go())}
        />
      )}
    </div>
  );
}
