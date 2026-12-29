type Follows = "curve" | "compared";
type Easings = Record<Follows, string>;

/** How long an example that was played stays open, so its way back is seen too. */
const REST_MS = 700;

/**
 * Opens and closes the examples (example-stand.tsx), all copies together.
 * `data-on` on a copy opens it, and CSS transitions move its parts, so one
 * that is interrupted turns round from where it is. Two things open them:
 * - the user, by pointer, focus or press (`hold`);
 * - Play and every changed value (`start`), on the PreviewPlayer's clock.
 */
export class ExampleRig {
  private copies = new Map<HTMLElement, Follows>();
  private held = false;
  private played = false;
  private rest: ReturnType<typeof setTimeout> | undefined;

  readonly attachCurrent = (el: HTMLElement | null) => this.attach("curve", el);
  readonly attachCompared = (el: HTMLElement | null) => this.attach("compared", el);

  hold(held: boolean) {
    this.held = held;
    this.endPlayed();
  }

  /** From closed to open, at once from wherever it is. */
  start() {
    clearTimeout(this.rest);
    this.played = true;
    const copies = [...this.copies.keys()];
    for (const copy of copies) {
      copy.dataset.jump = "";
      delete copy.dataset.on;
    }
    for (const copy of copies) void copy.offsetWidth; // closed, without a transition
    for (const copy of copies) {
      delete copy.dataset.jump;
      copy.dataset.played = "";
      copy.dataset.on = "";
    }
  }

  /** The run is over: closes again after a moment, unless the user holds it open. */
  finish() {
    clearTimeout(this.rest);
    if (this.played) this.rest = setTimeout(() => this.endPlayed(), REST_MS);
  }

  endPlayed() {
    clearTimeout(this.rest);
    this.played = false;
    for (const copy of this.copies.keys()) {
      delete copy.dataset.played;
      if (this.held) copy.dataset.on = "";
      else delete copy.dataset.on;
    }
  }

  retime(duration: number, easings: Easings) {
    if (!this.played) return;
    for (const [follows, part] of this.moving()) part.effect?.updateTiming({ duration, easing: easings[follows] });
  }

  /** Puts a played run on the player's clock. What the user started keeps its own, and only stops and goes. */
  go(time: number, start: number, playing: boolean) {
    for (const [, part] of this.moving()) {
      if (!playing) {
        part.pause();
        if (this.played) part.currentTime = time;
      } else if (this.played) part.startTime = start;
      else part.play();
    }
  }

  /**
   * The parts on the tuned curve; the press and the border have quick timings
   * of their own.
   */
  private moving() {
    return [...this.copies].flatMap(([copy, follows]) =>
      copy
        .getAnimations({ subtree: true })
        .filter((a) => a instanceof CSSTransition && ["translate", "opacity"].includes(a.transitionProperty))
        .map((part) => [follows, part] as const),
    );
  }

  private attach(follows: Follows, el: HTMLElement | null) {
    if (!el) return;
    this.copies.set(el, follows);
    return () => {
      this.copies.delete(el);
      if (this.copies.size > 0) return;
      clearTimeout(this.rest);
      this.held = this.played = false;
    };
  }
}
