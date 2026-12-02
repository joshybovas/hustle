export type Variant = "men" | "women";

/** A schedule entry applies from `from` (inclusive) forward. */
export type ScheduleEntry = {
  from: string; // YYYY-MM-DD
  days: number[]; // 0 = Sunday … 6 = Saturday
};

export type Habit = {
  id: string;
  name: string;
  icon: string;
  /** Optional time of day, HH:MM. Habits without one are left off the timeline. */
  time?: string;
  created: string; // YYYY-MM-DD
  archived?: string; // YYYY-MM-DD, active strictly before this day
  schedule: ScheduleEntry[];
};

export type MoodEntry = { mood: number; motivation: number };

export type Cycle = {
  id: string;
  start: string; // YYYY-MM-DD
  end?: string; // YYYY-MM-DD
  note?: string;
};

export type Theme = "blush" | "lavender" | "sage" | "darkRose";

export type Settings = {
  language: string; // "en" | "es" | "fr" | "de" | "it" | "pt"
  reminderTime: string; // HH:MM
  reminderEnabled: boolean;
  startAtLogin: boolean;
  theme: Theme;
  reduceEffects: boolean;
  why: string;
  divineEnabled: boolean;
  lastReviewWeek: string; // Monday date of the week the review was last shown
  whyShownOn: string; // last day the why line was surfaced
  whyDismissedOn: string; // last day it was dismissed
};

export type State = {
  version: number;
  setupComplete: boolean;
  name: string;
  habits: Habit[];
  /** habitId -> list of done dates */
  marks: Record<string, string[]>;
  moods: Record<string, MoodEntry>;
  notes: Record<string, string>;
  cycles: Cycle[];
  settings: Settings;
  updatedAt: string;
};

export type CellState = "done" | "missed" | "today" | "upcoming" | "off" | "blank";

export type Route =
  | "dashboard"
  | "habits"
  | "mood"
  | "year"
  | "progress"
  | "divine"
  | "settings";
