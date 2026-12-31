"use client";

import { useId, useState, type RefObject } from "react";
import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BUTTON, PANEL, Reveal } from "./parts";
import { SESSIONS_MAX, TITLE_MAX, summarize } from "./session";
import type { Plan, Session } from "./types";

type Props = {
  prototype: string;
  plan: Plan;
  /** Finished reviews, newest first. */
  sessions: Session[];
  heading: RefObject<HTMLHeadingElement | null>;
  today: string;
  when: (instant: string) => string;
  onStart: (title: string) => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
};

/** With no review under way: what a review is, the plan it will follow, the way to start one, and the reviews already kept. */
export function Start({ prototype, plan, sessions, heading, today, when, onStart, onOpen, onDelete }: Props) {
  const id = useId();
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const tasks = plan.scenarios.reduce((n, scenario) => n + scenario.tasks.length, 0);
  const full = sessions.length >= SESSIONS_MAX;

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="review-start" className={PANEL}>
        <h2 id="review-start" ref={heading} tabIndex={-1} className="font-display text-2xl leading-tight font-[650] outline-hidden">
          Start a review
        </h2>
        <p className="mt-2 leading-relaxed text-pretty text-muted-foreground">
          You follow {plan.scenarios.length} scenarios ({tasks} tasks) in {prototype}, mark what became of each task and write down what you see. Keep {prototype} open in another tab while you
          do.
        </p>
        {full ? (
          <p className="mt-4 text-sm font-medium">
            This browser keeps {SESSIONS_MAX} reviews of a prototype. Delete one below to start another.
          </p>
        ) : (
          <form
            noValidate
            className="mt-4 flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!title.trim()) {
                setError("Give the review a title, such as who is reviewing and why.");
                document.getElementById(`${id}-title`)?.focus();
                return;
              }
              onStart(title);
              setTitle("");
            }}
          >
            <div>
              <label htmlFor={`${id}-title`} className="mb-1.5 block text-sm font-medium">
                Review title
              </label>
              <Input
                id={`${id}-title`}
                value={title}
                maxLength={TITLE_MAX}
                placeholder={`First look at ${prototype}`}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                onChange={(event) => {
                  setTitle(event.target.value);
                  if (error) setError("");
                }}
                className="h-11"
              />
              {error && (
                <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-medium text-destructive">
                  {error}
                </p>
              )}
            </div>
            <p className="annotation text-muted-foreground">Date: {today}</p>
            <Button type="submit" className={`${BUTTON} self-start`}>
              Start review
            </Button>
          </form>
        )}
      </section>

      <section aria-labelledby="review-plan">
        <h2 id="review-plan" className="font-display text-xl leading-tight font-[650]">
          The test plan
        </h2>
        <p className="mt-1 text-sm text-pretty text-muted-foreground">Written from what {prototype} does today. It is the same for every review, and can&apos;t be edited here.</p>
        <ol className="mt-3 flex flex-col gap-2">
          {plan.scenarios.map((scenario, index) => (
            <li key={scenario.id} className="flex gap-4 rounded-xl border bg-card p-3 sm:p-4">
              <span aria-hidden className="annotation mt-1 text-muted-foreground">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0">
                <span className="block font-medium">{scenario.title}</span>
                <span className="block text-sm text-pretty text-muted-foreground">
                  {scenario.goal} {scenario.tasks.length} tasks.
                </span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm leading-relaxed text-pretty text-muted-foreground">{plan.data}</p>
      </section>

      <section aria-labelledby="review-past">
        <h2 id="review-past" className="font-display text-xl leading-tight font-[650]">
          Finished reviews
        </h2>
        {sessions.length === 0 ? (
          <p className={`${PANEL} mt-3 border-dashed bg-transparent text-sm text-muted-foreground`}>No finished reviews of {prototype} in this browser yet.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {sessions.map((session) => {
              const s = summarize(session, plan);
              return (
                <li key={session.id} data-session className="rounded-xl border bg-card p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium [overflow-wrap:anywhere]">{session.title}</p>
                      <p className="annotation mt-1 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                        <span>{when(session.finishedAt ?? session.startedAt)}</span>
                        <span>
                          {s.marked} of {s.total} tasks marked
                        </span>
                        <span>
                          {session.findings.length} {session.findings.length === 1 ? "finding" : "findings"}
                        </span>
                      </p>
                    </div>
                    <Button type="button" variant="ghost" className="-mt-1 -mr-2 size-11 shrink-0" aria-label={`Delete review: ${session.title}`} onClick={() => setDeleting(session.id)}>
                      <Trash2Icon aria-hidden />
                    </Button>
                  </div>
                  <Button type="button" variant="outline" className={`${BUTTON} mt-3`} onClick={() => onOpen(session.id)}>
                    View summary<span className="sr-only">: {session.title}</span>
                  </Button>
                  {deleting === session.id && (
                    <Reveal>
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed pt-3">
                        <p className="mr-auto text-sm">Delete this review and its findings? It can&apos;t be brought back.</p>
                        <Button type="button" variant="outline" className={BUTTON} autoFocus onClick={() => setDeleting(null)}>
                          Keep
                        </Button>
                        <Button type="button" variant="destructive" className={BUTTON} onClick={() => (setDeleting(null), onDelete(session.id))}>
                          Delete review
                        </Button>
                      </div>
                    </Reveal>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
