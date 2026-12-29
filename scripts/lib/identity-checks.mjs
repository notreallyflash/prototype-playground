// Field Notes checks for check:ui (D-19, docs/design/FIELD_NOTES_PLAN.md §12).
// Everything is measured in the browser from rendered, computed colours,
// composited over whatever is behind each element, not read from CSS source.

const SIZES = [["mobile", { width: 375, height: 740 }], ["desktop", { width: 1280, height: 800 }]];
const THEMES = ["dark", "light"];

/** Expected token values, as CSS colours; compared after the browser renders them. */
export const TOKENS = {
  dark: { background: "oklch(0.165 0.006 70)", signal: "oklch(0.76 0.155 55)" },
  light: { background: "oklch(0.975 0.008 85)", signal: "oklch(0.52 0.15 42)" },
};

/** Installs helpers in the page: window.__fn.rgb, .bg, .contrast, .textContrast. */
export function installHelpers() {
  if (window.__fn) return;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  /** Any CSS colour → [r, g, b, a] (a in 0–1), as the browser draws it. */
  const rgba = (css) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, bottom) => {
    const a = top[3];
    return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
  };
  /** What is drawn behind an element: its own and its ancestors' backgrounds, composited. */
  const bg = (el) => {
    const layers = [];
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const c = rgba(getComputedStyle(node).backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] >= 1) break;
    }
    let result = [255, 255, 255, 1];
    for (const layer of layers.reverse()) result = over(layer, result);
    return result;
  };
  const lum = ([r, g, b]) => {
    const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  /** Contrast of an element's text (with opacity) against what's behind it. */
  const textContrast = (el) => {
    const back = bg(el);
    const style = getComputedStyle(el);
    let color = rgba(style.color);
    let opacity = 1;
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
    color = [...color.slice(0, 3), color[3] * opacity];
    return ratio(over(color, back), back);
  };
  /** Contrast of an outline colour against what's behind the element's parent. */
  const outlineContrast = (el) => {
    const back = bg(el.parentElement ?? el);
    return ratio(over(rgba(getComputedStyle(el).outlineColor), back), back);
  };
  window.__fn = { rgba, bg, ratio, textContrast, outlineContrast };
}

/**
 * Tabs through the page from the top and returns each stop: its name and the
 * focus outline of the element that shows it. That is the focused element,
 * or, when it is visually hidden (Base UI's slider input), its nearest visible
 * ancestor: an outline on a clipped element is never seen.
 */
