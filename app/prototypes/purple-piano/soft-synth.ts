// Web Audio engine. No React. Create it from a user gesture, not at load.
import { frequency } from "./notes";
import type { SoundPreset } from "./types";

/** Level of one note. Low on purpose: this is for small ears. */
const NOTE_LEVEL = 0.3;
/** Level after the limiter: one note stays at NOTE_LEVEL, all 13 don't clip. */
const OUTPUT_LEVEL = 0.75;
/** Quick taps still sound for this long (seconds). */
const MIN_HOLD = 0.18;

export type Voice = {
  /** The key was let go: fade out. If audio is only now starting, still play a short note. */
  stop: () => void;
  /** The finger moved on: fade out, or never sound if audio hasn't started. */
  cancel: () => void;
};

export class SoftSynth {
  private readonly context = new AudioContext({ latencyHint: "interactive" });
  private readonly output: AudioNode;

  constructor() {
    // Holds the level steady when a whole hand lands on the keys.
    const limiter = this.context.createDynamicsCompressor();
    limiter.threshold.value = -30;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    const output = this.context.createGain();
    output.gain.value = OUTPUT_LEVEL;
    limiter.connect(output).connect(this.context.destination);
    this.output = limiter;
  }

  /** Starts audio if it isn't running. Browsers only allow this from a gesture. */
  unlock() {
    if (this.context.state !== "running") this.context.resume().catch(() => {});
  }

  play(midi: number, preset: SoundPreset): Voice {
    const { context } = this;
    const start = context.currentTime;

    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = preset.cutoff;

    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(NOTE_LEVEL, start + preset.attack);
    envelope.gain.setTargetAtTime(
      NOTE_LEVEL * preset.sustain,
      start + preset.attack,
      preset.decay / 3,
    );

    // A separate node fades the note out, whatever the envelope is doing.
    const fade = context.createGain();
    filter.connect(envelope).connect(fade).connect(this.output);

    const oscillators = preset.partials.map(({ type, ratio, gain }) => {
      const oscillator = context.createOscillator();
      const pitch = frequency(midi) * ratio;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(pitch * (preset.glideFrom ?? 1), start);
      if (preset.glideFrom) {
        oscillator.frequency.exponentialRampToValueAtTime(pitch, start + 0.08);
      }
      const level = context.createGain();
      level.gain.value = gain;
      oscillator.connect(level).connect(filter);
      oscillator.start(start);
      return oscillator;
    });
    oscillators[0].onended = () => fade.disconnect();

    const stop = () => {
      const end = Math.max(context.currentTime, start + MIN_HOLD);
      fade.gain.setTargetAtTime(0, end, preset.release / 4);
      for (const o of oscillators) o.stop(end + preset.release * 2);
    };
    const cancel = () => {
      if (context.state === "running") return stop();
      // The clock is frozen, so this note would pile up with the next ones.
      fade.disconnect();
      for (const o of oscillators) o.stop();
    };
    return { stop, cancel };
  }

  close() {
    this.context.close().catch(() => {});
  }
}
