import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Plus } from "lucide-react";
import { useStore } from "../lib/store";
import type { Habit } from "../lib/types";
import { fullDayLabel, monthDates, weekdayLetter, weekdayOf } from "../lib/date";
import { t } from "../lib/i18n";
import { cellState } from "../lib/score";
import { habitIcon } from "../lib/icons";
import { Checkmark } from "./ui";
import { Popover } from "./Overlay";

type Props = {
  year: number;
  month: number;
  onAddHabit: () => void;
};

const STATE_LABEL: Record<string, string> = {
  done: "done",
  missed: "missed",
  today: "not done yet",
  upcoming: "upcoming, locked",
  off: "not scheduled",
  blank: "before this habit started",
};

export function Matrix({ year, month, onAddHabit }: Props) {
  const { state, today, done, actions } = useStore();
  const dates = useMemo(() => monthDates(year, month), [year, month]);
  const first = dates[0];
  const last = dates[dates.length - 1];

  const habits = useMemo(
    () =>
      state.habits.filter(
        (h) => h.created <= last && (!h.archived || h.archived > first),
      ),
    [state.habits, first, last],
  );

  const todayIndex = dates.indexOf(today);
  const [hover, setHover] = useState<{ row: string | null; col: string | null }>({
    row: null,
    col: null,
  });
  const [noteDate, setNoteDate] = useState<string | null>(null);
  const [noteAnchor, setNoteAnchor] = useState<HTMLElement | null>(null);
  const [focus, setFocus] = useState({ r: 0, c: 0 });
  const cells = useRef(new Map<string, HTMLButtonElement | null>());

  const move = (r: number, c: number) => {
    const nr = Math.max(0, Math.min(habits.length - 1, r));
    const nc = Math.max(0, Math.min(dates.length - 1, c));
    setFocus({ r: nr, c: nc });
    cells.current.get(`${nr}:${nc}`)?.focus();
  };

  const onCellKey = (e: KeyboardEvent, r: number, c: number, habit: Habit, date: string) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      move(r, c - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      move(r, c + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      move(r - 1, c);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      move(r + 1, c);
    } else if (e.key === " " || e.key === "Enter") {
      const st = cellState(habit, date, today, done.has(`${habit.id}|${date}`));
      if (st === "done" || st === "missed" || st === "today") {
        e.preventDefault();
        actions.toggleMark(habit.id, date);
      }
    }
  };

  if (!habits.length) {
    return (
      <section className="card matrix-card empty-block">
        <p className="empty-title">{t("No habits yet")}</p>
        <p className="empty-sub">{t("The matrix fills in as you keep them.")}</p>
        <button type="button" className="btn btn-primary" onClick={onAddHabit}>
          <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
          {t("Add habit")}
        </button>
      </section>
    );
  }

  const columns = `132px repeat(${dates.length}, minmax(0, 1fr))`;

  return (
    <section className="card matrix-card" aria-label={t("Habit matrix")}>
      <div
        className="matrix"
        role="grid"
        aria-label={t("Habits for {month}/{year}", { month: month + 1, year })}
        style={{ gridTemplateColumns: columns }}
        onMouseLeave={() => setHover({ row: null, col: null })}
      >
        {dates.map((date, i) => (
          <span
            key={`w-${date}`}
            className="mx-weekday"
            style={{ gridColumn: i + 2, gridRow: 1 }}
            aria-hidden="true"
          >
            {weekdayLetter(weekdayOf(date))}
          </span>
        ))}

        {dates.map((date, i) => {
          const isToday = date === today;
          const hasNote = Boolean(state.notes[date]);
          return (
            <button
              key={`d-${date}`}
              type="button"
              className="mx-date"
              data-today={isToday}
              data-hot={hover.col === date}
              style={{ gridColumn: i + 2, gridRow: 2 }}
              aria-label={`${fullDayLabel(date)}${hasNote ? `, ${t("has a note")}` : ""}`}
              onClick={(e) => {
                setNoteAnchor(e.currentTarget);
                setNoteDate(date);
              }}
            >
              {Number(date.slice(-2))}
              {hasNote ? <i className="mx-note-dot" aria-hidden="true" /> : null}
            </button>
          );
        })}

        {todayIndex >= 0 ? (
          <div
            className="mx-today-line"
            style={{ gridColumn: todayIndex + 2, gridRow: "2 / -1" }}
            aria-hidden="true"
          />
        ) : null}

        {habits.map((habit, r) => {
          const Icon = habitIcon(habit.icon);
          return (
            <div key={`row-${habit.id}`} className="mx-row" style={{ display: "contents" }}>
              <span
                className="mx-habit"
                data-hot={hover.row === habit.id}
                style={{ gridColumn: 1, gridRow: r + 3 }}
              >
                <Icon size={15} strokeWidth={1.5} aria-hidden="true" />
                <span className="mx-habit-name">{habit.name}</span>
              </span>

              {dates.map((date, c) => {
                const isDone = done.has(`${habit.id}|${date}`);
                const st = cellState(habit, date, today, isDone);
                const interactive = st === "done" || st === "missed" || st === "today";
                return (
                  <button
                    key={`c-${habit.id}-${date}`}
                    ref={(el) => {
                      cells.current.set(`${r}:${c}`, el);
                    }}
                    type="button"
                    className="cell"
                    data-state={st}
                    data-hot={hover.col === date}
                    data-row-hot={hover.row === habit.id}
                    style={{ gridColumn: c + 2, gridRow: r + 3 }}
                    tabIndex={focus.r === r && focus.c === c ? 0 : -1}
                    aria-label={`${habit.name}, ${fullDayLabel(date)}, ${t(STATE_LABEL[st] ?? st)}`}
                    aria-disabled={!interactive}
                    onFocus={() => setFocus({ r, c })}
                    onMouseEnter={() => setHover({ row: habit.id, col: date })}
                    onKeyDown={(e) => onCellKey(e, r, c, habit, date)}
                    onClick={() => {
                      if (interactive) actions.toggleMark(habit.id, date);
                    }}
                  >
                    {st === "done" ? <Checkmark small /> : null}
                    {st === "today" ? <i className="cell-today-dot" aria-hidden="true" /> : null}
                    {st === "off" ? <i className="cell-off-dot" aria-hidden="true" /> : null}
                    {st === "upcoming" ? <i className="cell-lock-dot" aria-hidden="true" /> : null}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {noteDate && noteAnchor ? (
        <Popover anchor={noteAnchor} onClose={() => setNoteDate(null)} className="note-pop">
          <p className="pop-title">{fullDayLabel(noteDate)}</p>
          <textarea
            className="note-input"
            aria-label={t("Note for this day")}
            placeholder={t("A note for this day")}
            value={state.notes[noteDate] ?? ""}
            onChange={(e) => actions.setNote(noteDate, e.target.value)}
            rows={3}
          />
          <div className="pop-actions">
            <button type="button" className="btn btn-quiet" onClick={() => setNoteDate(null)}>
              {t("Done")}
            </button>
          </div>
        </Popover>
      ) : null}
    </section>
  );
}
