import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "../../lib/store";
import {
  MONTH_NAMES,
  addDays,
  diffDays,
  fullDayLabel,
  iso,
  monthKey,
  monthTitle,
  parseISO,
  shiftMonth,
  todayISO,
  weekdayOf,
} from "../../lib/date";
import { Modal } from "../Overlay";
import { IconButton } from "../ui";
import { Logo } from "../Logo";
import { NavRow } from "../NavRow";

function shortDate(date: string): string {
  const d = parseISO(date);
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)}`;
}

export function DivineScreen() {
  const { state, actions } = useStore();
  const [ym, setYm] = useState<[number, number]>(() => {
    const d = parseISO(todayISO());
    return [d.getFullYear(), d.getMonth()];
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [eraseOpen, setEraseOpen] = useState(false);

  const today = todayISO();
  const cycles = [...state.cycles].sort((a, b) => a.start.localeCompare(b.start));
  const openCycle = cycles.find((c) => !c.end);

  const cycleAt = (date: string) =>
    cycles.find((c) => date >= c.start && date <= (c.end ?? c.start));

  const onDay = (date: string) => {
    const hit = cycleAt(date);
    if (hit) {
      setSelected(hit.id);
      return;
    }
    if (openCycle && date >= openCycle.start) {
      actions.setCycleEnd(openCycle.id, date);
      setSelected(openCycle.id);
      return;
    }
    actions.addCycle(date);
  };

  const starts = cycles.map((c) => c.start);
  const lengths: number[] = [];
  for (let i = 1; i < starts.length; i += 1) {
    const gap = diffDays(starts[i], starts[i - 1]);
    if (gap > 10 && gap < 90) lengths.push(gap);
  }
  const average = lengths.length
    ? Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length)
    : null;

  const latest = [...cycles].reverse().find((c) => c.start <= today);
  const cycleDay = latest ? diffDays(today, latest.start) + 1 : null;
  const estimate =
    average && starts.length >= 2 ? addDays(starts[starts.length - 1], average) : null;
  const selectedCycle = selected ? cycles.find((c) => c.id === selected) ?? null : null;

  const [year, month] = ym;
  const first = new Date(year, month, 1);
  const offset = (weekdayOf(iso(first)) + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < offset; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="screen divine-screen">
      <div className="brand-row">
        <Logo />
      </div>

      <header className="page-head">
        <div>
          <h1 className="page-title">Divine</h1>
          <p className="card-sub">Kept on this computer, separate from everything else</p>
        </div>
        <div className="month-nav">
          <IconButton label="Previous month" onClick={() => setYm(shiftMonth(year, month, -1))}>
            <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
          <IconButton label="Next month" onClick={() => setYm(shiftMonth(year, month, 1))}>
            <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
        </div>
      </header>

      <NavRow />

      <div className="divine-stats">
        <div className="stat-tile">
          <span className="card-sub">Cycle day</span>
          <span className="figure-sm tabular">{cycleDay ?? "—"}</span>
        </div>
        <div className="stat-tile">
          <span className="card-sub">Average cycle</span>
          <span className="figure-sm tabular">{average ? `${average} days` : "—"}</span>
        </div>
        <div className="stat-tile">
          <span className="card-sub">Next start (estimate)</span>
          <span className="figure-sm tabular">{estimate ? shortDate(estimate) : "—"}</span>
        </div>
      </div>

      <section className="card divine-card">
        <header className="card-head">
          <h2 className="card-title">{monthTitle(year, month)}</h2>
          <span className="card-sub">
            {openCycle ? "Tap a day to end this period" : "Tap a day to mark a period"}
          </span>
        </header>

        <div className="divine-grid" role="grid" aria-label={`${monthTitle(year, month)} cycle marks`}>
          {["M", "T", "W", "T", "F", "S", "S"].map((letter, i) => (
            <span key={`h-${i}`} className="divine-weekday" aria-hidden="true">
              {letter}
            </span>
          ))}
          {cells.map((date, i) =>
            date ? (
              <button
                key={date}
                type="button"
                className="divine-day"
                data-marked={!!cycleAt(date)}
                data-start={cycles.some((c) => c.start === date)}
                data-today={date === today}
                data-selected={selectedCycle ? date >= selectedCycle.start && date <= (selectedCycle.end ?? selectedCycle.start) : false}
                aria-label={`${fullDayLabel(date)}${cycleAt(date) ? ", marked" : ""}`}
                onClick={() => onDay(date)}
              >
                {parseISO(date).getDate()}
              </button>
            ) : (
              <span key={`e-${i}`} className="divine-day empty" aria-hidden="true" />
            ),
          )}
        </div>

        {selectedCycle ? (
          <div className="cycle-note">
            <p className="row-label">
              {selectedCycle.start}
              {selectedCycle.end ? ` – ${selectedCycle.end}` : " — tap a day to end"}
            </p>
            <textarea
              className="input textarea"
              rows={2}
              maxLength={120}
              placeholder="A short note"
              aria-label="Note for this cycle"
              value={selectedCycle.note ?? ""}
              onChange={(e) => actions.setCycleNote(selectedCycle.id, e.target.value)}
            />
            <div className="cycle-note-actions">
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => {
                  actions.removeCycle(selectedCycle.id);
                  setSelected(null);
                }}
              >
                Remove this mark
              </button>
              <span className="card-sub">
                {selectedCycle.end
                  ? `${diffDays(selectedCycle.end, selectedCycle.start) + 1} days`
                  : "Open period"}
              </span>
            </div>
          </div>
        ) : null}
      </section>

      <div className="divine-foot">
        <p className="card-sub">
          {cycles.length} logged {cycles.length === 1 ? "cycle" : "cycles"} · {monthKey(today)} · not
          part of scores, streaks or reminders
        </p>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => setEraseOpen(true)}
          disabled={!cycles.length}
        >
          Erase Divine data
        </button>
      </div>

      <Modal open={eraseOpen} onClose={() => setEraseOpen(false)} labelledBy="erase-divine-title">
        <h2 className="modal-title" id="erase-divine-title">
          Erase Divine data?
        </h2>
        <p className="modal-text">Every marked day and note in Divine is removed. Habits stay as they are.</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-quiet" onClick={() => setEraseOpen(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              actions.eraseCycles();
              setSelected(null);
              setEraseOpen(false);
            }}
          >
            Erase
          </button>
        </div>
      </Modal>
    </div>
  );
}
