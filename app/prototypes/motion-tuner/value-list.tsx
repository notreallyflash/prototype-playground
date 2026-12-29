"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { valuesFor } from "./snippets.mjs";
import type { MotionSettings } from "./types";
import { useCopy } from "./use-copy";

/** The easing, the duration and the two together, each with its own Copy. */
export function ValueList({ settings }: { settings: MotionSettings }) {
  return (
    <ul aria-label="Values" className="shrink-0 divide-y rounded-lg border bg-card">
      {valuesFor(settings).map((value) => (
        <Value key={value.name} {...value} />
      ))}
    </ul>
  );
}

function Value({ name, what, code }: { name: string; what: string; code: string }) {
  const [result, copy] = useCopy(code);
  return (
    <li className="flex items-center gap-2 py-1.5 pr-1 pl-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">{name}</span> {what}
        </p>
        <code data-value={name} className="annotation block wrap-break-word select-all">
          {code}
        </code>
      </div>
      <span role="status" className="text-xs text-muted-foreground">
        {result === "copied" ? "Copied" : result === "failed" ? "Select the text instead." : ""}
      </span>
      <Button variant="ghost" className="size-11 shrink-0" aria-label={`Copy ${name.toLowerCase()}`} onClick={copy}>
        {result === "copied" ? <CheckIcon /> : <CopyIcon />}
      </Button>
    </li>
  );
}
