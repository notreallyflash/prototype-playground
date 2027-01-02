// @ts-check
// Finds a day at the end of a task line. Clear phrases are `sure` and get
// applied; anything that could be part of the title is only offered.
// Pure: today is passed in.
import { addDays, isDay, weekday } from "../../../components/nightwire/dates.mjs";
/** @import { DayPhrase } from "./day-phrase.mjs" */

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
/** @type {Record<string, number>} */
const SHORT = { sun: 0, mon: 1, tue: 2, tues: 2, wed: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6 };
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

const words = (/** @type {string} */ list) => new Set(list.split(" "));
/** Everyday words as well as days: "Get some sun", "They wed". */
const ALSO_WORDS = words("sun sat wed");
/** After these a day means something else, or repeats: "Every Monday", "Black Friday". */
const NEVER_AFTER = words(
  "every each other last past previous since first second third fourth yesterday not " +
  "black cyber good super blue casual freaky manic ruby easter palm ash shrove maundy bloody usa",
);
/** These need the day to make sense: "Prepare for Monday", "Plan tomorrow". */
const NEEDS_NEXT = words(
  "for about of from until till before after than like to with within during through and or vs the a an is are was be " +
  "- – — & + re called named titled says saying birthday anniversary " +
  "back free off away open opens close closes closed start starts end ends " +
  "plan planning replan review reviewing prepare prep schedule reschedule organise organize discuss book cancel skip move block clear confirm check remember celebrate",
);
/** A number after these is theirs: "Finish chapter 3 mar". */
const NUMBERED = words("chapter version part day step phase section issue bug ticket room episode season week level page unit item number no invoice order");
/** The line is about a day, not due on it: "Check what happens on 1 jan". */
const QUESTIONS = words("what who when where why how which whether if");
/** After these, a capitalised day may be a title: "Read about a man called Thursday". */
const WORKS = words("watch rewatch read reread listen play sing hear");
const MARKERS = words("on by due");
/** Verbs that own the marker: "Stop by friday" is a visit. @type {Record<string, Set<string>>} */
const PHRASAL = { by: words("stop drop come swing stand pass go put"), on: words("log sign carry put go move hold turn switch"), due: words("") };

/** @param {string} word */
const clean = (word) => word.toLowerCase().replace(/[.,]+$/, "");
/** @param {string} word @returns {number} 0 is Sunday, -1 is not a weekday */
const readWeekday = (word) => (Object.hasOwn(SHORT, word) ? SHORT[word] : WEEKDAYS.indexOf(word));
/** @param {string} word @returns {number} 1–12, or 0 */
const readMonth = (word) => (word === "sept" ? 9 : MONTHS.findIndex((name) => name === word || name.slice(0, 3) === word) + 1);

/** The next one ahead, never today. @param {string} today @param {number} index */
const upcoming = (today, index) => addDays(today, (index - weekday(today) + 6) % 7 + 1);
/** The first day of next week. A week starts on Sunday, as it does in Kuwait. @param {string} today */
export const nextSunday = (today) => upcoming(today, 0);

/** @param {string} day @param {number} count the same day of a later month, or its last day */
function addMonths(day, count) {
  const [year, month, date] = day.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + count, 0));
  return last.toISOString().slice(0, 8) + String(Math.min(date, last.getUTCDate())).padStart(2, "0");
}

/**
 * Null when the words aren't a day; "wrong" when they are one that doesn't
 * exist, so that no part of it is read as another day.
 * @param {string[]} parts lower case @param {string} today
 * @returns {{ due: string, sure: boolean } | "wrong" | null}
 */
function readDay(parts, today) {
  const text = parts.join(" ");
  if (text === "today") return { due: today, sure: true };
  if (["tomorrow", "tmr", "tmrw"].includes(text)) return { due: addDays(today, 1), sure: true };
  if (text === "next week") return { due: nextSunday(today), sure: true };
  if (text === "next month") return { due: addMonths(`${today.slice(0, 7)}-01`, 1), sure: false };
  // This week's Saturday, its last day. On a Sunday that is the one ahead.
  if (text === "this weekend") return { due: addDays(nextSunday(today), -1), sure: true };
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return isDay(text) ? { due: text, sure: text >= today } : "wrong";

  const named = readWeekday(parts[parts.length - 1]);
  if (named !== -1 && parts.length === 1) return { due: upcoming(today, named), sure: !ALSO_WORDS.has(text) };
  if (named !== -1 && parts.length === 2) {
    // In next week, Sunday first, whether or not this week's has passed.
    if (parts[0] === "next") return { due: addDays(nextSunday(today), named), sure: true };
    if (parts[0] === "this") {
      // Sunday opens the week, so from Monday on "this sunday" can only mean the one ahead.
      const due = named === 0 && weekday(today) !== 0 ? nextSunday(today) : addDays(nextSunday(today), named - 7);
      return due < today ? "wrong" : { due, sure: !ALSO_WORDS.has(parts[1]) };
    }
  }

  // "Learn Spanish in 3 months" is as likely as "Call Sam in 3 days".
  const span = /^in (\w+) (day|week|month)s?$/.exec(text);
  if (span) {
    const count = /^\d{1,3}$/.test(span[1]) ? Number(span[1]) : /^an?$/.test(span[1]) ? 1 : NUMBERS.indexOf(span[1]);
    if (count < 1) return null;
    return { due: span[2] === "month" ? addMonths(today, count) : addDays(today, count * (span[2] === "week" ? 7 : 1)), sure: false };
  }
  return readDate(parts, today);
}

