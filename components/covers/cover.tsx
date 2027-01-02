import type { ReactElement } from "react";
import { cn } from "@/lib/utils";
import styles from "./covers.module.css";
import { EcoDropCover, LaunchPadCover, LoopCover, PebbleCover, VeridianCover } from "./project-covers";
import { AtriumCover, GenericCover, MotionTunerCover, NightwireCover, NightwireTunerCover, PrismCover, StockroomCover } from "./prototype-covers";

type Art = { draw: () => ReactElement; tone: string };

/**
 * Every cover, by the prototype's slug or the project's. A prototype without
 * one gets Trail's own plate until its cover is drawn (C-37).
 */
const COVERS: Record<string, Art> = {
  "meeting-room": { draw: AtriumCover, tone: styles.atrium },
  stockroom: { draw: StockroomCover, tone: styles.stockroom },
  nightwire: { draw: NightwireCover, tone: styles.nightwire },
  "nightwire-tuner": { draw: NightwireTunerCover, tone: styles.nightwireTuner },
  "motion-tuner": { draw: MotionTunerCover, tone: styles.motionTuner },
  prism: { draw: PrismCover, tone: styles.prism },
  loop: { draw: LoopCover, tone: styles.loop },
  launchpad: { draw: LaunchPadCover, tone: styles.launchpad },
  ecodrop: { draw: EcoDropCover, tone: styles.ecodrop },
  pebble: { draw: PebbleCover, tone: styles.pebble },
  veridian: { draw: VeridianCover, tone: styles.veridian },
};
const GENERIC: Art = { draw: GenericCover, tone: styles.generic };

export const hasCover = (id: string) => Object.hasOwn(COVERS, id);

/**
 * A project's cover: original artwork about its idea, drawn on a 640 × 400
 * plate. It fills whatever box it is given and is cropped from the centre,
 * never stretched. It is decoration: the card or page beside it names the
 * project, so it is hidden from screen readers. Both themes come from the
 * same drawing, through the cover's own tokens.
 */
export function Cover({ id, className }: { id: string; className?: string }) {
  const { draw: Draw, tone } = COVERS[id] ?? GENERIC;
  return (
    <svg
      data-cover={hasCover(id) ? id : "generic"}
      viewBox="0 0 640 400"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      className={cn(styles.cover, tone, className)}
    >
      <rect width="640" height="400" fill="var(--g)" />
      <Draw />
      {/* The plate's corner marks: the one thing every cover shares. */}
      <path d="M22 38V22H38 M602 22H618V38 M618 362V378H602 M38 378H22V362" fill="none" stroke="var(--p2)" strokeWidth="2" />
    </svg>
  );
}
