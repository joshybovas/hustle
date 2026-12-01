import { language, localeOf, t } from "./i18n";

export const MS_DAY = 86_400_000;

type Names = {
  months: string[];
  short: string[];
  weekLong: string[];
  weekShort: string[];
};

const cache = new Map<string, Names>();

const cap = (word: string) => (word ? word[0].toUpperCase() + word.slice(1) : word);

function names(): Names {
  const lang = language();
  const hit = cache.get(lang);
  if (hit) return hit;
  const locale = localeOf(lang);
  const months = Array.from({ length: 12 }, (_, i) =>
    cap(new Intl.DateTimeFormat(locale, { month: "long" }).format(new Date(2024, i, 1))),
  );
  const short = Array.from({ length: 12 }, (_, i) =>
    cap(new Intl.DateTimeFormat(locale, { month: "short" }).format(new Date(2024, i, 1))).replace(/\.$/, ""),
  );
  const weekLong = Array.from({ length: 7 }, (_, i) =>
    cap(new Intl.DateTimeFormat(locale, { weekday: "long" }).format(new Date(2024, 0, 7 + i))),
  );
  const weekShort = Array.from({ length: 7 }, (_, i) =>
    cap(new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2024, 0, 7 + i))).replace(/\.$/, ""),
  );
  const built = { months, short, weekLong, weekShort };
  cache.set(lang, built);
  return built;
}

export const monthName = (index: number): string => names().months[index] ?? "";
export const monthShort = (index: number): string => names().short[index] ?? "";
export const monthShortList = (): string[] => names().short;
export const weekdayName = (day: number): string => names().weekLong[day] ?? "";
/** One letter for the narrow calendar headers. */
export const weekdayLetter = (day: number): string => (names().weekShort[day] ?? "").slice(0, 1);

/** Monday-first order used by schedule chips and week bars. */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const pad2 = (n: number) => String(n).padStart(2, "0");

export function iso(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(): string {
  return iso(new Date());
}

export function addDays(s: string, n: number): string {
  const d = parseISO(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / MS_DAY);
}

export function weekdayOf(s: string): number {
  return parseISO(s).getDay();
}

export function monthKey(s: string): string {
  return s.slice(0, 7);
}

export function monthDates(year: number, month: number): string[] {
  const count = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: count }, (_, i) => iso(new Date(year, month, i + 1)));
}

export function monthTitle(year: number, month: number): string {
  return `${monthName(month)} ${year}`;
}

export function dayLabel(s: string): string {
  const d = parseISO(s);
  return `${monthName(d.getMonth())} ${d.getDate()}`;
}

export function fullDayLabel(s: string): string {
  const d = parseISO(s);
  return `${weekdayName(d.getDay())}, ${monthName(d.getMonth())} ${d.getDate()}`;
}

/** Monday of the week containing `s`. */
export function startOfWeek(s: string): string {
  const day = weekdayOf(s);
  const back = (day + 6) % 7;
  return addDays(s, -back);
}

export function shiftMonth(year: number, month: number, delta: number): [number, number] {
  const d = new Date(year, month + delta, 1);
  return [d.getFullYear(), d.getMonth()];
}

export function isFuture(date: string, today: string): boolean {
  return date > today;
}

export function greeting(hour: number): string {
  if (hour < 5) return t("Good night");
  if (hour < 12) return t("Good morning");
  if (hour < 18) return t("Good afternoon");
  return t("Good evening");
}

export function timeLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const at = new Date(2024, 0, 1, h, m);
  return new Intl.DateTimeFormat(localeOf(language()), {
    hour: "numeric",
    minute: "2-digit",
  }).format(at);
}
