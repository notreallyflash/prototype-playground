"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** The look as a value for DEFAULT_LOOK, for making it Nightwire's default. The text can be selected where the clipboard is unavailable. */
export function ExportLook({ code }: { code: string }) {
  // Which text was tried, so the message goes when the look changes.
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
      <h2 className="text-sm text-muted-foreground">Code</h2>
      <pre className="annotation rounded-lg bg-muted px-3 py-2 max-h-48 overflow-y-auto break-words whitespace-pre-wrap select-all">{code}</pre>
      <Button variant="outline" className="h-11" onClick={copy}>{current?.copied ? "Copied" : "Copy look"}</Button>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {current && !current.copied ? "Copying isn't available here. Select the text above instead." : ""}
      </p>
    </section>
  );
}
