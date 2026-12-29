import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "danger-outline"

const VARIANT: Record<Variant, string> = {
  // The one filled action per view.
  primary: "bg-primary text-primary-foreground hover:bg-(--primary-strong) active:bg-(--primary-pressed)",
  // Everything else: outlined, so the primary action stays the obvious one.
  secondary:
    "border border-input bg-card text-foreground hover:border-muted-foreground hover:bg-secondary active:bg-muted",
  ghost: "text-muted-foreground hover:bg-muted hover:text-foreground active:bg-border",
  // Only for confirming a destructive action.
  danger: "bg-destructive text-primary-foreground hover:bg-(--destructive-strong) active:bg-(--destructive-strong)",
  // Starts a destructive action that is confirmed in a second step.
  "danger-outline":
    "border border-destructive/40 bg-card text-destructive hover:bg-(--destructive-soft) active:bg-(--destructive-soft)",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

/** Icons go inside as children (icons.tsx); the label text stays the accessible name. */
export function Button({
  variant = "secondary",
  type = "button",
  className = "",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:border-transparent disabled:bg-muted disabled:text-muted-foreground ${VARIANT[variant]} ${className}`}
      {...rest}
    />
  );
}
