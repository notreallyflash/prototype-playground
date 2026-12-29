/** What Trail is, and what there is to do here. */
export function Intro() {
  return (
    <div className="flex flex-col gap-4 pt-6 pb-8 sm:pt-10 sm:pb-11">
      <h1 className="max-w-3xl font-display text-[clamp(2.25rem,7vw,4rem)] leading-[1.02] font-[650] text-balance">
        Working prototypes, ready to try.
      </h1>
      <p className="max-w-2xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
        Trail is where ideas become something you can use. Every entry is a running app or tool, not a mock-up. Open one, try it, then
        read how it works.
      </p>
    </div>
  );
}
