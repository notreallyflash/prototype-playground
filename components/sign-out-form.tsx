"use client";

import type { ReactNode } from "react";
import { forgetUnsavedInput } from "@/lib/unsaved";

/** Signs out, and forgets unsaved input in every tab first. */
export function SignOutForm({ children }: { children: ReactNode }) {
  return (
    <form method="post" action="/api/auth/logout" onSubmit={forgetUnsavedInput}>
      {children}
    </form>
  );
}
