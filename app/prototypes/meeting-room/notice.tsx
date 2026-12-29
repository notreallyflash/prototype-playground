import type { ReactNode } from "react";

type Tone = "error" | "warning" | "success" | "info"

const TONE: Record<Tone, string> = {
  error: "border-destructive/30 bg-(--destructive-soft) text-destructive",
  // Something cannot be done here (a past date, a day the room is closed), not a failure.
  warning: "border-(--warning)/30 bg-(--warning-soft) text-(--warning)",
  success: "border-(--success)/30 bg-(--success-soft) text-(--success)",
  info: "border-border bg-card text-muted-foreground",
};

interface NoticeProps {
  tone?: Tone;
  children: ReactNode;
  /** Optional action shown on the right, e.g. a Retry or Dismiss button. */
  action?: ReactNode;
  className?: string;
}

/** Errors interrupt screen readers (role=alert); other messages are announced politely. */
export function Notice({ tone = "info", children, action, className = "" }: NoticeProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm ${TONE[tone]} ${className}`}
    >
      <div className="min-w-0 py-0.5">{children}</div>
      {action}
    </div>
  );
}
