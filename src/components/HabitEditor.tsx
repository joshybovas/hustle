import { useEffect, useState } from "react";
import { useStore } from "../lib/store";
import type { Habit } from "../lib/types";
import { HABIT_ICONS, ICON_NAMES } from "../lib/icons";
import { WEEK_ORDER, timeLabel, weekdayLetter, weekdayName } from "../lib/date";
import { t } from "../lib/i18n";
import { MAX_HABITS } from "../lib/presets";
import { Modal } from "./Overlay";
import { TimeWheel } from "./TimePicker";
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
  const [time, setTime] = useState<string | null>(null);
  const [timeOpen, setTimeOpen] = useState(false);
  const [draftTime, setDraftTime] = useState("07:00");

  useEffect(() => {
    if (!open) return;
    if (habit) {
      setName(habit.name);
      setIcon(habit.icon);
      const current = habit.schedule.filter((s) => s.from <= today).pop();
      setDays(current?.days ?? ALL_DAYS);
      setTime(habit.time ?? null);
    } else {
      setName("");
      setIcon("star");
      setDays(ALL_DAYS);
      setTime(null);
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
      if ((habit.time ?? null) !== time) actions.setTime(habit.id, time);
    } else {
      actions.addHabit(name, icon, days, time ?? undefined);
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
        {habit ? t("Edit habit") : t("New habit")}
      </h2>

      <Field label={t("Name")} htmlFor="habit-name">
        <input
          id="habit-name"
          className="input"
          value={name}
          maxLength={48}
          placeholder={habit ? habit.name : t("Read 10 pages")}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
          }}
        />
      </Field>

      <Field label={t("Icon")}>
        <div className="icon-grid" role="listbox" aria-label={t("Icon")}>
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

      <Field label={t("Days")} hint={t("Changes apply from today forward.")}>
        <div className="day-chips" role="group" aria-label={t("Days")}>
          {WEEK_ORDER.map((d) => (
            <button
              key={d}
              type="button"
              className="day-chip"
              aria-pressed={days.includes(d)}
              data-active={days.includes(d)}
              aria-label={weekdayName(d)}
              onClick={() => toggleDay(d)}
            >
              {weekdayLetter(d)}
            </button>
          ))}
        </div>
      </Field>

      <Field label={t("Time (optional)")}>
        <div className="time-row">
          <button
            type="button"
            className="btn btn-quiet time-btn"
            data-empty={!time}
            onClick={() => {
              setDraftTime(time ?? "07:00");
              setTimeOpen(true);
            }}
          >
            {time ? timeLabel(time) : t("None")}
          </button>
          {time ? (
            <button type="button" className="link" onClick={() => setTime(null)}>
              {t("Clear")}
            </button>
          ) : null}
        </div>
      </Field>

      {atLimit ? <p className="field-hint">{t("Twelve active habits is the limit.")}</p> : null}

      <div className="modal-actions">
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          {t("Cancel")}
        </button>
        <button type="button" className="btn btn-primary" onClick={save} disabled={!canSave}>
          {habit ? t("Save") : t("Add habit")}
        </button>
      </div>

      <Modal
        open={timeOpen}
        onClose={() => setTimeOpen(false)}
        labelledBy="habit-time-title"
        width={340}
      >
        <h2 className="modal-title" id="habit-time-title">
          {t("Time (optional)")}
        </h2>
        <TimeWheel value={draftTime} onChange={setDraftTime} />
        <div className="modal-actions">
          <button type="button" className="btn btn-quiet" onClick={() => setTimeOpen(false)}>
            {t("Cancel")}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setTime(draftTime);
              setTimeOpen(false);
            }}
          >
            {t("Save")}
          </button>
        </div>
      </Modal>
    </Modal>
  );
}
