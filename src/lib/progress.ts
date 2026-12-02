import type { State } from "./types";
import { addDays, diffDays, startOfWeek } from "./date";
import { completionOn, type DayCount } from "./score";

/** A closed span of days; from === to means a single day. */
export type DateRange = { id: string; from: string; to: string };

export type RangeKind =
  | "week"
  | "month"
  | "year"
  | "lastYear"
  | "twoYears"
  | "fiveYears"
  | "all";

export const RANGE_KINDS: RangeKind[] = [
  "week",
  "month",
  "year",
  "lastYear",
  "twoYears",
  "fiveYears",
  "all",
];

/** The first day any habit existed, so "all time" does not run to the year 1. */
export function earliestDay(state: State, today: string): string {
  let first = today;
  for (const habit of state.habits) {
    if (habit.created < first) first = habit.created;
  }
  return first;
}

export function presetRange(kind: RangeKind, today: string, earliest: string): DateRange {
  const year = Number(today.slice(0, 4));
  const jan = (y: number) => `${y}-01-01`;
  const dec = (y: number) => `${y}-12-31`;

  switch (kind) {
    case "week":
      return { id: kind, from: startOfWeek(today), to: today };
    case "month":
      return { id: kind, from: `${today.slice(0, 7)}-01`, to: today };
    case "year":
      return { id: kind, from: jan(year), to: today };
    case "lastYear":
      return { id: kind, from: jan(year - 1), to: dec(year - 1) };
    case "twoYears":
      return { id: kind, from: jan(year - 1), to: today };
    case "fiveYears":
      return { id: kind, from: jan(year - 4), to: today };
    case "all":
      return { id: kind, from: earliest, to: today };
  }
}

/** Every day covered by the ranges, sorted and without repeats. */
export function daysOf(ranges: DateRange[], cap = 9000): string[] {
  const seen = new Set<string>();
  for (const range of ranges) {
    if (range.to < range.from) continue;
    for (let d = range.from, i = 0; d <= range.to && seen.size < cap; d = addDays(d, 1), i += 1) {
      if (i > cap) break;
      seen.add(d);
    }
  }
  return [...seen].sort();
}

export function inRanges(date: string, ranges: DateRange[]): boolean {
  return ranges.some((range) => date >= range.from && date <= range.to);
}

export type ProgressStats = DayCount & {
  days: number;
  tracked: number;
  best: { date: string; rate: number } | null;
};

export function statsOfDays(state: State, days: string[]): ProgressStats {
  let scheduled = 0;
  let done = 0;
  let tracked = 0;
  let best: { date: string; rate: number } | null = null;

  for (const date of days) {
    const c = completionOn(state, date);
    if (!c.scheduled) continue;
    tracked += 1;
    scheduled += c.scheduled;
    done += c.done;
    if (!best || c.rate > best.rate) best = { date, rate: c.rate };
  }

  return {
    days: days.length,
    tracked,
    scheduled,
    done,
    rate: scheduled ? done / scheduled : 0,
    best,
  };
}

export type ProgressSeries = {
  from: string;
  to: string;
  values: (number | null)[];
  length: number;
  /** Days each point stands for: 1 by day, 7 once the span gets long. */
  step: number;
};

/**
 * One value per calendar day from the first to the last chosen day; days that
 * were not chosen (or had nothing scheduled) are gaps. Spans longer than a
 * year are averaged into weeks so the curve still reads as an area.
 */
export function seriesOfDays(state: State, days: string[]): ProgressSeries {
  if (!days.length) return { from: "", to: "", values: [], length: 0, step: 1 };

  const from = days[0];
  const to = days[days.length - 1];
  const span = diffDays(to, from) + 1;
  const chosen = new Set(days);
  const step = span > 500 ? 7 : 1;

  const rateOf = (date: string): number | null => {
    const c = completionOn(state, date);
    return c.scheduled ? c.rate : null;
  };

  if (step === 1) {
    const values: (number | null)[] = [];
    for (let i = 0; i < span; i += 1) {
      const date = addDays(from, i);
      values.push(chosen.has(date) ? rateOf(date) : null);
    }
    return { from, to, values, length: span, step };
  }

  const buckets = Math.ceil(span / step);
  const values: (number | null)[] = [];
  for (let b = 0; b < buckets; b += 1) {
    let sum = 0;
    let count = 0;
    for (let i = 0; i < step; i += 1) {
      const date = addDays(from, b * step + i);
      if (date > to || !chosen.has(date)) continue;
      const rate = rateOf(date);
      if (rate === null) continue;
      sum += rate;
      count += 1;
    }
    values.push(count ? sum / count : null);
  }
  return { from, to, values, length: buckets, step };
}

export type YearRow = { year: number; stats: ProgressStats };

/** The selection broken down by calendar year, newest first. */
export function byYear(state: State, days: string[]): YearRow[] {
  const groups = new Map<number, string[]>();
  for (const date of days) {
    const year = Number(date.slice(0, 4));
    const list = groups.get(year);
    if (list) list.push(date);
    else groups.set(year, [date]);
  }
  return [...groups.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({ year, stats: statsOfDays(state, list) }));
}
