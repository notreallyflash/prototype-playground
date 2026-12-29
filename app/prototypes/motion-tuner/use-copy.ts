"use client";

import { useEffect, useState } from "react";

/** Works without the clipboard API too, which plain-HTTP addresses don't have. */
async function writeText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const focused = document.activeElement;
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true;
    area.className = "fixed top-0 opacity-0";
    document.body.append(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      // Reported as failed below.
    }
    area.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
    return copied;
  }
}

/** The result of the last copy, for two seconds or until `text` changes. */
export function useCopy(text: string) {
  const [last, setLast] = useState<{ text: string; ok: boolean } | null>(null);
  useEffect(() => {
    if (!last) return;
    const timer = setTimeout(() => setLast(null), 2000);
    return () => clearTimeout(timer);
  }, [last]);

  const copy = async () => setLast({ text, ok: await writeText(text) });
  const result = last?.text === text ? (last.ok ? "copied" : "failed") : null;
  return [result, copy] as const;
}
