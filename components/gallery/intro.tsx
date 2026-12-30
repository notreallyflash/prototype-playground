/** What Trail is for, what it holds, and what to do first. */
export function Intro() {
  return (
    <div className="flex flex-col gap-3 pt-5 pb-6 sm:pt-8 sm:pb-8">
      <h1 className="font-display text-[clamp(2rem,4.5vw,3.25rem)] leading-[1.05] font-[650] text-balance">
        Try ideas before they’re built for real.
      </h1>
      <p className="max-w-2xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
        Trail is a private gallery of working prototypes. Open one, use it, and judge whether the idea is worth building.
      </p>
    </div>
  );
}
