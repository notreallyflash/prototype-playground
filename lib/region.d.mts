/** "YYYY-MM-DD": a date with no time and no time zone. */
export type CalendarDay = string;
/** A moment: ISO text with an offset, epoch milliseconds or a Date. */
export type Instant = string | number | Date;

export type RegionConfig = Readonly<{
  /** Numbers, money, sorting and the page's `lang`, e.g. "en-KW". */
  locale: string;
  /** Dates and times as text, e.g. "en-GB" for day first. */
  dateLocale: string;
  /** An IANA name such as "Asia/Kuwait", never an offset. */
  timeZone: string;
  /** ISO 4217, e.g. "KWD". */
  currency: string;
  /** Decimals always shown, and how many minor units make one: 3 is 1,000 fils to the dinar. */
  currencyDigits: number;
}>;

export type Region = Readonly<{
  config: RegionConfig;

  /** The calendar day an instant falls on in the region: "2026-12-31". */
  dayOf(instant: Instant): CalendarDay;
  /** The instant a calendar day begins in the region, as epoch ms. */
  startOfDay(day: CalendarDay): number;
  /** Milliseconds from an instant to the region's next midnight; a whole day at midnight itself. */
  msUntilNextDay(instant: Instant): number;

  /** An instant as text, on the region's clock. */
  formatInstant(instant: Instant, options: Intl.DateTimeFormatOptions): string;
  /** A calendar day as text. The day never shifts. */
  formatDay(day: CalendarDay, options: Intl.DateTimeFormatOptions): string;
  /** "14:00", always 24-hour. */
  formatTime(instant: Instant): string;

  /** "1,240" */
  formatNumber(value: number): string;
  /** Minor units as money: 1250 → "KWD 1.250" (the space doesn't break), or "1.250" with `code: false`. */
  formatMoney(minorUnits: number, options?: { code?: boolean }): string;
  /** Minor units for an input's value, with no code or separators: 1250 → "1.250". */
  moneyInput(minorUnits: number): string;
  /** An amount as typed ("1.250", "KWD 1,200") to minor units, or null when it isn't clearly one. */
  parseMoney(text: string): number | null;
  /** Typed digits without their thousands separators, or null when one is out of place: "1,200" → "1200", "1,20" → null. */
  ungroup(text: string): string | null;

  /** Sorts names: case and accents ignored, numbers read as numbers. */
  compare(a: string, b: string): number;
}>;

export declare const KUWAIT: RegionConfig;
export declare function createRegion(config: RegionConfig): Region;
export declare const region: Region;
