"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** Code to make a design permanent in Nightwire's kit. The text can be selected where the clipboard is unavailable. */
export function CodeBlock({ title, code }: { title: string; code: string }) {
  // Which text was tried, so the message goes when the code changes.
  const [result, setResult] = useState<{ code: string; copied: boolean } | null>(null);
  const current = result?.code === code ? result : null;

  const copy = async () => {
    try {
      // Undefined on a plain-HTTP network address.
      await navigator.clipboard.writeText(code);
      setResult({ code, copied: true });
    } catch {
      setResult({ code, copied: false });
    }
  };

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm text-muted-foreground">{title}</h2>
      <pre className="annotation max-h-48 overflow-y-auto rounded-lg bg-muted px-3 py-2 break-words whitespace-pre-wrap select-all">{code}</pre>
      <Button variant="outline" className="h-11" onClick={copy}>{current?.copied ? "Copied" : `Copy ${title.toLowerCase()}`}</Button>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {current && !current.copied ? "Copying isn't available here. Select the text above instead." : ""}
      </p>
    </section>
  );
}
