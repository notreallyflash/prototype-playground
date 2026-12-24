"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** The look as CSS, for making it Nightwire's default. The text can be selected where the clipboard is unavailable. */
export function ExportCss({ css }: { css: string }) {
  // Which text was tried, so the message goes when the look changes.
  const [result, setResult] = useState<{ css: string; copied: boolean } | null>(null);
  const current = result?.css === css ? result : null;

  const copy = async () => {
    try {
      // Undefined on a plain-HTTP network address.
      await navigator.clipboard.writeText(css);
      setResult({ css, copied: true });
    } catch {
      setResult({ css, copied: false });
    }
  };

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm text-muted-foreground">CSS</h2>
      <pre className="annotation rounded-lg bg-muted px-3 py-2 break-all whitespace-pre-wrap select-all">{css}</pre>
      <Button variant="outline" className="h-11" onClick={copy}>{current?.copied ? "Copied" : "Copy CSS"}</Button>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {current && !current.copied ? "Copying isn't available here. Select the text above instead." : ""}
      </p>
    </section>
  );
}
