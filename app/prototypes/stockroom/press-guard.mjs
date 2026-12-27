// @ts-check
// Tells a second click or tap that was meant for the button before it from one
// meant for the button that is there now. When an action takes a notice away or
// changes its buttons, others move under a pointer that hasn't moved: the second
// half of a double click then landed on "Dismiss" or "Replace with mine".
//
// The rule: a press where the last press was does nothing if what is there now is
// another button, which appeared, moved or changed its label less than SETTLE_MS
// ago. Each press that is ignored starts the wait again, so clicking on and on
// doesn't get through. The same button again is the button's own business: it
// is off while it saves. By its label too, as React can turn one button into
// another in place: "Review" became "Replace with mine" that way.

/** Longer than a slow double click. */
export const SETTLE_MS = 700;
/** How far apart two presses at one spot may be: fingers wander more than a mouse. */
export const SAME_SPOT_PX = 24;

/**
 * One thing that can be pressed, and where it is.
 * @typedef {{ key: object, label: string, left: number, top: number }} Pressable
 */

export function createPressGuard() {
  /** @type {Map<object, Pressable & { since: number }> | null} */
  let known = null;
  /** The last press that went through, and where the last one of all was. @type {{ key: object, label: string, x: number, y: number } | null} */
  let last = null;
  return {
    /**
     * What there is to press now. The first look takes everything as settled.
     * @param {readonly Pressable[]} pressables
     * @param {number} now
     */
    look(pressables, now) {
      const before = known;
      known = new Map(
        pressables.map((p) => {
          const was = before?.get(p.key);
          const same = was && was.label === p.label && Math.abs(was.left - p.left) <= 2 && Math.abs(was.top - p.top) <= 2;
          return [p.key, { ...p, since: before === null ? -Infinity : same ? was.since : now }];
        }),
      );
    },
    /**
     * Whether a press goes through.
     * @param {{ key: object, x: number, y: number }} press
     * @param {number} now
     */
    press({ key, x, y }, now) {
      const sameSpot = last !== null && Math.hypot(x - last.x, y - last.y) <= SAME_SPOT_PX;
      const target = known?.get(key);
      const again = last !== null && last.key === key && last.label === target?.label;
      if (last && sameSpot && target && !again && now - target.since < SETTLE_MS) {
        last = { ...last, x, y };
        target.since = now;
        return false;
      }
      last = { key, label: target?.label ?? "", x, y };
      return true;
    },
    /** The user scrolled, or it is long ago: nothing moved by itself. */
    forget() {
      known = null;
      last = null;
    },
  };
}
