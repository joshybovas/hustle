import { useEffect, useMemo, useRef, useState } from "react";
import { StoreProvider, useStore } from "./lib/store";
import { IS_WOMEN, VARIANT } from "./lib/variant";
import { startOfWeek } from "./lib/date";
import type { Habit, Route } from "./lib/types";
import { NavProvider } from "./lib/nav";
import type { BurstKind } from "./lib/season";
import { onSeasonEffect } from "./lib/season";
import { t } from "./lib/i18n";
import { Dashboard } from "./components/Dashboard";
import { Setup } from "./components/Setup";
import { HabitEditor } from "./components/HabitEditor";
import { WeeklyReview } from "./components/WeeklyReview";
import { Burst } from "./components/Confetti";
import { HabitsScreen } from "./components/screens/HabitsScreen";
import { MoodScreen } from "./components/screens/MoodScreen";
import { YearScreen } from "./components/screens/YearScreen";
import { ProgressScreen } from "./components/screens/ProgressScreen";
import { DivineScreen } from "./components/screens/DivineScreen";
import { SettingsScreen } from "./components/screens/SettingsScreen";

function Shell() {
  const { state, today, actions } = useStore();
  const [route, setRoute] = useState<Route>("dashboard");
  const [editor, setEditor] = useState<{ open: boolean; habit: Habit | null }>({
    open: false,
    habit: null,
  });
  const [review, setReview] = useState(false);
  const [burst, setBurst] = useState<BurstKind | null>(null);
  const shownWeek = useRef("");

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.variant = VARIANT;
    root.dataset.theme = state.settings.theme;
    root.dataset.reduceEffects = String(state.settings.reduceEffects);
    root.lang = state.settings.language;
    root.dataset.platform = /Mac/i.test(navigator.userAgent) ? "macos" : "windows";
  }, [state.settings.theme, state.settings.reduceEffects, state.settings.language]);

  useEffect(() => onSeasonEffect(setBurst), []);

  /* weekly review: automatically once per week, reopenable any time */
  const week = startOfWeek(today);
  useEffect(() => {
    if (!state.setupComplete) return;
    if (state.settings.lastReviewWeek === week) return;
    if (shownWeek.current === week) return;
    shownWeek.current = week;
    if (state.habits.length) setReview(true);
    actions.patchSettings({ lastReviewWeek: week });
  }, [week, state.setupComplete, state.settings.lastReviewWeek, state.habits.length, actions]);

  useEffect(() => {
    if (route === "divine" && !(IS_WOMEN && state.settings.divineEnabled)) {
      setRoute("dashboard");
    }
  }, [route, state.settings.divineEnabled]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName) && e.key.toLowerCase() !== "n") {
        return;
      }
      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        setEditor({ open: true, habit: null });
      } else if (e.key === ",") {
        e.preventDefault();
        setRoute("settings");
      } else if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        actions.undo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [actions]);

  const nav = useMemo(
    () => ({
      route,
      go: (next: Route) => setRoute(next),
      divine: IS_WOMEN && state.settings.divineEnabled,
    }),
    [route, state.settings.divineEnabled],
  );

  if (!state.setupComplete) {
    return (
      <div className="app app-setup">
        <div className="window-drag" data-tauri-drag-region aria-hidden="true" />
        <Setup />
      </div>
    );
  }

  const openEditor = (habit: Habit | null) => setEditor({ open: true, habit });
  const closeEditor = () => setEditor({ open: false, habit: null });

  return (
    <div className="app">
      {/* Behind the pages, in front of the window background, so the glass
          buttons show the season through themselves. */}
      {burst ? <Burst kind={burst} onDone={() => setBurst(null)} /> : null}
      <div className="window-drag" data-tauri-drag-region aria-hidden="true" />
      <NavProvider value={nav}>
        <main className="main">
          <div className="screen-frame" key={route}>
            {route === "dashboard" ? (
              <Dashboard
                onOpenReview={() => setReview(true)}
                onEditHabit={openEditor}
                onAddHabit={() => openEditor(null)}
              />
            ) : null}
            {route === "habits" ? (
              <HabitsScreen onEdit={openEditor} onAdd={() => openEditor(null)} />
            ) : null}
            {route === "mood" ? <MoodScreen /> : null}
            {route === "year" ? <YearScreen /> : null}
            {route === "progress" ? <ProgressScreen /> : null}
            {route === "divine" ? <DivineScreen /> : null}
            {route === "settings" ? <SettingsScreen /> : null}
          </div>
        </main>
      </NavProvider>

      <HabitEditor open={editor.open} habit={editor.habit} onClose={closeEditor} />
      <WeeklyReview open={review} onClose={() => setReview(false)} />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
      <UndoPill />
    </StoreProvider>
  );
}

function UndoPill() {
  const { notice, actions } = useStore();
  if (!notice?.canUndo) return null;
  return (
    <div className="undo-pill" role="status">
      <span>{notice.text}.</span>
      <button type="button" className="undo-action" onClick={actions.undo}>
        {t("Undo")}
      </button>
      <button type="button" className="undo-close" aria-label={t("Dismiss")} onClick={actions.dismissNotice}>
        ×
      </button>
    </div>
  );
}