async function focusWalk(page, limit = 60) {
  await page.evaluate(() => document.activeElement?.blur());
  const stops = [];
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(async () => {
      const el = document.activeElement;
      if (!el || el === document.body || el.dataset.fnSeen) return null;
      el.dataset.fnSeen = "1";
      const hidden = (node) => {
        const s = getComputedStyle(node);
        const r = node.getBoundingClientRect();
        return /inset\(50%/.test(s.clipPath) || /^rect\(0/.test(s.clip) || r.width <= 1 || r.height <= 1;
      };
      let owner = el;
      while (owner.parentElement && hidden(owner)) owner = owner.parentElement;
      // transition-colors fades outline-color in too; measure where it settles.
      await Promise.all(owner.getAnimations().map((a) => a.finished.catch(() => {})));
      const s = getComputedStyle(owner);
      return {
        // Roughly the accessible name: aria-label, aria-labelledby, then text.
        name: (
          el.getAttribute("aria-label") ||
          (el.getAttribute("aria-labelledby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ") ||
          el.innerText ||
          el.getAttribute("placeholder") ||
          el.tagName
        ).trim().replace(/\s+/g, " ").slice(0, 30),
        style: s.outlineStyle,
        width: parseFloat(s.outlineWidth),
        contrast: s.outlineStyle === "none" ? 0 : window.__fn.outlineContrast(owner),
      };
    });
    if (!info) break;
    stops.push(info);
  }
  await page.evaluate(() => document.querySelectorAll("[data-fn-seen]").forEach((el) => delete el.dataset.fnSeen));
  return stops;
}

const badFocus = (stops) => stops.filter((s) => s.style === "none" || s.width < 2 || s.contrast < 3);

export async function identityChecks(browser, url, { check, withPage, slugs = [] }) {
  for (const theme of THEMES) {
    for (const [size, viewport] of SIZES) {
      const label = `identity ${theme} ${size}`;
      await withPage(browser, { viewport, colorScheme: theme, reducedMotion: "reduce" }, async (page, errors) => {
        // No stored theme for dark: the default must be ink from the first paint.
        await page.addInitScript((t) => {
          if (t === "light") localStorage.setItem("theme", "light");
          document.addEventListener("DOMContentLoaded", () => {
            window.__firstBackground = getComputedStyle(document.body).backgroundColor;
            window.__firstDark = document.documentElement.classList.contains("dark");
          });
        }, theme);
        await page.goto(url, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(installHelpers);

        // Tokens and first paint
        const tokens = await page.evaluate(({ expected }) => {
          const { rgba } = window.__fn;
          const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= (i === 3 ? 0.01 : 1));
          const root = getComputedStyle(document.documentElement);
          return {
            background: same(rgba(getComputedStyle(document.body).backgroundColor), rgba(expected.background)),
            signal: same(rgba(root.getPropertyValue("--signal")), rgba(expected.signal)),
            first: same(rgba(window.__firstBackground ?? "transparent"), rgba(expected.background)),
            firstDark: window.__firstDark,
          };
        }, { expected: TOKENS[theme] });
        check(`${label}: page and signal colours are the Field Notes tokens`, tokens.background && tokens.signal, JSON.stringify(tokens));
        check(`${label}: the first paint is already ${theme === "dark" ? "ink" : "paper"} (no flash)`, tokens.first && tokens.firstDark === (theme === "dark"), JSON.stringify(tokens));

        // Fonts
        const fonts = await page.evaluate(() => {
          const loaded = [...document.fonts].filter((f) => f.status === "loaded");
          const families = new Set(loaded.map((f) => f.family.replace(/["']/g, "")));
          const coversNumero = loaded.some((f) => /JetBrains Mono/.test(f.family) && f.unicodeRange.split(",").some((r) => {
            const [a, b = a] = r.trim().replace(/^U\+/i, "").split("-").map((h) => parseInt(h, 16));
            return 0x2116 >= a && 0x2116 <= b;
          }));
          const familyOf = (sel) => getComputedStyle(document.querySelector(sel)).fontFamily;
          return {
            families: [...families],
            h1: familyOf("h1"),
            body: familyOf("input[type=search]"),
            mono: familyOf("[data-entry-number]"),
            coversNumero,
          };
        });
        const has = (family) => fonts.families.some((f) => f.includes(family));
        check(`${label}: the three typefaces are loaded`, has("Bricolage Grotesque") && has("Instrument Sans") && has("JetBrains Mono"), fonts.families.join(", "));
        check(
          `${label}: heading, body and annotations use their typefaces`,
          fonts.h1.includes("Bricolage Grotesque") && fonts.body.includes("Instrument Sans") && fonts.mono.includes("JetBrains Mono"),
          JSON.stringify(fonts),
        );
        check(`${label}: the № sign comes from JetBrains Mono, not a fallback`, fonts.coversNumero);

        // Structure: one h1, the count matches the cards, every card numbered
        const structure = await page.evaluate(() => {
          const cards = [...document.querySelectorAll("main li a")];
          const count = /(\d+) entr(?:y|ies)/.exec(document.querySelector("[data-entry-count]")?.textContent ?? "")?.[1];
          return {
            h1: document.querySelectorAll("h1").length,
            cards: cards.length,
            count: Number(count),
            numbered: cards.every((a) => /№ \d{3,}/.test(a.querySelector("[data-entry-number] [aria-hidden]")?.textContent ?? "")),
            // The number is in each card's accessible description too.
            described: cards.every((a) => (a.getAttribute("aria-describedby") ?? "").split(" ").some((id) => /^Entry \d+$/.test(document.getElementById(id)?.querySelector(".sr-only")?.textContent ?? ""))),
          };
        });
        check(`${label}: one h1, the count matches the cards, every card shows its № number`, structure.h1 === 1 && structure.cards > 0 && structure.count === structure.cards && structure.numbered && structure.described, JSON.stringify(structure));

        // Text contrast on everything visible with text
        const lowText = await page.evaluate(() => {
          const { textContrast } = window.__fn;
          const out = [];
          for (const el of document.querySelectorAll("body *")) {
            if (!(el instanceof HTMLElement) || el.closest(".sr-only")) continue;
            const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
            const r = el.getBoundingClientRect();
            if (!own || r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
            const c = textContrast(el);
            if (c < 4.5) out.push(`${el.textContent.trim().slice(0, 24)}: ${c.toFixed(2)}`);
          }
          return out;
        });
        check(`${label}: every visible text is at least 4.5:1 against what's behind it`, lowText.length === 0, lowText.join("; "));

        // Keyboard: every control is reachable and shows a visible 2px focus outline
        const seen = await focusWalk(page, 30);
        const bad = badFocus(seen);
        const names = seen.map((s) => s.name).join(" → ");
        const reaches = ["Trail", "Light", "Dark", "System", "Search prototypes", "Motion Tuner"].every((n) => names.includes(n));
        check(`${label}: Tab reaches the header, theme, search, tags and cards`, reaches && seen.length >= 7, names);
        check(`${label}: every focused control shows a 2px outline at 3:1 or more`, seen.length > 0 && bad.length === 0, JSON.stringify(bad));
        const minFocus = Math.min(...seen.map((s) => s.contrast));

        // Hover tint and the selected tag
        const card = page.locator("main li a").first();
        const before = await card.evaluate((el) => getComputedStyle(el).backgroundColor);
        await card.hover();
        await page.waitForTimeout(50);
        const after = await card.evaluate((el) => getComputedStyle(el).backgroundColor);
        check(`${label}: a card tints on hover`, before !== after, `${before} → ${after}`);
        await page.mouse.move(0, 0);
        const tag = page.getByRole("group", { name: "Filter by tag" }).getByRole("button").first();
        await tag.click();
        await page.waitForTimeout(300); // the border fades in over 200 ms
        const selected = await tag.evaluate((el) => {
          const { rgba } = window.__fn;
          const s = getComputedStyle(el);
          const signal = rgba(getComputedStyle(document.documentElement).getPropertyValue("--signal"));
          const border = rgba(s.borderTopColor);
          return {
            pressed: el.getAttribute("aria-pressed"),
            signalBorder: border.slice(0, 3).every((v, i) => Math.abs(v - signal[i]) <= 1),
            thicker: s.boxShadow !== "none",
            contrast: window.__fn.textContrast(el),
          };
        });
        check(`${label}: a selected tag is pressed, with a double signal border and readable text`, selected.pressed === "true" && selected.signalBorder && selected.thicker && selected.contrast >= 4.5, JSON.stringify(selected));
        check(`${label}: no console errors`, errors.length === 0, errors.join(" | "));
        console.log(`      ${label}: lowest focus-ring contrast ${minFocus.toFixed(2)}:1 over ${seen.length} controls`);
      });
    }
  }

  // Every prototype page: each keyboard stop shows the one focus outline
  // (CLAUDE.md, Design system), including Trail's header and control panel.
  for (const slug of slugs) {
    for (const theme of THEMES) {
      for (const [size, viewport] of SIZES) {
        await withPage(browser, { viewport, colorScheme: theme, reducedMotion: "reduce" }, async (page) => {
          if (theme === "light") await page.addInitScript(() => localStorage.setItem("theme", "light"));
          await page.goto(`${url}/prototypes/${slug}`, { waitUntil: "networkidle" });
          await page.evaluate(installHelpers);
          const stops = await focusWalk(page);
          const bad = badFocus(stops);
          check(`identity ${theme} ${size}: /prototypes/${slug} shows a visible 2px focus outline at 3:1 or more on every stop`, stops.length > 0 && bad.length === 0, JSON.stringify(bad));
        });
      }
    }
  }

  // The prototype page header: number from sm: up, title always
  for (const [size, viewport] of SIZES) {
    await withPage(browser, { viewport }, async (page) => {
      await page.goto(`${url}/prototypes/motion-tuner`, { waitUntil: "networkidle" });
      const header = await page.evaluate(() => {
        const n = document.querySelector("header [data-entry-number]");
        const title = [...document.querySelectorAll("header span")].find((s) => s.textContent === "Motion Tuner");
        return {
          number: n ? getComputedStyle(n).display !== "none" : false,
          titleFits: title ? title.scrollWidth <= title.clientWidth : false,
          back: Boolean(document.querySelector('header a[href="/"]')),
        };
      });
      const numberOk = size === "desktop" ? header.number : !header.number;
      check(`identity ${size}: prototype header has the back link, the whole title${size === "desktop" ? " and the number" : ", no number"}`, header.back && header.titleFits && numberOk, JSON.stringify(header));
    });
  }

  // 404: one static page for everyone, with a way back to the root
  await withPage(browser, { viewport: SIZES[0][1] }, async (page) => {
    const res = await page.goto(`${url}/prototypes/does-not-exist`, { waitUntil: "networkidle" });
    const back = await page.getByRole("link", { name: "Back to Trail" }).getAttribute("href");
    check("identity: the 404 is \"Off the trail\" with a way back to /", res?.status() === 404 && (await page.getByRole("heading", { name: "Off the trail" }).count()) === 1 && back === "/");
  });
  await withPage(browser, { viewport: SIZES[0][1], signedOut: true }, async (page) => {
    const res = await page.goto(`${url}/p/does-not-exist`, { waitUntil: "networkidle" });
    const html = await page.content();
    check(
      "identity: a public 404 shows no gallery navigation and no number",
      res?.status() === 404 && !/all experiments|№|data-entry-number/.test(html),
      String(res?.status()),
    );
  });

  // Sign-in: text contrast and visible focus on the field
  for (const theme of THEMES) {
    await withPage(browser, { viewport: SIZES[1][1], colorScheme: theme, signedOut: true }, async (page) => {
      if (theme === "light") await page.addInitScript(() => localStorage.setItem("theme", "light"));
      await page.goto(`${url}/login`, { waitUntil: "networkidle" });
      await page.evaluate(installHelpers);
      const result = await page.evaluate(() => {
        const { textContrast, outlineContrast } = window.__fn;
        const field = document.querySelector("#password");
        field.focus();
        const s = getComputedStyle(field);
        return {
          heading: textContrast(document.querySelector("h1")),
          label: textContrast(document.querySelector("label")),
          button: textContrast(document.querySelector("button[type=submit]")),
          outline: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2 ? outlineContrast(field) : 0,
        };
      });
      check(`identity ${theme}: sign-in text at 4.5:1 or more, the field's focus visible at 3:1 or more`, result.heading >= 4.5 && result.label >= 4.5 && result.button >= 4.5 && result.outline >= 3, JSON.stringify(result));
    });
  }
}
