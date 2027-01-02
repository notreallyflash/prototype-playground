import type { PrototypeProps } from "@/lib/prototype-props";
import { Prism } from "./prism";

export default function PrismPrototype({ header }: PrototypeProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      <main className="flex flex-1 flex-col">
        {/* The page's one heading, for screen readers; the header (or, on
            the public page, nothing) shows the title, and each puzzle has
            its own name below. */}
        <h1 className="sr-only">Prism</h1>
        <Prism />
      </main>
    </div>
  );
}
