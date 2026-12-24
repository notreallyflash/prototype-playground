import type { PrototypeProps } from "@/lib/prototype-props";
import { cn } from "@/lib/utils";
import { chakra } from "./fonts";
import { Nightwire } from "./nightwire";
import theme from "./theme.module.css";

export default function NightwirePrototype({ header }: PrototypeProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      <main className={cn(chakra.variable, theme.theme, theme.ground, "flex-1 bg-background")}>
        <div className="mx-auto w-full max-w-2xl px-4 pt-8 pb-24">
          <Nightwire />
        </div>
      </main>
    </div>
  );
}
