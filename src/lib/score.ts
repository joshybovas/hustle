import type { CellState, Habit, State } from "./types";
import { addDays, diffDays, weekdayOf } from "./date";

/** Schedule in force on `date` — later entries win. */
export function daysFor(habit: Habit, date: string): number[] {
  let days: number[] | null = null;
  for (const entry of habit.schedule) {
    if (entry.from <= date) days = entry.days;
  }
  if (days === null) days = habit.schedule[0]?.days ?? [];
  return days;
}

export function isActiveOn(habit: Habit, date: string): boolean {
  if (date < habit.created) return false;
  if (habit.archived && date >= habit.archived) return false;
  return true;
}

export function scheduledOn(habit: Habit, date: string): boolean {
  return isActiveOn(habit, date) && daysFor(habit, date).includes(weekdayOf(date));
}

export function cellState(
  habit: Habit,
  date: string,
  today: string,
  done: boolean,
): CellState {
  if (date < habit.created) return "blank";
  if (!isActiveOn(habit, date)) return "blank";
  if (!scheduledOn(habit, date)) return "off";
  if (done) return "done";
  if (date === today) return "today";
  if (date > today) return "upcoming";
  return "missed";
}

export function isDone(state: State, habitId: string, date: string): boolean {
  return (state.marks[habitId] ?? []).includes(date);
}

export type DayCount = { scheduled: number; done: number; rate: number };

export function completionOn(state: State, date: string): DayCount {
  let scheduled = 0;
  let done = 0;
  for (const habit of state.habits) {
    if (!scheduledOn(habit, date)) continue;
    scheduled += 1;
    if (isDone(state, habit.id, date)) done += 1;
  }
  return { scheduled, done, rate: scheduled ? done / scheduled : 0 };
}

export function rangeStats(state: State, from: string, to: string): DayCount {
  let scheduled = 0;
  let done = 0;
  for (let d = from, i = 0; d <= to && i < 4000; d = addDays(d, 1), i += 1) {
    const c = completionOn(state, d);
    scheduled += c.scheduled;
    done += c.done;
  }
  return { scheduled, done, rate: scheduled ? done / scheduled : 0 };
}

/** Closed days only: yesterday backwards. `today` itself never counts. */
export function closedRange(today: string, days: number): string[] {
  const out: string[] = [];
  for (let i = 1; i <= days; i += 1) out.push(addDays(today, -i));
  return out;
}

export type Streak = { current: number; best: number };

export function streakOf(state: State, habit: Habit, today: string): Streak {
  const lastActive = habit.archived ? addDays(habit.archived, -1) : today;
  const lastDay = lastActive < today ? lastActive : today;

  // Current: walk back over scheduled days; today being open keeps yesterday's streak.
  let current = 0;
  let cursor = lastDay;
  let guard = 0;
  while (cursor >= habit.created && guard < 1500) {
    guard += 1;
    if (scheduledOn(habit, cursor)) {
      if (isDone(state, habit.id, cursor)) {
        current += 1;
      } else if (cursor !== today) {
        break;
      }
    }
    cursor = addDays(cursor, -1);
  }

  // Best: longest consecutive run of done scheduled days.
  let best = 0;
  let run = 0;
  let day = habit.created;
  guard = 0;
  while (day <= lastDay && guard < 2000) {
    guard += 1;
    if (scheduledOn(habit, day)) {
      if (isDone(state, habit.id, day)) {
        run += 1;
        if (run > best) best = run;
      } else if (day !== today) {
        run = 0;
      }
    }
    day = addDays(day, 1);
  }

  return { current, best: Math.max(best, current) };
}

export function perfectDays(state: State, today: string, window = 30): number {
  let count = 0;
  for (const date of closedRange(today, window)) {
    const c = completionOn(state, date);
    if (c.scheduled > 0 && c.done === c.scheduled) count += 1;
  }
  return count;
}

export type Score = {
  score: number | null;
  recent: number;
  solid: number;
  momentum: number;
  tracked: number;
  solidDays: number;
};

/**
 * PRD 6.5 — closed days only, last 30 days, scheduled habits only.
 * recent  60%: completion with weights halving every 7 days
 * solid   25%: share of tracked days at or above 70%
 * momentum 15%: mean current streak capped at 21, over 21
 */
export function scoreAsOf(state: State, endExclusive: string, today: string): Score {
  let weightSum = 0;
  let weighted = 0;
  let tracked = 0;
  let solidDays = 0;

  for (let i = 0; i < 30; i += 1) {
    const date = addDays(endExclusive, -(i + 1));
    const c = completionOn(state, date);
    if (c.scheduled === 0) continue;
    tracked += 1;
    const weight = Math.pow(0.5, i / 7);
    weightSum += weight;
    weighted += weight * c.rate;
    if (c.rate >= 0.7) solidDays += 1;
  }

  const recent = weightSum ? weighted / weightSum : 0;
  const solid = tracked ? solidDays / tracked : 0;

  const activeHabits = state.habits.filter((h) => isActiveOn(h, today));
  const momentum =
    activeHabits.length === 0
      ? 0
      : activeHabits.reduce(
          (sum, h) => sum + Math.min(21, streakOf(state, h, today).current) / 21,
          0,
        ) / activeHabits.length;

  const raw = 0.6 * recent + 0.25 * solid + 0.15 * momentum;
  return {
    score: tracked >= 7 ? Math.round(raw * 100) : null,
    recent,
    solid,
    momentum,
    tracked,
    solidDays,
  };
}

export function currentScore(state: State, today: string): Score {
  return scoreAsOf(state, today, today);
}

export function previousWeekScore(state: State, today: string): Score {
  return scoreAsOf(state, addDays(today, -7), today);
}

export function scoreChange(state: State, today: string): number {
  const now = currentScore(state, today);
  const prev = previousWeekScore(state, today);
  if (now.score === null || prev.score === null) return 0;
  return now.score - prev.score;
}

export type WeekDay = { date: string; scheduled: number; done: number; rate: number; isToday: boolean };

export function weekStats(state: State, today: string): WeekDay[] {
  const monday = addDays(today, -((weekdayOf(today) + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const c = completionOn(state, date);
    return { date, ...c, isToday: date === today };
  });
}

export function monthCompletion(state: State, today: string): DayCount {
  const [y, m] = today.split("-").map(Number);
  const from = `${y}-${String(m).padStart(2, "0")}-01`;
  return rangeStats(state, from, today);
}

export function avgMood(state: State, today: string, window = 7): number | null {
  const values: number[] = [];
  for (const date of closedRange(today, window).concat(today)) {
    const entry = state.moods[date];
    if (entry) values.push(entry.mood);
  }
  if (!values.length) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

/** Share of scheduled days done for one habit over a range. */
export function habitRange(state: State, habit: Habit, from: string, to: string): DayCount {
  let scheduled = 0;
  let done = 0;
  for (let d = from, i = 0; d <= to && i < 4000; d = addDays(d, 1), i += 1) {
    if (!scheduledOn(habit, d)) continue;
    scheduled += 1;
    if (isDone(state, habit.id, d)) done += 1;
  }
  return { scheduled, done, rate: scheduled ? done / scheduled : 0 };
}

export function trackedDays(state: State, today: string, window = 30): number {
  let n = 0;
  for (const date of closedRange(today, window)) {
    if (completionOn(state, date).scheduled > 0) n += 1;
  }
  return n;
}

export function ageOf(habit: Habit, today: string): number {
  return diffDays(today, habit.created) + 1;
}
