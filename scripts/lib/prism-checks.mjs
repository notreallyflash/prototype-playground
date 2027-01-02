// Prism as a player meets it: the first puzzle, the keyboard, what the line
// under the board says, a solved board that stays solved, progress kept and
// cleaned, and all five puzzles solved the way the rules say they can be.
// Called by check-ui.mjs. The solutions are worked out here from the game's
// own rules (beam.mjs), so a changed level needs no change in this file.
import { isSolved, readLevel, startingLeans, trace, turned } from "../../app/prototypes/prism/beam.mjs";
import { LEVELS } from "../../app/prototypes/prism/levels.mjs";

const KEY = "trail:prism:progress";
const SIZES = [
  ["1280px", { width: 1280, height: 800 }],
  ["375px", { width: 375, height: 740 }],
  ["320px", { width: 320, height: 568 }],
];

/** The mirrors to press to solve a level from its start, by their order on the board. */
function solution(level) {
  const board = readLevel(level);
  const start = startingLeans(board);
  for (let bits = 0; bits < 2 ** start.length; bits++) {
    const leans = start.map((lean, i) => ((bits >> i) & 1 ? turned(lean) : lean));
    if (isSolved(board, trace(board, leans))) return start.flatMap((_, i) => ((bits >> i) & 1 ? [i] : []));
  }
  throw new Error(`${level.id} has no solution`);
}