/** "5 jan", "Jan 5th 2027", "fri 1 january". @param {string[]} parts @param {string} today @returns {{ due: string, sure: boolean } | "wrong" | null} */
function readDate(parts, today) {
  const onWeekday = readWeekday(parts[0]);
  const rest = onWeekday === -1 ? parts : parts.slice(1);
  if (rest.length !== 2 && rest.length !== 3) return null;
  const dayFirst = /^\d/.test(rest[0]);
  const date = /^(\d{1,2})(st|nd|rd|th)?$/.exec(rest[dayFirst ? 0 : 1]);
  const month = readMonth(rest[dayFirst ? 1 : 0]);
  if (!date || !month || (rest.length === 3 && !/^\d{4}$/.test(rest[2]))) return null;

  const suffix = `-${String(month).padStart(2, "0")}-${date[1].padStart(2, "0")}`;
  const year = Number(today.slice(0, 4));
  // Without a year, the next one: up to eight years ahead for 29 February.
  const due = rest[2]
    ? rest[2] + suffix
    : Array.from({ length: 9 }, (_, ahead) => `${year + ahead}${suffix}`).find((day) => isDay(day) && day >= today);
  if (!due || !isDay(due) || (onWeekday !== -1 && weekday(due) !== onWeekday)) return "wrong";
  return { due, sure: due >= today };
}

/** How many words at the end say a time. Times aren't stored, so they stay in the title. @param {string[]} parts */
function timeLength(parts) {
  const last = parts[parts.length - 1] ?? "";
  const before = parts[parts.length - 2] ?? "";
  const length = /^(\d{1,2}(:\d{2})?[ap]m|\d{1,2}:\d{2})$/.test(last) ? 1 : /^[ap]m$/.test(last) && /^\d{1,2}(:\d{2})?$/.test(before) ? 2 : 0;
  return length > 0 && parts[parts.length - length - 1] === "at" ? length + 1 : length;
}

/** @param {string[]} line the words of a task @param {string} today @returns {DayPhrase | null} */
export function findDay(line, today) {
  const parts = line.map(clean);
  const end = parts.length - timeLength(parts);
  for (let length = Math.min(4, end); length > 0; length--) {
    const read = readDay(parts.slice(end - length, end), today);
    if (read === "wrong") return null;
    if (read) return place(line, parts, end - length, end, read, today);
  }
  return null;
}

/** Doubts that hold whatever comes right before the day. @param {string[]} line @param {string[]} parts @param {number} first */
function isAboutADay(line, parts, first) {
  const capital = /^\p{Lu}/u.test(line[first]);
  return (
    parts.slice(0, first).some((word) => QUESTIONS.has(word)) ||
    ["name", "rename"].includes(parts[0]) ||
    (WORKS.has(parts[0]) && capital) ||
    // "Email Ana re: friday", "the best day of the week, friday"
    /[:;,("“]$/.test(line[first - 1]) ||
    (/^\d{1,2}$/.test(parts[first]) && NUMBERED.has(parts[first - 1]))
  );
}

/** Judges a day by the words before it. @param {string[]} line @param {string[]} parts @param {number} first @param {number} end @param {{ due: string, sure: boolean }} read @param {string} today @returns {DayPhrase | null} */
function place(line, parts, first, end, { due, sure }, today) {
  const relative = ["today", "tomorrow", "tmr", "tmrw", "next", "this", "in"].includes(parts[first]);
  let start = first;
  while (start > 0 && MARKERS.has(parts[start - 1]) && !PHRASAL[parts[start - 1]].has(parts[start - 2] ?? "")) {
    // "Reflect on today", "Work on next week".
    if (parts[start - 1] === "on" && relative) return { start: first, end, due, sure: false, keep: true };
    start--;
  }
  if (start === 0) return null;
  const before = parts[start - 1];
  if (isAboutADay(line, parts, first) && !NEVER_AFTER.has(before)) return { start, end, due, sure: false, keep: true };
  if (start < first) {
    // "by sun" and "due in 3 days" are clear. "The rent is due friday" needs its words.
    return { start, end, due, sure: due >= today, keep: ["is", "are", "was", "be"].includes(before) };
  }
  if (NEVER_AFTER.has(before)) return null;
  if (NEEDS_NEXT.has(before)) return { start, end, due, sure: false, keep: true };
  // Two capitals in a row look like a name: "Watch Freaky Friday", "USA Today".
  const capital = (/** @type {string} */ word) => /^\p{Lu}/u.test(word);
  const name = end - first === 1 && capital(line[first]) && capital(line[first - 1]);
  return { start, end, due, sure: sure && !name, keep: false };
}
