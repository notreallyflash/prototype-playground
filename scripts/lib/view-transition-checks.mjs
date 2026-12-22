/**
 * Types into a filter field with no delay between keys, so each keystroke
 * starts a view transition while the last one is still running: the browser
 * skips the older one. Returns how many transitions were superseded, so a
 * check can prove the interruption really happened.
 *
 * It watches `finished` (which settles even for a skipped transition), never
 * `ready`: a handler on `ready` would itself handle the rejection the check
 * is looking for.
 */
export async function typeThroughTransitions(page, field, text) {
  await page.evaluate(() => {
    if (typeof document.startViewTransition !== "function") return;
    const original = document.startViewTransition.bind(document);
    window.__superseded = 0;
    let pending = 0;
    document.startViewTransition = (callback) => {
      if (pending > 0) window.__superseded++;
      pending++;
      const transition = original(callback);
      const settle = () => pending--;
      transition.finished.then(settle, settle);
      return transition;
    };
  });
  await field.focus();
  await page.keyboard.type(text, { delay: 0 });
  await page.waitForTimeout(800);
  return page.evaluate(() => window.__superseded ?? 0);
}
