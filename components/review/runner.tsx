"use client";

import { useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Findings } from "./findings";
import type { Draft } from "./finding-editor";
import { BUTTON, Choices, Confirm, HumanNote, PANEL, StatusMark } from "./parts";
import { FINDINGS_MAX, STATUSES, statusOf, summarize } from "./session";
import type { Plan, Session, TaskStatus } from "./types";

type Props = {
  session: Session;
  plan: Plan;
  heading: RefObject<HTMLHeadingElement | null>;
  when: (instant: string) => string;
  onStatus: (taskId: string, status: TaskStatus) => void;
  onAdd: (taskId: string | null, draft: Draft) => void;
  onChange: (id: string, draft: Draft) => void;
  onDelete: (id: string) => void;
  onFinish: () => void;
  onDiscard: () => void;
};

/** A review under way: the plan's scenarios and tasks, a status for each, findings where they were seen, and progress. */
export function Runner({ session, plan, heading, when, onStatus, onAdd, onChange, onDelete, onFinish, onDiscard }: Props) {
  const [discarding, setDiscarding] = useState(false);
  const { total, marked, todo } = summarize(session, plan);
  const canAdd = session.findings.length < FINDINGS_MAX;

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="review-session" className={PANEL}>
        <p className="annotation text-muted-foreground">Review in progress</p>
        <h2 id="review-session" ref={heading} tabIndex={-1} className="mt-1 font-display text-2xl leading-tight font-[650] text-balance [overflow-wrap:anywhere] outline-hidden">
          {session.title}
        </h2>
        <p className="annotation mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
          <span>Started {when(session.startedAt)}</span>
          {session.build && <span>Build {session.build}</span>}
        </p>
        <div className="mt-4">
          <p id="review-progress" className="text-sm font-medium">
            {marked} of {total} tasks marked
          </p>
          <div role="progressbar" aria-labelledby="review-progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={marked} className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-foreground transition-[width] duration-300 ease-out-quart motion-reduce:transition-none" style={{ width: `${total ? (marked / total) * 100 : 0}%` }} />
          </div>
        </div>
        <p className="mt-4 border-t border-dashed pt-3 text-sm leading-relaxed text-pretty text-muted-foreground">{plan.data}</p>
      </section>

      {plan.scenarios.map((scenario, s) => (
        <section key={scenario.id} aria-labelledby={`scenario-${scenario.id}`} className="flex flex-col gap-3">
          <div>
            <p className="annotation text-muted-foreground">
              Scenario {s + 1} of {plan.scenarios.length}
            </p>
            <h2 id={`scenario-${scenario.id}`} className="mt-1 font-display text-xl leading-tight font-[650]">
              {scenario.title}
            </h2>
            <p className="mt-1 text-sm text-pretty text-muted-foreground">{scenario.goal}</p>
          </div>
          <ol className="flex flex-col gap-3">
            {scenario.tasks.map((task, t) => {
              const status = statusOf(session, task.id);
              return (
                <li key={task.id} data-task={task.id} data-status={status} className={PANEL}>
                  <p className="annotation text-muted-foreground">Task {t + 1}</p>
                  <p className="mt-1 leading-relaxed font-medium text-pretty">{task.instruction}</p>
                  <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
                    <span className="font-medium text-foreground">It should: </span>
                    {task.expect}
                  </p>
                  <div className="mt-4">
                    <Choices
                      legend={`Status of task ${t + 1}, ${scenario.title}`}
                      name={`status-${task.id}`}
                      options={STATUSES}
                      value={status}
                      onChange={(next) => onStatus(task.id, next)}
                      mark={(id) => <StatusMark status={id} />}
                    />
                  </div>
                  <Findings
                    about={`task ${t + 1}, ${scenario.title}`}
                    findings={session.findings.filter((f) => f.taskId === task.id)}
                    canAdd={canAdd}
                    onAdd={(draft) => onAdd(task.id, draft)}
                    onChange={onChange}
                    onDelete={onDelete}
                  />
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <section aria-labelledby="review-general" className="flex flex-col gap-3">
        <div>
          <h2 id="review-general" className="font-display text-xl leading-tight font-[650]">
            The prototype as a whole
          </h2>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">Anything that doesn&apos;t belong to one task.</p>
        </div>
        <div data-task="general" className={PANEL}>
          <HumanNote />
          <Findings
            about="the prototype as a whole"
            findings={session.findings.filter((f) => f.taskId === null || !plan.scenarios.some((sc) => sc.tasks.some((task) => task.id === f.taskId)))}
            canAdd={canAdd}
            onAdd={(draft) => onAdd(null, draft)}
            onChange={onChange}
            onDelete={onDelete}
          />
        </div>
      </section>

      <section aria-labelledby="review-finish" className={PANEL}>
        <h2 id="review-finish" className="font-display text-xl leading-tight font-[650]">
          Finish the review
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
          {todo > 0 ? `${todo} ${todo === 1 ? "task is" : "tasks are"} not marked yet. You can finish anyway; the summary will say so. ` : "Every task is marked. "}
          Finishing shows a summary of what you recorded. It can be reopened.
        </p>
        <Button type="button" className={`${BUTTON} mt-4`} onClick={onFinish}>
          <StatusMark status="done" />
          Finish review
        </Button>
        <div className="mt-5 border-t border-dashed pt-4">
          <p className="text-sm leading-relaxed text-pretty text-muted-foreground">Or throw this review away: its results and findings are deleted from this browser, and nothing is kept.</p>
          <Button type="button" variant="outline" data-discard className={`${BUTTON} mt-3`} onClick={() => setDiscarding(true)}>
            Discard this review
          </Button>
          {discarding && (
            <Confirm
              question={`Discard "${session.title}"? Its ${marked} marked ${marked === 1 ? "task" : "tasks"} and ${session.findings.length} ${session.findings.length === 1 ? "finding" : "findings"} can't be brought back.`}
              keep="Keep reviewing"
              confirm="Discard review"
              onKeep={() => {
                setDiscarding(false);
                document.querySelector<HTMLElement>("[data-discard]")?.focus();
              }}
              onConfirm={onDiscard}
            />
          )}
        </div>
      </section>
    </div>
  );
}
