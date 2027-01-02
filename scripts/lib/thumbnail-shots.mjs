// How a prototype's thumbnail is taken, where its first screen doesn't say what
// it does. Always the real page, put in a state anyone can reach by using it.
//   width     the page's width; from 1024 a control panel stands beside the stage
//   prepare   what to press before the picture

/** Until a pressed button has its new colours. */
const settle = (page) => page.waitForTimeout(500);

/** The whole stage of most prototypes, large enough to read on a card. */
const DEFAULT = { width: 640 };

/** @type {Record<string, { width: number, prepare?: (page: import("playwright").Page) => Promise<void> }>} */
const SHOTS = {
  // Its curve and its controls, with the object on its way: past the middle of the track, where its name is written.
  "motion-tuner": {
    width: 1024,
    async prepare(page) {
      await page.getByRole("button", { name: /^Glide/ }).filter({ visible: true }).click();
      await settle(page);
      await page.evaluate(() => {
        for (const animation of document.getAnimations()) {
          if (!(animation.effect instanceof KeyframeEffect) || animation instanceof CSSTransition) continue;
          animation.pause();
          animation.currentTime = Number(animation.effect.getComputedTiming().duration) * 0.7;
        }
      });
    },
  },
  // Just wide enough for its two quieter figures to stand on whole lines.
  stockroom: { width: 704 },
  // Another look with an element selected, beside its properties: on its own it is Nightwire's own picture.
  "nightwire-tuner": {
    width: 1024,
    async prepare(page) {
      const press = (name) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).click();
      await press("Design system");
      await press("Infrared");
      await press("Element");
      await settle(page);
    },
  },
  // A working morning, whenever the picture is taken: at night or at the weekend the schedule is closed.
  "meeting-room": {
    width: 1024,
    async prepare(page) {
      await page.clock.setFixedTime(new Date("2026-12-30T10:10:00+03:00"));
      await page.evaluate(() => {
        document.dispatchEvent(new Event("visibilitychange")); // reads the clock again
        window.scrollTo(0, 0);
      });
      await settle(page);
    },
  },
};

/** @param {string} slug */
export const shotFor = (slug) => (Object.hasOwn(SHOTS, slug) ? SHOTS[slug] : DEFAULT);
