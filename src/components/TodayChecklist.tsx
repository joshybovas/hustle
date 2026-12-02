import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { useStore } from "../lib/store";
import type { Habit } from "../lib/types";
import { scheduledOn } from "../lib/score";
import { habitIcon } from "../lib/icons";
import { percent } from "../lib/format";
import { Checkmark, HabitTime, IconButton } from "./ui";
import { t } from "../lib/i18n";

export function TodayChecklist({ onEdit }: { onEdit: (habit: Habit) => void }) {
  const { state, today, done, actions } = useStore();
  const [quick, setQuick] = useState("");
  const habits = state.habits.filter((h) => scheduledOn(h, today));
  const completed = habits.filter((h) => done.has(`${h.id}|${today}`)).length;
  const pct = percent(completed, habits.length);

  return (
    <section className="card checklist" aria-label={t("Today")}>
      <header className="card-head">
        <h2 className="card-title">{t("Today")}</h2>
        <span className="card-figure tabular">{pct}%</span>
      </header>

      {habits.length === 0 ? (
        <p className="empty-sub slim">{t("Nothing scheduled today.")}</p>
      ) : (
        <ul className="check-list">
          {habits.map((habit) => {
            const Icon = habitIcon(habit.icon);
            const isDone = done.has(`${habit.id}|${today}`);
            return (
              <li key={habit.id} className="check-row" data-done={isDone}>
                <button
                  type="button"
                  className="check-btn"
                  aria-pressed={isDone}
                  aria-label={`${habit.name}, ${t(isDone ? "done" : "not done")}`}
                  onClick={() => actions.toggleMark(habit.id, today)}
                >
                  <Checkmark />
                </button>
                <Icon size={15} strokeWidth={1.5} className="row-icon" aria-hidden="true" />
                <span className="check-text">
                  <span className="check-name">{habit.name}</span>
                  <HabitTime time={habit.time} />
                </span>
                <IconButton
                  label={t("Edit {name}", { name: habit.name })}
                  className="row-edit"
                  onClick={() => onEdit(habit)}
                >
                  <Pencil size={14} strokeWidth={1.5} aria-hidden="true" />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}

      <form
        className="quick-add"
        onSubmit={(e) => {
          e.preventDefault();
          const name = quick.trim();
          if (!name) return;
          actions.addHabit(name, "star", [0, 1, 2, 3, 4, 5, 6]);
          setQuick("");
        }}
      >
        <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
        <input
          className="quick-input"
          value={quick}
          placeholder={t("Add a habit")}
          aria-label={t("Quick add habit")}
          maxLength={48}
          onChange={(e) => setQuick(e.target.value)}
        />
      </form>
    </section>
  );
}
