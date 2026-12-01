import { useState } from "react";
import { Archive, Ellipsis, GripVertical, Plus, RotateCcw } from "lucide-react";
import { useStore } from "../../lib/store";
import type { Habit } from "../../lib/types";
import { WEEK_ORDER, dayLabel, weekdayLetter, weekdayName } from "../../lib/date";
import { t } from "../../lib/i18n";
import { daysFor } from "../../lib/score";
import { HABIT_ICONS, ICON_NAMES, habitIcon } from "../../lib/icons";
import { Modal, Popover } from "../Overlay";
import { IconButton } from "../ui";
import { Logo } from "../Logo";
import { NavRow } from "../NavRow";

export function HabitsScreen({
  onEdit,
  onAdd,
}: {
  onEdit: (habit: Habit) => void;
  onAdd: () => void;
}) {
  const { state, today, actions } = useStore();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [iconFor, setIconFor] = useState<{ id: string; el: HTMLElement } | null>(null);
  const [menuFor, setMenuFor] = useState<{ id: string; el: HTMLElement } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Habit | null>(null);

  const active = state.habits.filter((h) => !h.archived);
  const archived = state.habits.filter((h) => h.archived);

  const commitRename = (habit: Habit) => {
    if (renameValue.trim() && renameValue.trim() !== habit.name) {
      actions.renameHabit(habit.id, renameValue);
    }
    setRenaming(null);
  };

  const toggleDay = (habit: Habit, day: number) => {
    const current = daysFor(habit, today);
    const next = current.includes(day) ? current.filter((d) => d !== day) : [...current, day];
    if (!next.length) return;
    actions.setSchedule(habit.id, next);
  };

  const menuHabit = menuFor ? state.habits.find((h) => h.id === menuFor.id) ?? null : null;
  const iconHabit = iconFor ? state.habits.find((h) => h.id === iconFor.id) ?? null : null;

  return (
    <div className="screen habits-screen">
      <div className="brand-row">
        <Logo />
      </div>

      <header className="page-head">
        <div>
          <h1 className="page-title">{t("Habits")}</h1>
          <p className="card-sub">
            {t("{n} active", { n: active.length })}
            {archived.length ? ` · ${t("{n} archived", { n: archived.length })}` : ""}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
          {t("Add habit")}
        </button>
      </header>

      <NavRow />

      {active.length === 0 ? (
        <section className="card empty-block">
          <p className="empty-title">{t("No habits yet")}</p>
          <p className="empty-sub">{t("Start with one you can keep tomorrow.")}</p>
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            {t("Add habit")}
          </button>
        </section>
      ) : (
        <ul className="habit-list">
          {active.map((habit, index) => {
            const Icon = habitIcon(habit.icon);
            const days = daysFor(habit, today);
            return (
              <li
                key={habit.id}
                className="habit-row"
                data-dragging={dragIndex === index}
                draggable
                onContextMenu={(e) => {
                  e.preventDefault();
                  setMenuFor({ id: habit.id, el: e.currentTarget });
                }}
                onDragStart={() => setDragIndex(index)}
                onDragEnd={() => setDragIndex(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null && dragIndex !== index) {
                    actions.reorderHabits(dragIndex, index);
                  }
                  setDragIndex(null);
                }}
              >
                <span className="drag-handle" aria-hidden="true">
                  <GripVertical size={15} strokeWidth={1.5} />
                </span>

                <button
                  type="button"
                  className="icon-btn habit-icon-btn"
                  aria-label={t("Change icon for {name}", { name: habit.name })}
                  onClick={(e) => setIconFor({ id: habit.id, el: e.currentTarget })}
                >
                  <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                </button>

                {renaming === habit.id ? (
                  <input
                    className="input inline-input"
                    value={renameValue}
                    autoFocus
                    aria-label={t("Rename {name}", { name: habit.name })}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={() => commitRename(habit)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitRename(habit);
                      if (e.key === "Escape") setRenaming(null);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="habit-name"
                    onClick={() => {
                      setRenaming(habit.id);
                      setRenameValue(habit.name);
                    }}
                  >
                    {habit.name}
                  </button>
                )}

                <div className="day-chips" role="group" aria-label={t("{name} schedule", { name: habit.name })}>
                  {WEEK_ORDER.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className="day-chip"
                      data-active={days.includes(d)}
                      aria-pressed={days.includes(d)}
                      aria-label={`${habit.name} · ${weekdayName(d)}`}
                      onClick={() => toggleDay(habit, d)}
                    >
                      {weekdayLetter(d)}
                    </button>
                  ))}
                </div>

                <IconButton
                  label={t("More for {name}", { name: habit.name })}
                  onClick={(e) => setMenuFor({ id: habit.id, el: e.currentTarget })}
                >
                  <Ellipsis size={16} strokeWidth={1.5} aria-hidden="true" />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}

      {archived.length ? (
        <section className="archived-block">
          <h2 className="section-title">{t("Archived")}</h2>
          <ul className="habit-list">
            {archived.map((habit) => {
              const Icon = habitIcon(habit.icon);
              return (
                <li key={habit.id} className="habit-row archived-row">
                  <span className="drag-handle placeholder" aria-hidden="true" />
                  <Icon size={16} strokeWidth={1.5} className="row-icon" aria-hidden="true" />
                  <span className="habit-name muted">{habit.name}</span>
                  <span className="card-sub tabular" style={{ marginLeft: "auto" }}>
                    {habit.archived ? t("Archived {date}", { date: dayLabel(habit.archived) }) : ""}
                  </span>
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() => actions.restoreHabit(habit.id)}
                  >
                    <RotateCcw size={14} strokeWidth={1.5} aria-hidden="true" />
                    {t("Restore")}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {menuFor && menuHabit && menuFor.el ? (
        <Popover anchor={menuFor.el} onClose={() => setMenuFor(null)} className="menu-pop">
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              setMenuFor(null);
              onEdit(menuHabit);
            }}
          >
            {t("Edit")}
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              actions.archiveHabit(menuHabit.id);
              setMenuFor(null);
            }}
          >
            <Archive size={14} strokeWidth={1.5} aria-hidden="true" />
            {t("Archive")}
          </button>
          <button
            type="button"
            className="menu-item danger"
            onClick={() => {
              setConfirmDelete(menuHabit);
              setMenuFor(null);
            }}
          >
            {t("Delete")}
          </button>
        </Popover>
      ) : null}

      {iconFor && iconHabit && iconFor.el ? (
        <Popover anchor={iconFor.el} onClose={() => setIconFor(null)} className="icon-pop">
          <div className="icon-grid">
            {ICON_NAMES.map((key) => {
              const Icon = HABIT_ICONS[key];
              return (
                <button
                  key={key}
                  type="button"
                  className="icon-choice"
                  data-active={iconHabit.icon === key}
                  aria-label={key}
                  onClick={() => {
                    actions.setIcon(iconHabit.id, key);
                    setIconFor(null);
                  }}
                >
                  <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </Popover>
      ) : null}

      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} labelledBy="delete-habit-title">
        <h2 className="modal-title" id="delete-habit-title">
          {t("Delete habit?")}
        </h2>
        <p className="modal-text">
          {t("{name} and its history will be removed. Archiving keeps the history instead.", {
            name: confirmDelete?.name ?? "",
          })}
        </p>
        <div className="modal-actions">
          <button type="button" className="btn btn-quiet" onClick={() => setConfirmDelete(null)}>
            {t("Cancel")}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              if (confirmDelete) actions.deleteHabit(confirmDelete.id);
              setConfirmDelete(null);
            }}
          >
            {t("Delete")}
          </button>
        </div>
      </Modal>
    </div>
  );
}
