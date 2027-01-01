"use client";

import { useState, type RefObject } from "react";
import Link from "next/link";
import { ArrowRightIcon, CopyIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BUTTON, HumanNote, PANEL, SeverityTag, StatusMark, statusLabel } from "./parts";
import { placeOf, summarize, summaryMarkdown } from "./session";
import type { Finding, Plan, Session, TaskStatus } from "./types";

type Props = {
  session: Session;
  plan: Plan;
  prototype: string;
  /** The prototype's slug, for the way to its record. */
  slug: string;
  heading: RefObject<HTMLHeadingElement | null>;
  when: (instant: string) => string;
  /** Absent when another review is under way: only one can be open. */
  onReopen?: () => void;
  onClose: () => void;
};

/**
 * A finished review, as the reviewer recorded it: counts of tasks by status,
 * what was blocked, and the findings by severity. Counts only: no score, no
 * rating, and no word about whether the prototype is good enough.
 */
export function Summary({ session, plan, prototype, slug, heading, when, onReopen, onClose }: Props) {
  const s = summarize(session, plan);
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const counts: { status: TaskStatus; n: number }[] = [
    { status: "done", n: s.done },
    { status: "blocked", n: s.blocked },
    { status: "na", n: s.na },
    { status: "todo", n: s.todo },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(summaryMarkdown(session, plan, prototype, when));
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="review-summary" className={PANEL}>
        <p className="annotation text-muted-foreground">Review summary</p>
        <h2 id="review-summary" ref={heading} tabIndex={-1} className="mt-1 font-display text-2xl leading-tight font-[650] text-balance [overflow-wrap:anywhere] outline-hidden">
          {session.title}
        </h2>
        <p className="annotation mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
          <span>Started {when(session.startedAt)}</span>
          {session.finishedAt && <span>Finished {when(session.finishedAt)}</span>}
          {session.build && <span>Build {session.build}</span>}
        </p>
        <p className="mt-4 border-t border-dashed pt-3 leading-relaxed text-pretty">
          This is a record of one review. <span className="font-medium">It does not approve the prototype for production,</span> and it is not a score.
        </p>
        <HumanNote className="mt-2" />
      </section>

      <section aria-labelledby="summary-tasks">
        <h2 id="summary-tasks" className="font-display text-xl leading-tight font-[650]">
          Tasks
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {counts.map(({ status, n }) => (
            <div key={status} data-count={status} className="rounded-2xl border bg-card p-4">
              <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                <StatusMark status={status} />
                {statusLabel(status)}
              </dt>
              <dd className="mt-1 font-display text-3xl font-[650] tabular-nums">{n}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-sm text-muted-foreground">Of {s.total} tasks in the plan.</p>
        {s.blockedTasks.length > 0 && (
          <div className={`${PANEL} mt-3`}>
            <h3 className="font-medium">Blocked tasks</h3>
            <ul className="mt-2 flex flex-col gap-2 text-sm leading-relaxed">
              {s.blockedTasks.map((task) => (
                <li key={task.id} className="flex gap-2 text-pretty">
                  <StatusMark status="blocked" className="mt-1" />
                  {task.instruction}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="summary-findings">
        <h2 id="summary-findings" className="font-display text-xl leading-tight font-[650]">
          Findings
        </h2>
        {session.findings.length === 0 ? (
          <p className={`${PANEL} mt-3 border-dashed bg-transparent text-sm text-muted-foreground`}>No findings were recorded in this review. That says nothing was written down, not that nothing is wrong.</p>
        ) : (
          <div className="mt-3 flex flex-col gap-5">
            {s.issues.map((group) => (
              <FindingGroup key={group.severity.id} title={`${group.severity.label} issues`} findings={group.findings} plan={plan} />
            ))}
            {s.observations.length > 0 && <FindingGroup title="Observations" findings={s.observations} plan={plan} />}
          </div>
        )}
      </section>

      {/* From a review to the record: by hand, through a person (C-40). */}
      <section aria-labelledby="summary-next" data-summary-next className={PANEL}>
        <h2 id="summary-next" className="font-display text-xl leading-tight font-[650]">
          From this review to the record
        </h2>
        <p className="mt-2 leading-relaxed text-pretty text-muted-foreground">
          Nothing here reaches {prototype}&apos;s record by itself. Copy the summary as Markdown and read it with the prototype&apos;s owner. What is agreed is written into the record as a dated
          entry, with the decision and its reason. A finding does not change the prototype&apos;s stage.
        </p>
        <Link
          href={`/record/${slug}`}
          className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg font-medium underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground active:decoration-foreground"
        >
          Open {prototype}&apos;s record
          <ArrowRightIcon aria-hidden className="size-4 shrink-0" />
        </Link>
      </section>

      <div className="flex flex-col gap-2 border-t pt-6 sm:flex-row sm:flex-wrap">
        <Button type="button" className={BUTTON} onClick={copy}>
          <CopyIcon aria-hidden />
          Copy as Markdown
        </Button>
        {onReopen && (
          <Button type="button" variant="outline" className={BUTTON} onClick={onReopen}>
            <RotateCcwIcon aria-hidden />
            Reopen review
          </Button>
        )}
        <Button type="button" variant="outline" className={BUTTON} onClick={onClose}>
          All reviews of {prototype}
        </Button>
        <p role="status" className="self-center text-sm text-muted-foreground">
          {copied === "yes" && "Copied."}
          {copied === "no" && "This browser didn't allow copying. Select the text on this page."}
        </p>
      </div>
    </div>
  );
}

function FindingGroup({ title, findings, plan }: { title: string; findings: Finding[]; plan: Plan }) {
  return (
    <div>
      <h3 className="flex items-baseline gap-2 font-medium">
        {title} <span className="annotation text-muted-foreground">{findings.length}</span>
      </h3>
      <ul className="mt-2 flex flex-col gap-2">
        {findings.map((finding) => (
          <li key={finding.id} data-summary-finding className="rounded-xl border bg-card p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <SeverityTag finding={finding} />
              <span className="annotation text-muted-foreground">{placeOf(finding, plan)}</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-pretty whitespace-pre-wrap [overflow-wrap:anywhere]">{finding.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
