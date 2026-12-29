import { DEFAULT_SETTINGS } from "./data.mjs";
import { toCssEasing } from "./easing.mjs";
import { ExampleRig } from "./example-rig";

export type PlayStatus = "playing" | "paused" | "finished";

type Timing = {
  duration: number;
  easing: string;
  /** Null while nothing is compared. */
  comparedEasing: string | null;
};

// `cqw` and `cqh` keep the end points right at any size, without measuring.
const SLIDE: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(calc(100cqw - 100%))" },
];
const PARTS = {
  object: { keyframes: SLIDE, follows: "curve" },
  compared: { keyframes: SLIDE, follows: "compared" },
  // The dot on the graph: x is time, y is the curve. The browser eases both,
  // so the dot traces exactly what the object does.
  dotX: { keyframes: [{ transform: "translateX(0)" }, { transform: "translateX(100cqw)" }], follows: "time" },
  // Progress 0 to 1 is half of the graph's height (-0.5 to 1.5).
  dotY: { keyframes: [{ transform: "translateY(0)" }, { transform: "translateY(-50cqh)" }], follows: "curve" },
} satisfies Record<string, { keyframes: Keyframe[]; follows: "curve" | "compared" | "time" }>;
type PartName = keyof typeof PARTS;

/** Changes closer together than this are one gesture, such as a drag. */
const GESTURE_MS = 200;

/**
 * Plays every moving part of the preview as one: same clock, same state.
 * The object leads; the others are set to its time.
 */
export class PreviewPlayer {
  /** The recognisable examples, which run along. */
  readonly rig = new ExampleRig();
  private parts = new Map<PartName, Animation>();
  private timing: Timing = {
    duration: DEFAULT_SETTINGS.duration,
    easing: toCssEasing(DEFAULT_SETTINGS.curve),
    comparedEasing: null,
  };
  private status: PlayStatus = "finished";
  private listeners = new Set<() => void>();
  private lastChange = -Infinity;
  private settle: ReturnType<typeof setTimeout> | undefined;

  // Ref callbacks, stable for the life of the player.
  readonly attachObject = (el: HTMLElement | null) => this.attach("object", el);
  readonly attachCompared = (el: HTMLElement | null) => this.attach("compared", el);
  readonly attachDotX = (el: HTMLElement | null) => this.attach("dotX", el);
  readonly attachDotY = (el: HTMLElement | null) => this.attach("dotY", el);

  readonly subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => void this.listeners.delete(notify);
  };
  readonly getStatus = () => this.status;

  /** Continues a paused run; otherwise starts from the beginning. */
  play() {
    if (this.status === "paused" && this.time() < this.timing.duration) this.go(this.time(), "playing");
    else this.replay();
  }

  pause() {
    if (this.status === "playing") this.go(this.time(), "paused");
  }

  replay() {
    this.rig.start();
    this.go(0, "playing");
  }

  /** The user moved the example: the object and the dot show the same step. */
  follow(reducedMotion: boolean) {
    if (reducedMotion) this.go(this.timing.duration, "finished");
    else this.go(0, "playing");
  }

  /**
   * Applies new values at once, then shows them:
   * - paused: stays paused, and the object moves to where the new curve puts it;
   * - reduced motion: goes to the end without animating;
   * - one change: replays;
   * - a stream of changes (dragging): bends the running animation, then
   *   replays once it stops, so the final curve is always seen whole.
   */
  update(timing: Timing, reducedMotion: boolean) {
    const fraction = Math.min(1, this.time() / this.timing.duration);
    this.timing = timing;
    for (const [name, animation] of this.parts) {
      animation.effect?.updateTiming({ duration: timing.duration, easing: this.easingOf(name) });
    }
    this.rig.retime(timing.duration, { curve: timing.easing, compared: timing.comparedEasing ?? timing.easing });
    const now = performance.now();
    const inGesture = now - this.lastChange < GESTURE_MS;
    this.lastChange = now;

    if (this.status === "paused") return this.go(fraction * timing.duration, "paused");
    if (reducedMotion) {
      this.rig.endPlayed();
      return this.go(timing.duration, "finished");
    }
    if (inGesture && this.status === "playing" && fraction < 1) this.go(fraction * timing.duration, "playing");
    else this.replay();
    if (inGesture) this.settle = setTimeout(() => this.replay(), GESTURE_MS);
  }

  private attach(name: PartName, el: HTMLElement | null) {
    if (!el) return;
    const animation = el.animate(PARTS[name].keyframes, {
      duration: this.timing.duration,
      easing: this.easingOf(name),
      fill: "both",
    });
    animation.pause();
    this.parts.set(name, animation);
    if (name === "object") {
      animation.onfinish = () => {
        // A finish event arrives late: ignore it if the run has restarted.
        if (animation.playState !== "finished") return;
        this.rig.finish();
        this.setStatus("finished");
      };
    }
    return () => {
      animation.cancel();
      this.parts.delete(name);
      if (name === "object") clearTimeout(this.settle);
    };
  }

  private easingOf(name: PartName) {
    const { follows } = PARTS[name];
    if (follows === "time") return "linear";
    return (follows === "compared" ? this.timing.comparedEasing : null) ?? this.timing.easing;
  }

  private time() {
    return Number(this.parts.get("object")?.currentTime ?? 0);
  }

  private go(time: number, status: PlayStatus) {
    clearTimeout(this.settle);
    // One start time for all. play() would start a part added just now a frame
    // or two later than the ones already running.
    const start = Number(document.timeline.currentTime ?? 0) - time;
    for (const animation of this.parts.values()) {
      if (status === "playing") {
        animation.startTime = start;
      } else {
        animation.pause();
        animation.currentTime = time;
      }
    }
    if (status !== "finished") this.rig.go(time, start, status === "playing");
    this.setStatus(status);
  }

  private setStatus(status: PlayStatus) {
    if (status === this.status) return;
    this.status = status;
    this.listeners.forEach((notify) => notify());
  }
}
