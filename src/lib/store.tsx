import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Cycle, Habit, Settings, State, Theme } from "./types";
import { startOfWeek, todayISO } from "./date";
import { loadRaw, saveRaw } from "./storage";
import { ensureNotifications, pushAutostart, pushReminder } from "./native";
import { isDone, scheduledOn } from "./score";
import { useNow } from "./motion";
import { IS_WOMEN } from "./variant";
import { detectLang, isLang, setLanguage, t } from "./i18n";

const SCHEMA_VERSION = 1;

export function defaultSettings(): Settings {
  return {
    language: detectLang(),
    reminderTime: "07:30",
    reminderEnabled: false,
    startAtLogin: false,
    theme: IS_WOMEN ? "blush" : "blush",
    reduceEffects: false,
    why: "",
    divineEnabled: false,
    lastReviewWeek: "",
    whyShownOn: "",
    whyDismissedOn: "",
  };
}

export function emptyState(): State {
  return {
    version: SCHEMA_VERSION,
    setupComplete: false,
    name: "",
    habits: [],
    marks: {},
    moods: {},
    notes: {},
    cycles: [],
    settings: defaultSettings(),
    updatedAt: new Date().toISOString(),
  };
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

/** Merges saved settings over the defaults and keeps the language valid. */
function settingsOf(saved: unknown, base: Settings): Settings {
  const merged = {
    ...base,
    ...(saved && typeof saved === "object" ? (saved as Partial<Settings>) : {}),
  };
  if (!isLang(merged.language)) merged.language = detectLang();
  return merged;
}

/** Accepts older or partial payloads without losing the user's own data. */
export function normalize(raw: unknown): State | null {
  if (!raw || typeof raw !== "object") return null;
  const input = raw as Partial<State>;
  if (!Array.isArray(input.habits)) return null;

  const habits: Habit[] = input.habits
    .filter((h): h is Habit => !!h && typeof h === "object" && typeof h.id === "string")
    .map((h) => ({
      id: h.id,
      name: typeof h.name === "string" ? h.name : "Habit",
      icon: typeof h.icon === "string" ? h.icon : "star",
      time:
        typeof h.time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(h.time) ? h.time : undefined,
      created: typeof h.created === "string" ? h.created : todayISO(),
      archived: typeof h.archived === "string" ? h.archived : undefined,
      schedule: Array.isArray(h.schedule)
        ? h.schedule
            .filter((s) => s && typeof s.from === "string" && Array.isArray(s.days))
            .map((s) => ({ from: s.from, days: s.days.filter((d) => d >= 0 && d <= 6) }))
        : [{ from: typeof h.created === "string" ? h.created : todayISO(), days: [0, 1, 2, 3, 4, 5, 6] }],
    }));

  const base = emptyState();
  return {
    version: SCHEMA_VERSION,
    setupComplete: input.setupComplete === true,
    name: typeof input.name === "string" ? input.name : "",
    habits,
    marks: input.marks && typeof input.marks === "object" ? input.marks : {},
    moods: input.moods && typeof input.moods === "object" ? input.moods : {},
    notes: input.notes && typeof input.notes === "object" ? input.notes : {},
    cycles: Array.isArray(input.cycles)
      ? input.cycles.filter((c): c is Cycle => !!c && typeof c.start === "string").map((c) => ({
          id: typeof c.id === "string" ? c.id : newId(),
          start: c.start,
          end: typeof c.end === "string" ? c.end : undefined,
          note: typeof c.note === "string" ? c.note : undefined,
        }))
      : [],
    settings: settingsOf(input.settings, base.settings),
    updatedAt: typeof input.updatedAt === "string" ? input.updatedAt : base.updatedAt,
  };
}

export type DraftHabit = { name: string; icon: string; days: number[] };

export type SetupPayload = {
  name: string;
  habits: DraftHabit[];
  reminderTime: string;
  why: string;
  startAtLogin: boolean;
  theme: Theme;
  replay: boolean;
};

type Notice = { text: string; canUndo: boolean };

type Actions = {
  toggleMark: (habitId: string, date: string) => void;
  setNote: (date: string, text: string) => void;
  setMood: (date: string, patch: { mood?: number; motivation?: number }) => void;
  addHabit: (name: string, icon: string, days: number[], time?: string) => void;
  renameHabit: (id: string, name: string) => void;
  setIcon: (id: string, icon: string) => void;
  setSchedule: (id: string, days: number[]) => void;
  setTime: (id: string, time: string | null) => void;
  archiveHabit: (id: string) => void;
  restoreHabit: (id: string) => void;
  deleteHabit: (id: string) => void;
  reorderHabits: (fromIndex: number, toIndex: number) => void;
  patchSettings: (patch: Partial<Settings>) => void;
  addCycle: (start: string) => void;
  setCycleEnd: (id: string, end: string) => void;
  setCycleNote: (id: string, note: string) => void;
  removeCycle: (id: string) => void;
  eraseCycles: () => void;
  finishSetup: (payload: SetupPayload) => void;
  replaySetup: () => void;
  replaceAll: (next: State) => void;
  undo: () => void;
  dismissNotice: () => void;
};

type StoreValue = {
  state: State;
  today: string;
  now: Date;
  done: Set<string>;
  actions: Actions;
  notice: Notice | null;
  canUndo: boolean;
};

const StoreContext = createContext<StoreValue | null>(null);

function stamp(state: State): State {
  return { ...state, updatedAt: new Date().toISOString() };
}

function withSchedule(habit: Habit, days: number[], from: string): Habit {
  const rest = habit.schedule.filter((s) => s.from !== from);
  return {
    ...habit,
    schedule: [...rest, { from, days: [...days].sort() }].sort((a, b) =>
      a.from.localeCompare(b.from),
    ),
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const now = useNow(20_000);
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");

  const undoRef = useRef<State | null>(null);
  const stateRef = useRef<State | null>(null);
  stateRef.current = state;
  const [canUndo, setCanUndo] = useState(false);
  const noticeTimer = useRef<number | null>(null);

  /* ---------- load ---------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      const raw = await loadRaw();
      let loaded: State | null = null;
      if (raw) {
        try {
          loaded = normalize(JSON.parse(raw));
        } catch {
          loaded = null;
        }
      }
      if (alive) setState(loaded ?? emptyState());
    })();
    return () => {
      alive = false;
    };
  }, []);

  /* ---------- persist (atomic through Rust, debounced) ---------- */
  useEffect(() => {
    if (!state) return;
    const id = window.setTimeout(() => {
      void saveRaw(JSON.stringify(state));
    }, 220);
    return () => window.clearTimeout(id);
  }, [state]);

  /* ---------- reminder payload for the Rust timer ---------- */
  const openToday = useMemo(() => {
    if (!state) return [] as string[];
    return state.habits
      .filter((h) => scheduledOn(h, today) && !isDone(state, h.id, today))
      .map((h) => h.name);
  }, [state, today]);

  /* Only these fields matter; keying on the whole state made every click
     rewrite the login item and re-arm the reminder. */
  const reminderBody = state?.settings.reminderEnabled ? openToday.join(", ") : "";
  const reminderTime = state?.settings.reminderTime ?? "";
  const setupComplete = state?.setupComplete ?? false;

  const askedPermission = useRef(false);

  useEffect(() => {
    if (!setupComplete) return;
    // An empty body disarms the timer on the Rust side, so the same call
    // covers "reminder switched off" and "nothing left open today".
    if (reminderBody && !askedPermission.current) {
      askedPermission.current = true;
      void ensureNotifications();
    }
    void pushReminder(reminderTime, reminderBody);
  }, [setupComplete, reminderTime, reminderBody]);

  const startAtLogin = state?.settings.startAtLogin ?? false;

  useEffect(() => {
    void pushAutostart(startAtLogin);
  }, [startAtLogin]);

  const flash = useCallback((text: string, canUndoIt: boolean) => {
    setNotice({ text, canUndo: canUndoIt });
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 6000);
  }, []);

  /** Captures the pre-mutation state so the notice can undo it. */
  const snapshot = useCallback(
    (label: string) => {
      const current = stateRef.current;
      if (!current) return;
      undoRef.current = current;
      setCanUndo(true);
      flash(label, true);
    },
    [flash],
  );

  const actions = useMemo<Actions>(() => {
    const patchHabit = (id: string, fn: (h: Habit) => Habit) =>
      setState((prev) =>
        prev
          ? stamp({ ...prev, habits: prev.habits.map((h) => (h.id === id ? fn(h) : h)) })
          : prev,
      );

    return {
      toggleMark(habitId, date) {
        setState((prev) => {
          if (!prev) return prev;
          const list = prev.marks[habitId] ?? [];
          const next = list.includes(date) ? list.filter((d) => d !== date) : [...list, date];
          return stamp({ ...prev, marks: { ...prev.marks, [habitId]: next.sort() } });
        });
      },

      setNote(date, text) {
        setState((prev) => {
          if (!prev) return prev;
          const notes = { ...prev.notes };
          if (text.trim()) notes[date] = text;
          else delete notes[date];
          return stamp({ ...prev, notes });
        });
      },

      setMood(date, patch) {
        setState((prev) => {
          if (!prev) return prev;
          const existing = prev.moods[date] ?? { mood: 5, motivation: 5 };
          return stamp({
            ...prev,
            moods: { ...prev.moods, [date]: { ...existing, ...patch } },
          });
        });
      },

      addHabit(name, icon, days, time) {
        const clean = name.trim();
        if (!clean) return;
        setState((prev) => {
          if (!prev) return prev;
          if (prev.habits.filter((h) => !h.archived).length >= 12) return prev;
          const habit: Habit = {
            id: newId(),
            name: clean,
            icon,
            time,
            created: today,
            schedule: [{ from: today, days: [...days].sort() }],
          };
          return stamp({ ...prev, habits: [...prev.habits, habit] });
        });
      },

      renameHabit(id, name) {
        const clean = name.trim();
        if (!clean) return;
        patchHabit(id, (h) => ({ ...h, name: clean }));
      },

      setIcon(id, icon) {
        patchHabit(id, (h) => ({ ...h, icon }));
      },

      setSchedule(id, days) {
        if (!days.length) return;
        patchHabit(id, (h) => withSchedule(h, days, today));
      },

      setTime(id, time) {
        patchHabit(id, (h) => {
          const next = { ...h };
          if (time) next.time = time;
          else delete next.time;
          return next;
        });
      },

      archiveHabit(id) {
        patchHabit(id, (h) => ({ ...h, archived: today }));
        flash(t("Archived"), false);
      },

      restoreHabit(id) {
        patchHabit(id, (h) => {
          const next = { ...h };
          delete next.archived;
          return withSchedule(next, h.schedule[h.schedule.length - 1]?.days ?? [0, 1, 2, 3, 4, 5, 6], today);
        });
      },

      deleteHabit(id) {
        snapshot(t("Deleted"));
        setState((prev) => {
          if (!prev) return prev;
          const marks = { ...prev.marks };
          delete marks[id];
          return stamp({ ...prev, habits: prev.habits.filter((h) => h.id !== id), marks });
        });
      },

      reorderHabits(fromIndex, toIndex) {
        setState((prev) => {
          if (!prev) return prev;
          const list = [...prev.habits];
          const [moved] = list.splice(fromIndex, 1);
          if (!moved) return prev;
          list.splice(toIndex, 0, moved);
          return stamp({ ...prev, habits: list });
        });
      },

      patchSettings(patch) {
        setState((prev) =>
          prev ? stamp({ ...prev, settings: { ...prev.settings, ...patch } }) : prev,
        );
      },

      addCycle(start) {
        setState((prev) =>
          prev
            ? stamp({
                ...prev,
                cycles: [...prev.cycles, { id: newId(), start }].sort((a, b) =>
                  a.start.localeCompare(b.start),
                ),
              })
            : prev,
        );
      },

      setCycleEnd(id, end) {
        setState((prev) =>
          prev
            ? stamp({
                ...prev,
                cycles: prev.cycles.map((c) =>
                  c.id === id ? { ...c, end: end >= c.start ? end : c.start } : c,
                ),
              })
            : prev,
        );
      },

      setCycleNote(id, note) {
        setState((prev) =>
          prev
            ? stamp({
                ...prev,
                cycles: prev.cycles.map((c) =>
                  c.id === id ? { ...c, note: note.trim() || undefined } : c,
                ),
              })
            : prev,
        );
      },

      removeCycle(id) {
        setState((prev) =>
          prev ? stamp({ ...prev, cycles: prev.cycles.filter((c) => c.id !== id) }) : prev,
        );
      },

      eraseCycles() {
        setState((prev) => (prev ? stamp({ ...prev, cycles: [] }) : prev));
      },

      finishSetup(payload) {
        setState((prev) => {
          if (!prev) return prev;
          const existing = new Map(
            prev.habits.filter((h) => !h.archived).map((h) => [h.name.toLowerCase(), h]),
          );
          const habits = [...prev.habits];

          for (const draft of payload.habits) {
            const name = draft.name.trim();
            if (!name) continue;
            const match = existing.get(name.toLowerCase());
            if (match) {
              const idx = habits.findIndex((h) => h.id === match.id);
              if (idx >= 0) habits[idx] = withSchedule(habits[idx], draft.days, today);
            } else if (habits.filter((h) => !h.archived).length < 12) {
              habits.push({
                id: newId(),
                name,
                icon: draft.icon,
                created: today,
                schedule: [{ from: today, days: [...draft.days].sort() }],
              });
            }
          }

          return stamp({
            ...prev,
            setupComplete: true,
            name: payload.name.trim(),
            habits,
            settings: {
              ...prev.settings,
              reminderTime: payload.reminderTime,
              reminderEnabled: true,
              why: payload.why.trim(),
              startAtLogin: payload.startAtLogin,
              theme: IS_WOMEN ? payload.theme : prev.settings.theme,
              lastReviewWeek: payload.replay ? prev.settings.lastReviewWeek : startOfWeek(today),
            },
          });
        });
      },

      replaySetup() {
        setState((prev) => (prev ? stamp({ ...prev, setupComplete: false }) : prev));
      },

      replaceAll(next) {
        const current = stateRef.current;
        undoRef.current = current ?? null;
        setCanUndo(!!current);
        setState(stamp({ ...next, setupComplete: true }));
        flash(t("Backup restored"), true);
      },

      undo() {
        const prev = undoRef.current;
        if (!prev) return;
        setState(prev);
        undoRef.current = null;
        setCanUndo(false);
        setNotice(null);
      },

      dismissNotice() {
        setNotice(null);
      },
    };
  }, [flash, snapshot, today]);

  const done = useMemo(() => {
    const set = new Set<string>();
    if (!state) return set;
    for (const [habitId, dates] of Object.entries(state.marks)) {
      for (const date of dates) set.add(`${habitId}|${date}`);
    }
    return set;
  }, [state]);

  const value = useMemo<StoreValue | null>(() => {
    if (!state) return null;
    return { state, today, now, done, actions, notice, canUndo };
  }, [state, today, now, done, actions, notice, canUndo]);

  if (!value) return <div className="boot" aria-busy="true" />;

  // Kept in step here, so every child renders with the same language.
  setLanguage(isLang(value.state.settings.language) ? value.state.settings.language : "en");

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
