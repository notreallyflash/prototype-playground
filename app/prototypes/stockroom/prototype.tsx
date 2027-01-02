import { Suspense } from "react";
import type { PrototypeProps } from "@/lib/prototype-props";
import { Stockroom } from "./stockroom";

export default function StockroomPrototype({ header }: PrototypeProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      <main className={header ? "flex-1 border-t" : "flex-1"}>
        <div className="mx-auto w-full max-w-7xl px-4 pt-5 pb-16 sm:px-6">
          <h1 className="sr-only">Stockroom</h1>
          {/* The list reads its filters from the URL. */}
          <Suspense>
            <Stockroom />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
