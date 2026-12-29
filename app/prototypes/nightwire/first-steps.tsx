import { CheckIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { KitButton } from "@/components/nightwire/kit-button";
import { Tip } from "@/components/nightwire/tip";
import { WeekKey } from "@/components/nightwire/week-strip";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { STEPS } from "./guide.mjs";
import type { Step } from "./guide.mjs";

type FirstStepsProps = { tried: Step[]; samples: number; onExample: () => void; onClear: () => void; onClose: () => void };

/** Three things to try on the sample tasks. Each ticks itself off when it is done for real. */
export function FirstSteps({ tried, samples, onExample, onClear, onClose }: FirstStepsProps) {
  const finished = tried.length === STEPS.length;
  const text: Record<Step, ReactNode> = {
    add: (
      <>
        <b>Type a task in one line.</b> End with a day, add !high or #project.{" "}
        <button
          type="button"
          onClick={onExample}
          className="-my-2.5 inline-flex min-h-11 items-center rounded-lg font-bold underline underline-offset-4 hover:decoration-2 active:decoration-2"
        >
          Fill in an example
        </button>
      </>
    ),
    day: (
      <>
        <b>Press a day in the week</b> to see only its tasks. Each block is a task.
        <WeekKey className="mt-1 lg:hidden" />
      </>
    ),
    move: (
      <>
        <b>Move a task to another day</b> with its calendar button<span className="hidden lg:pointer-fine:inline">, or drag it onto the week</span>.
      </>
    ),
  };
  return (
    <section aria-labelledby="nightwire-first-steps" style={{ viewTransitionName: "nightwire-samples" }} className="flex flex-col gap-3 border-y py-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="nightwire-first-steps" className="text-lg font-bold">{finished ? "That’s all there is to it" : "Three things to try"}</h2>
        <Tip label="Hide the guide">
          <Button variant="ghost" size="icon" className="-my-2 -mr-2 size-11" aria-label="Hide the guide" onClick={onClose}>
            <XIcon aria-hidden />
          </Button>
        </Tip>
      </div>
      <ol className="flex flex-col gap-3 text-base leading-snug">
        {STEPS.map((step, index) => {
          const done = tried.includes(step);
          return (
            <li key={step} className="flex gap-3">
              {/* A number, not an empty box: that would look like a task to tick. */}
              <span aria-hidden className="annotation grid h-5.5 w-4 shrink-0 place-items-center text-muted-foreground">
                {done ? <CheckIcon strokeWidth={3} className="size-4 text-signal" /> : index + 1}
              </span>
              <div className={cn("min-w-0", done && "text-muted-foreground")}>
                {done && <span className="sr-only">Tried: </span>}
                {text[step]}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-sm text-muted-foreground">
        <p>{samples === 1 ? "1 task here is a sample." : `${samples} tasks here are samples.`}</p>
        {finished ? (
          <KitButton onClick={onClear}>Clear samples</KitButton>
        ) : (
          <Button variant="ghost" className="-mr-2 h-11 px-3 text-foreground" onClick={onClear}>Clear samples</Button>
        )}
      </div>
    </section>
  );
}
