import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { part } from "./part";

const TONES = {
  solid:
    "[--fill:var(--primary)] [--line:var(--primary)] hover:[--fill:color-mix(in_srgb,var(--primary)_85%,var(--surface))] active:[--fill:color-mix(in_srgb,var(--primary)_85%,var(--surface))] text-primary-foreground font-bold",
  danger:
    "[--fill:color-mix(in_srgb,var(--destructive)_10%,var(--surface))] [--line:var(--fill)] hover:[--fill:color-mix(in_srgb,var(--destructive)_16%,var(--surface))] active:[--fill:color-mix(in_srgb,var(--destructive)_16%,var(--surface))] text-destructive",
  outline: "[--fill:var(--surface)] [--line:var(--input)] hover:[--fill:var(--muted)] active:[--fill:var(--muted)] text-foreground",
};

type KitButtonProps = Omit<ComponentProps<typeof Button>, "variant" | "size" | "className"> & {
  tone?: keyof typeof TONES;
  className?: string;
};

/** Nightwire's shaped button. Plain icon and text buttons stay Trail's ghost ones. */
export function KitButton({ tone = "solid", className, ...props }: KitButtonProps) {
  return (
    <Button
      {...props}
      {...part("button", "gap-2 text-base", TONES[tone], "disabled:text-muted-foreground disabled:[--fill:var(--muted)] disabled:[--line:var(--muted)]", className)}
    />
  );
}
