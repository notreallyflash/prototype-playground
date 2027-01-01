import { cn } from "@/lib/utils";
import styles from "./login.module.css";

// The way up, as one path: the dotted line is revealed along it, and the
// three stops and the blaze sit on it.
const TRAIL = "M800 560C740 590 670 560 616 512C560 466 470 520 396 492C340 470 336 424 376 410C420 394 476 420 512 438";

// Contour rings around the hill the trail climbs, and the shoulder of a second one.
const RINGS = [
  [54, 40, -14],
  [104, 80, -10],
  [158, 124, -16],
  [214, 172, -12],
  [274, 222, -18],
  [338, 276, -14],
  [406, 334, -20],
  [480, 396, -16],
] as const;

const STOPS = [
  { cx: 616, cy: 512, opacity: 0.45, at: "420ms" },
  { cx: 396, cy: 492, opacity: 0.7, at: "700ms" },
  { cx: 376, cy: 410, opacity: 1, at: "900ms" },
] as const;

/**
 * Trail's mark, three dots and a blaze, drawn as the place it describes: a
 * dotted trail over contour lines, ending at the blaze. Original artwork in
 * Trail's own tokens, in the covers' language (C-37). It shows nothing of what
 * is behind the sign-in, and is hidden from screen readers. It is cropped
 * from the centre: a band 375 wide and 112 tall shows only the plate's
 * middle quarter, so the stops and the blaze all sit there, and the lower
 * third is left quiet for the words the desktop lays over it.
 */
export function TrailArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      data-sign-in-art
      className={cn(styles.art, "block size-full", className)}
    >
      <rect width="800" height="900" className="fill-card" />
      <g fill="none" className="stroke-border" strokeWidth="1.5">
        {RINGS.map(([rx, ry, turn]) => (
          <ellipse key={rx} cx="540" cy="448" rx={rx} ry={ry} transform={`rotate(${turn} 540 448)`} />
        ))}
        {[70, 130, 194, 262].map((r) => (
          <ellipse key={r} cx="92" cy="96" rx={r} ry={r * 0.78} transform="rotate(24 92 96)" />
        ))}
      </g>
      {/* The dotted trail, shown through a line that draws itself once. */}
      <mask id="sign-in-trail" maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="900">
        <path d={TRAIL} pathLength={1} fill="none" stroke="white" strokeWidth="14" strokeLinecap="round" className={styles.trail} />
      </mask>
      <path
        d={TRAIL}
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="0.1 13"
        mask="url(#sign-in-trail)"
      />
      <g className="fill-signal">
        {STOPS.map(({ cx, cy, opacity, at }) => (
          <circle key={cy} cx={cx} cy={cy} r="11" opacity={opacity} className={styles.stop} style={{ "--at": at } as React.CSSProperties} />
        ))}
        <rect x="524" y="420" width="32" height="44" rx="6" className={styles.stop} style={{ "--at": "1150ms" } as React.CSSProperties} />
      </g>
    </svg>
  );
}
