"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCopy } from "./use-copy";

/** Code to take away: Copy takes exactly what is shown. */
export function CodeBlock({ name, code }: { name: string; code: string }) {
  const [result, copy] = useCopy(code);
  return (
    <div className="shrink-0 rounded-lg border bg-card">
      <div className="flex items-center justify-between gap-2 border-b pl-3">
        <h3 className="text-sm font-medium">{name}</h3>
        <span role="status" className="ml-auto text-xs text-muted-foreground">
          {result === "copied" ? "Copied" : result === "failed" ? "Couldn't copy. Select the text instead." : ""}
        </span>
        <Button variant="ghost" className="size-11 shrink-0" aria-label={`Copy ${name}`} onClick={copy}>
          {result === "copied" ? <CheckIcon /> : <CopyIcon />}
        </Button>
      </div>
      <pre data-code={name} className="annotation p-3 leading-relaxed wrap-break-word whitespace-pre-wrap">
        {code}
      </pre>
    </div>
  );
}
