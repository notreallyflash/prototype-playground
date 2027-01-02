// @ts-check
// Where Trail is: the only place that names a locale, a time zone or a
// currency. Plain JavaScript and Intl only, so Node's tests, the server and the
// browser all load it. Nothing here reads the device's language or time zone.
//
// Three kinds of time, never mixed:
//   an instant       a moment, kept in UTC. The zone matters only to show it or find its day.
//   a calendar day   "YYYY-MM-DD". It has no time zone, so it is never shifted.
//   a duration       a number of milliseconds or minutes. Never localised.
/** @import { CalendarDay, Instant, Region, RegionConfig } from "./region.mjs" */

/** @type {RegionConfig} */
export const KUWAIT = Object.freeze({
  locale: "en-KW",
  // Browsers and Node have no English for Kuwait: "en-KW" silently becomes US
  // English ("Dec 31, 2026", "02:05 PM"). Dates name British English instead.
  dateLocale: "en-GB",
  timeZone: "Asia/Kuwait",
  currency: "KWD",
  currencyDigits: 3,
});

/** Digits 0-9 and a 24-hour clock, whatever a locale would choose. @type {Intl.DateTimeFormatOptions} */
const CLOCK = { numberingSystem: "latn", hourCycle: "h23" };

/** @param {Instant} instant */
const toMs = (instant) => (typeof instant === "string" ? Date.parse(instant) : Number(instant));

/** @param {CalendarDay} day */
const utcMidnight = (day) => Date.parse(`${day}T00:00:00Z`);

/** @param {RegionConfig} config @returns {Region} */
export function createRegion(config) {
  const { locale, dateLocale, timeZone, currency, currencyDigits } = config;
  const scale = 10 ** currencyDigits;
  const amount = { minimumFractionDigits: currencyDigits, maximumFractionDigits: currencyDigits, numberingSystem: "latn" };

  const numbers = new Intl.NumberFormat(locale, { numberingSystem: "latn" });
  const amounts = new Intl.NumberFormat(locale, amount);
  // The code, not a symbol: a symbol differs between browsers.
  const money = new Intl.NumberFormat(locale, { ...amount, style: "currency", currency, currencyDisplay: "code" });
  const time = new Intl.DateTimeFormat(dateLocale, { ...CLOCK, timeZone, hour: "2-digit", minute: "2-digit" });
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
  // Read by part, never as text, so this one's locale is never seen.
  const clock = new Intl.DateTimeFormat("en-GB", {
    ...CLOCK,
    calendar: "gregory",
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const group = numbers.formatToParts(1_234_567).find((part) => part.type === "group")?.value ?? ",";
  const point = numbers.formatToParts(1.5).find((part) => part.type === "decimal")?.value ?? ".";
  const typedAmount = new RegExp(currencyDigits > 0 ? `^(\\d+)(?:\\.(\\d{1,${currencyDigits}}))?$` : "^(\\d+)$");

  /** One formatter for each set of options: making one takes far longer than using it. @type {Map<string, Intl.DateTimeFormat>} */
  const formats = new Map();
  /** @param {string} zone @param {Intl.DateTimeFormatOptions} options */
  const formatIn = (zone, options) => {
    const all = { ...options, ...CLOCK, timeZone: zone };
    const key = JSON.stringify(all);
    const format = formats.get(key) ?? new Intl.DateTimeFormat(dateLocale, all);
    formats.set(key, format);
    return format;
  };

  /** What the region's clocks say, as if that were UTC. @param {number} ms */
  const wallClock = (ms) => {
    /** @type {Record<string, string>} */
    const part = {};
    for (const { type, value } of clock.formatToParts(ms)) part[type] = value;
    return { day: `${part.year}-${part.month}-${part.day}`, ms: Date.parse(`${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}:${part.second}Z`) };
  };
  /** The zone's offset at a whole second, so daylight saving counts. @param {number} ms */
  const offsetAt = (ms) => wallClock(ms).ms - ms;

  /** @param {Instant} instant */
  const dayOf = (instant) => wallClock(toMs(instant)).day;

  /** @param {CalendarDay} day */
  const startOfDay = (day) => {
    const utc = utcMidnight(day);
    // The offset at UTC's midnight is only a first guess; the second is taken where it leads.
    return utc - offsetAt(utc - offsetAt(utc));
  };

  /** @param {string} text */
  const ungroup = (text) => {
    const [whole, ...decimals] = text.split(point);
    const [first, ...groups] = whole.split(group);
    if (decimals.some((part) => part.includes(group))) return null;
    if (groups.length > 0 && !(/^[+-]?[1-9]\d{0,2}$/.test(first) && groups.every((part) => /^\d{3}$/.test(part)))) return null;
    return [[first, ...groups].join(""), ...decimals].join(".");
  };

  return Object.freeze({
    config,
    dayOf,
    startOfDay,

    msUntilNextDay(instant) {
      const ms = toMs(instant);
      const next = new Date(utcMidnight(dayOf(ms)) + 86_400_000).toISOString().slice(0, 10);
      return startOfDay(next) - ms;
    },

    formatInstant: (instant, options) => formatIn(timeZone, options).format(toMs(instant)),
    // A calendar day read as UTC and shown in UTC can't move to the day before.
    formatDay: (day, options) => formatIn("UTC", options).format(utcMidnight(day)),
    formatTime: (instant) => time.format(toMs(instant)),

    formatNumber: (value) => numbers.format(value),
    formatMoney: (minorUnits, { code = true } = {}) => (code ? money : amounts).format(minorUnits / scale),
    moneyInput: (minorUnits) => (minorUnits / scale).toFixed(currencyDigits),

    parseMoney(text) {
      const typed = text.trim();
      const plain = ungroup(typed.toUpperCase().startsWith(currency) ? typed.slice(currency.length).trim() : typed);
      const match = plain === null ? null : typedAmount.exec(plain);
      if (!match) return null;
      const minorUnits = Number(match[1]) * scale + Number((match[2] ?? "").padEnd(currencyDigits, "0"));
      return Number.isSafeInteger(minorUnits) ? minorUnits : null;
    },

    ungroup,
    compare: collator.compare,
  });
}

/** Trail's own region. Another one is another config; this line chooses. */
export const region = createRegion(KUWAIT);
