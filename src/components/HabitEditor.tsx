import { useEffect, useState } from "react";
import { useStore } from "../lib/store";
import type { Habit } from "../lib/types";
import { HABIT_ICONS, ICON_NAMES } from "../lib/icons";
import { WEEK_ORDER, WEEKDAY_LETTERS } from "../lib/date";
import { MAX_HABITS } from "../lib/presets";
import { Modal } from "./Overlay";
import { Field } from "./ui";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const TITLE_ID = "habit-editor-title";

export function HabitEditor({
  open,
  habit,
  onClose,
}: {
  open: boolean;
  habit: Habit | null;
  onClose: () => void;
}) {
  const { state, today, actions } = useStore();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("star");
  const [days, setDays] = useState<number[]>(ALL_DAYS);

  useEffect(() => {
    if (!open) return;
    if (habit) {
      setName(habit.name);
      setIcon(habit.icon);
      const current = habit.schedule.filter((s) => s.from <= today).pop();
      setDays(current?.days ?? ALL_DAYS);
    } else {
      setName("");
      setIcon("star");
      setDays(ALL_DAYS);
    }
  }, [open, habit, today]);

  const activeCount = state.habits.filter((h) => !h.archived).length;
  const atLimit = !habit && activeCount >= MAX_HABITS;
  const canSave = name.trim().length > 0 && days.length > 0 && !atLimit;

  const save = () => {
    if (!canSave) return;
    if (habit) {
      if (habit.name !== name.trim()) actions.renameHabit(habit.id, name);
      if (habit.icon !== icon) actions.setIcon(habit.id, icon);
      actions.setSchedule(habit.id, days);
    } else {
      actions.addHabit(name, icon, days);
    }
    onClose();
  };

  const toggleDay = (d: number) => {
    setDays((prev) => {
      const next = prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort();
      return next.length ? next : prev;
    });
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy={TITLE_ID} width={520}>
      <h2 className="modal-title" id={TITLE_ID}>
        {habit ? "Edit habit" : "New habit"}
      </h2>

      <Field label="Name" htmlFor="habit-name">
        <input
          id="habit-name"
          className="input"
          value={name}
          maxLength={48}
          placeholder={habit ? habit.name : "Read 10 pages"}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
        />
      </Field>

      <Field label="Icon">
        <div className="icon-grid" role="listbox" aria-label="Habit icon">
          {ICON_NAMES.map((key) => {
            const Icon = HABIT_ICONS[key];
            return (
              <button
                key={key}
                type="button"
                role="option"
                aria-selected={icon === key}
                aria-label={key}
                className="icon-choice"
                data-active={icon === key}
                onClick={() => setIcon(key)}
              >
                <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Days" hint="Changes apply from today forward.">
        <div className="day-chips" role="group" aria-label="Schedule days">
          {WEEK_ORDER.map((d) => (
            <button
              key={d}
              type="button"
              className="day-chip"
              aria-pressed={days.includes(d)}
              data-active={days.includes(d)}
              aria-label={["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d]}
              onClick={() => toggleDay(d)}
            >
              {WEEKDAY_LETTERS[d]}
            </button>
          ))}
        </div>
      </Field>

      {atLimit ? <p className="field-hint">Twelve active habits is the limit.</p> : null}

      <div className="modal-actions">
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-primary" onClick={save} disabled={!canSave}>
          {habit ? "Save" : "Add habit"}
        </button>
      </div>
    </Modal>
  );
}