/** @param {{ check: Function, withPage: Function }} tools */
export async function prismChecks(browser, url, { check, withPage }) {
  const address = `${url}/prototypes/prism`;
  const mirrors = (page) => page.getByRole("group", { name: "Board" }).getByRole("button");
  const status = (page) => page.locator("[data-prism-status]");
  const title = (page) => page.getByRole("heading", { level: 2 });
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const puzzle = (page, n) => page.getByRole("navigation", { name: "Puzzles" }).getByRole("button").nth(n - 1);
  const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);
  const beam = (page) => page.locator("[data-beam]").evaluate((line) => line.getAttribute("points").split(" ").map((p) => p.split(",").map((n) => Number(n) / 10)));
  const settled = (page) => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
  const solve = async (page, level) => {
    for (const index of solution(level)) await mirrors(page).nth(index).click();
  };

  for (const [size, viewport] of SIZES) {
    const say = (text) => `prism ${size}: ${text}`;
    await withPage(browser, { viewport, hasTouch: viewport.width < 768, reducedMotion: "reduce" }, async (page, errors) => {
      await page.goto(address, { waitUntil: "networkidle" });
      const first = LEVELS[0];
      const board = readLevel(first);
      check(say("the first puzzle is open, named, with its hint and one mirror to turn"), (await title(page).innerText()) === first.name && (await page.getByText(first.hint, { exact: true }).count()) === 1 && (await mirrors(page).count()) === 1 && (await page.getByText("Puzzle 1 of 5", { exact: true }).count()) === 1);
      check(say("before a press, the line says where the beam ends, and the drawing agrees with the rules"), (await status(page).innerText()) === "The beam leaves the board at the bottom." && JSON.stringify(await beam(page)) === JSON.stringify(trace(board, startingLeans(board)).points), await status(page).innerText());
      const described = await page.locator("#prism-layout").innerText();
      check(say("the board is described in words, and the mirror says where it is and how it leans"), /^The source is at row 3, column 1, pointing right\. The receiver is at row 1, column 4\.$/.test(described) && (await mirrors(page).first().getAttribute("aria-label")) === "Mirror, row 3, column 4, leaning down to the right", described);
      const cells = await mirrors(page).evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
      check(say("a mirror's button is at least 44px each way"), cells.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(cells));
      check(say("Next puzzle is not available yet, and pressing it changes nothing"), (await button(page, "Next puzzle").getAttribute("aria-disabled")) === "true");
      await button(page, "Next puzzle").click({ force: true });
      check(say("pressing it anyway stays on the first puzzle"), (await title(page).innerText()) === first.name);

      await mirrors(page).first().click();
      await page.locator("[data-prism-status=solved]").waitFor();
      check(say("one press solves it, and the line gives the turns and the fewest possible"), (await status(page).innerText()) === "Solved in 1 turn. That is the fewest possible.", await status(page).innerText());
      check(say("the receiver is marked solved, and the mirror says how it leans now"), (await page.locator("[data-receiver=solved]").count()) === 1 && (await mirrors(page).first().getAttribute("aria-label")).endsWith("leaning up to the right"));
      await mirrors(page).first().click({ force: true });
      await mirrors(page).first().press("Enter");
      check(say("a solved board stays solved: another press or Enter on the mirror changes nothing"), (await status(page).getAttribute("data-prism-status")) === "solved" && (await page.locator("[data-prism-turns]").innerText()) === "Turns 1" && (await mirrors(page).first().getAttribute("aria-disabled")) === "true");
      check(say("progress is kept under Prism's own key, as the open puzzle and the fewest turns"), JSON.stringify(await stored(page)) === JSON.stringify({ level: 0, best: [1] }), JSON.stringify(await stored(page)));

      // On to the second puzzle by keyboard: focus goes to its name, so Enter again does nothing.
      await button(page, "Next puzzle").focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction((name) => document.querySelector("h2")?.textContent === name, LEVELS[1].name);
      const focused = await page.evaluate(() => document.activeElement?.tagName);
      await page.keyboard.press("Enter");
      await page.keyboard.press("Enter");
      check(say("Next puzzle opens the second and puts focus on its name; Enter twice more opens nothing else"), focused === "H2" && (await title(page).innerText()) === LEVELS[1].name && (await stored(page)).level === 1, `${focused}, ${await title(page).innerText()}`);

      // The second puzzle, with the keyboard alone: Tab to each mirror, turn with Enter and Space.
      const second = readLevel(LEVELS[1]);
      const presses = solution(LEVELS[1]);
      let tabbed = 0;
      const keys = ["Enter", "Space"];
      for (let stop = 0; stop < 12 && tabbed < second.mirrors.length; stop++) {
        await page.keyboard.press("Tab");
        const label = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
        if (!label.startsWith("Mirror")) continue;
        if (presses.includes(tabbed)) await page.keyboard.press(keys[tabbed % 2]);
        tabbed++;
      }
      await page.locator("[data-prism-status=solved]").waitFor();
      check(say("the second puzzle is solved with Tab, Enter and Space alone"), (await status(page).innerText()) === `Solved in ${presses.length} turns. That is the fewest possible.`, await status(page).innerText());

      // Start again puts a puzzle back as it was set.
      await button(page, "Start again").click();
      check(say("Start again puts the mirrors and the turns back, and keeps the best"), (await page.locator("[data-prism-turns]").innerText()) === "Turns 0" && (await status(page).getAttribute("data-prism-status")) !== "solved" && (await page.locator("[data-prism-best]").innerText()) === `Your best ${presses.length}` && JSON.stringify(await beam(page)) === JSON.stringify(trace(second, startingLeans(second)).points));

      // More turns than needed: the best stays the fewest.
      await mirrors(page).first().click();
      await mirrors(page).first().click();
      await solve(page, LEVELS[1]);
      await page.locator("[data-prism-status=solved]").waitFor();
      check(say("solved the long way, the line says so, and the best stays the fewest"), (await status(page).innerText()) === `Solved in ${presses.length + 2} turns. The fewest possible is ${presses.length}.` && (await stored(page)).best[1] === presses.length, await status(page).innerText());

      // A locked puzzle does nothing; an open one can be gone back to.
      await puzzle(page, 5).click({ force: true });
      check(say("a locked puzzle says why and does not open"), (await title(page).innerText()) === LEVELS[1].name && (await puzzle(page, 5).getAttribute("aria-disabled")) === "true" && /locked until the one before is solved$/.test(await puzzle(page, 5).getAttribute("aria-label")));
      await puzzle(page, 1).click();
      check(say("an open puzzle can be gone back to, and is marked as the current one"), (await title(page).innerText()) === first.name && (await puzzle(page, 1).getAttribute("aria-current")) === "true" && /solved in 1 turn$/.test(await puzzle(page, 1).getAttribute("aria-label")));

      // A reload keeps the puzzle that was open and what was solved.
      await puzzle(page, 3).click();
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForFunction((name) => document.querySelector("h2")?.textContent === name, LEVELS[2].name);
      check(say("after a reload the same puzzle is open, as it was set, with the solved ones still solved"), (await page.locator("[data-prism-turns]").innerText()) === "Turns 0" && JSON.stringify((await stored(page)).best) === JSON.stringify([1, presses.length]) && (await puzzle(page, 4).getAttribute("aria-disabled")) === "true");

      // The rest, each by its own solution; the fourth first reaches the receiver without its lens.
      await solve(page, LEVELS[2]);
      await page.locator("[data-prism-status=solved]").waitFor();
      await button(page, "Next puzzle").click();
      const fourth = readLevel(LEVELS[3]);
      const dark = startingLeans(fourth).map((_, i) => i).filter((i) => {
        const leans = startingLeans(fourth).map((lean, j) => (j === i ? turned(lean) : lean));
        const found = trace(fourth, leans);
        return found.end === "receiver" && found.lit.length < fourth.lenses.length;
      });
      if (dark.length > 0) {
        await mirrors(page).nth(dark[0]).click();
        check(say("reaching the receiver without the lens is not solved, and the line says a lens is dark"), (await status(page).innerText()) === "The beam reaches the receiver, but 1 lens is still dark." && (await page.locator("[data-receiver=reached]").count()) === 1 && (await page.locator("[data-lens=dark]").count()) === 1, await status(page).innerText());
        await button(page, "Start again").click();
      }
      await solve(page, LEVELS[3]);
      await page.locator("[data-prism-status=solved]").waitFor();
      check(say("with the lens lit on the way, the fourth is solved"), (await page.locator("[data-lens=lit]").count()) === fourth.lenses.length);
      await button(page, "Next puzzle").click();
      const fifth = readLevel(LEVELS[4]);
      check(say("the fifth has a mirror that does not turn: it has no button, and the words say where it is"), (await mirrors(page).count()) === fifth.mirrors.filter((m) => !m.fixed).length && /A mirror that does not turn is at row 1, column 5\./.test(await page.locator("#prism-layout").innerText()));
      await solve(page, LEVELS[4]);
      await page.locator("[data-prism-status=solved]").waitFor();
      check(say("the last puzzle says all five are solved, and offers the first again"), (await status(page).innerText()).endsWith("All five puzzles are solved.") && (await button(page, "First puzzle").count()) === 1 && (await stored(page)).best.every((n, i) => n === LEVELS[i].par || i === 1), await status(page).innerText());
      await button(page, "First puzzle").click();
      check(say("First puzzle goes back to the start, with everything still solved"), (await title(page).innerText()) === first.name && (await stored(page)).best.length === 5);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const keysUsed = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("prism")));
      check(say("no sideways scrolling, and nothing stored but progress"), overflow <= 0 && keysUsed.join() === KEY, `${overflow}, ${keysUsed.join()}`);
      check(say("no page or console error"), errors.length === 0, errors.join(" | "));
    });
  }

  // Stored progress that is wrong in every way becomes a fresh start; a locked puzzle is never opened by it.
  await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, async (page, errors) => {
    for (const junk of ["not json", "{\"level\":9,\"best\":\"x\"}", "[1,2,3]", "{\"level\":-1}"]) {
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [KEY, junk]);
      await page.goto(address, { waitUntil: "networkidle" });
      check(`prism: stored "${junk.slice(0, 18)}" opens the first puzzle, unsolved`, (await title(page).innerText()) === LEVELS[0].name && (await status(page).getAttribute("data-prism-status")) !== "solved" && (await page.locator("[data-prism-best]").count()) === 0);
    }
    check("prism: no page or console error with bad stored progress", errors.length === 0, errors.join(" | "));
  });

  // Motion: with it on, the mirror turns and the beam is drawn; with reduced motion nothing runs.
  for (const reducedMotion of ["no-preference", "reduce"]) {
    await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion }, async (page) => {
      await page.goto(address, { waitUntil: "networkidle" });
      await settled(page);
      await mirrors(page).first().click();
      // What moves on the board: the mirror, the beam and the ring. A button's colour fading under the pointer is not motion.
      const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.target?.closest("[data-prism-board] svg")).length);
      check(`prism motion ${reducedMotion}: ${reducedMotion === "reduce" ? "nothing animates" : "the turn and the beam animate"}`, reducedMotion === "reduce" ? running === 0 : running >= 2, String(running));
      await settled(page);
      check(`prism motion ${reducedMotion}: it ends solved either way`, (await status(page).getAttribute("data-prism-status")) === "solved");
    });
  }

  // Both themes: the beam, the pieces and the focus outline stand out from the bench.
  for (const theme of ["dark", "light"]) {
    await withPage(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce", colorScheme: theme }, async (page) => {
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(address, { waitUntil: "networkidle" });
      const ratios = await page.evaluate(() => {
        const lum = (css) => {
          const c = document.createElement("canvas").getContext("2d");
          c.fillStyle = css;
          c.fillRect(0, 0, 1, 1);
          const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
        const bench = getComputedStyle(document.querySelector("[data-prism-board]")).backgroundColor;
        const beam = getComputedStyle(document.querySelector("[data-beam]")).stroke;
        const piece = getComputedStyle(document.querySelector("[data-mirror]")).stroke;
        const signal = getComputedStyle(document.documentElement).getPropertyValue("--signal");
        return { beam: ratio(beam, bench), piece: ratio(piece, bench), focus: ratio(signal, bench) };
      });
      check(`prism ${theme}: the beam, the mirrors and the focus outline each stand 3:1 or more from the bench`, ratios.beam >= 3 && ratios.piece >= 3 && ratios.focus >= 3, JSON.stringify(ratios));
    });
  }
}
