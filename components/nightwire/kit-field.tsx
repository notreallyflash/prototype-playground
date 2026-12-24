import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { part } from "./part";

/** Nightwire's shaped text field. An input can't draw the shape itself, so its wrapper does. */
export function KitField(props: Omit<ComponentProps<typeof Input>, "className">) {
  return (
    <span
      {...part(
        "field",
        "flex min-w-0 flex-1 [--fill:var(--card)] [--line:var(--input)] hover:[--line:var(--foreground)] has-[:focus-visible]:[--line:var(--signal)] has-aria-invalid:[--line:var(--destructive)]",
      )}
    >
      <Input {...props} className="border-0 bg-transparent md:text-base aria-invalid:ring-0 [&::-webkit-search-cancel-button]:hidden" />
    </span>
  );
}
