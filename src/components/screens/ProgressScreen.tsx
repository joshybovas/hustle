import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useStore } from "../../lib/store";
import {
  dayLabel,
  diffDays,
  monthShortList,
  monthTitle,
  parseISO,
  shiftMonth,
  weekdayLetter,
  weekdayOf,
  WEEK_ORDER,
} from "../../lib/date";
import { percent } from "../../lib/format";
import { t } from "../../lib/i18n";
import {
  byYear,
  daysOf,
  earliestDay,
  inRanges,
  presetRange,
  RANGE_KINDS,
  seriesOfDays,
  statsOfDays,
  type DateRange,
  type RangeKind,
  type ProgressSeries,
} from "../../lib/progress";
import { AreaChart, Bar } from "../Charts";
import { Logo } from "../Logo";
import { NavRow } from "../NavRow";
import { IconButton } from "../ui";

const KIND_LABEL: Record<RangeKind, string> = {
  week: "This week",
  month: "This month",
  year: "This year",
  lastYear: "Last year",
  twoYears: "Last 2 years",
  fiveYears: "Last 5 years",
  all: "All time",
};

/** Month initials at the first of each month, or years when the span is long. */
function axisLabels(series: ProgressSeries): { at: number; label: string }[] {
  if (!series.length) return [];
  const out: { at: number; label: string }[] = [];
  const at = (date: string) => Math.floor(diffDays(date, series.from) / series.step);

  if (series.step > 1) {
    const first = Number(series.from.slice(0, 4));
    const last = Number(series.to.slice(0, 4));
    for (let year = first; year <= last; year += 1) {
      const index = at(`${year}-01-01`);
      if (index >= 0 && index < series.length) out.push({ at: index, label: String(year) });
      else if (year === first) out.push({ at: 0, label: String(year) });
      else out.push({ at: series.length - 1, label: String(year) });
    }
    const keep = Math.ceil(out.length / 6);
    const spaced = keep > 1 ? out.filter((_, i) => i % keep === 0) : out;
    return spaced.filter((entry) => entry.at >= 0 && entry.at < series.length);
  }

  const cursorYear = Number(series.from.slice(0, 4));
  const cursorMonth = Number(series.from.slice(5, 7)) - 1;
  for (let i = 0; i < 12; i += 1) {
    const month = (cursorMonth + i) % 12;
    const year = cursorYear + Math.floor((cursorMonth + i) / 12);
    const index = at(`${year}-${String(month + 1).padStart(2, "0")}-01`);
    if (index >= 0 && index < series.length) out.push({ at: index, label: monthShortList()[month] });
  }
  return out;
}

function rangeLabel(range: DateRange, today: string): string {
  const withYear = (date: string) =>
    `${dayLabel(date)}${date.slice(0, 4) === today.slice(0, 4) ? "" : ` ${date.slice(0, 4)}`}`;
  if (range.from === range.to) return withYear(range.from);
  return `${withYear(range.from)} – ${withYear(range.to)}`;
}

export function ProgressScreen() {
  const { state, today } = useStore();
  const start = parseISO(today);
  const [kind, setKind] = useState<RangeKind | "custom">("all");
  const [ranges, setRanges] = useState<DateRange[]>([]);
  const [ym, setYm] = useState<[number, number]>([start.getFullYear(), start.getMonth()]);
  const [pressing, setPressing] = useState<{ from: string; to: string } | null>(null);
  const [anchor, setAnchor] = useState<string | null>(null);

  const earliest = useMemo(() => earliestDay(state, today), [state, today]);

  const selected = useMemo(() => {
    if (kind === "custom") return ranges;
    return [presetRange(kind, today, earliest)];
  }, [kind, ranges, today, earliest]);

  const days = useMemo(() => daysOf(selected), [selected]);
  const stats = useMemo(() => statsOfDays(state, days), [state, days]);
  const series = useMemo(() => seriesOfDays(state, days), [state, days]);
  const years = useMemo(() => byYear(state, days), [state, days]);

  /* a drag anywhere on the grid ends the span, even outside the calendar */
  useEffect(() => {
    if (!pressing) return;
    const finish = () => {
      const from = pressing.from <= pressing.to ? pressing.from : pressing.to;
      const to = pressing.from <= pressing.to ? pressing.to : pressing.from;
      setRanges((prev) => {
        if (from === to) {
          const exact = prev.find((r) => r.from === from && r.to === to);
          if (exact) return prev.filter((r) => r.id !== exact.id);
          if (inRanges(from, prev)) return prev;
        } else if (prev.some((r) => r.from <= from && r.to >= to)) {
          return prev;
        }
        return [...prev, { id: `${from}|${to}`, from, to }];
      });
      setAnchor(pressing.to);
      setPressing(null);
      setKind("custom");
    };
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    return () => {
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
    };
  }, [pressing]);

  const [year, month] = ym;
  const leading = (weekdayOf(`${year}-${String(month + 1).padStart(2, "0")}-01`) + 6) % 7;
  const dayCount = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: dayCount }, (_, i) =>
      `${year}-${String(month + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`,
    ),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const pick = (date: string) => {
    if (date > today) return;
    setRanges((prev) => {
      const exact = prev.find((r) => r.from === date && r.to === date);
      if (exact) return prev.filter((r) => r.id !== exact.id);
      if (inRanges(date, prev)) return prev;
      return [...prev, { id: `${date}|${date}`, from: date, to: date }];
    });
    setAnchor(date);
    setKind("custom");
  };

  return (
    <div className="screen progress-screen">
      <div className="brand-row">
        <Logo />
      </div>

      <header className="page-head">
        <div>
          <h1 className="page-title">{t("Progress")}</h1>
        </div>
        <span className="card-sub tabular">
          {t("{n}% overall", { n: percent(stats.done, stats.scheduled) })}
        </span>
      </header>

      <NavRow />

      <section className="card range-card">
        <div className="range-row" role="group" aria-label={t("Time range")}>
          {RANGE_KINDS.map((item) => (
            <button
              key={item}
              type="button"
              className="range-pill"
              data-active={kind === item}
              aria-pressed={kind === item}
              onClick={() => setKind(item)}
            >
              {t(KIND_LABEL[item])}
            </button>
          ))}
          <button
            type="button"
            className="range-pill"
            data-active={kind === "custom"}
            aria-pressed={kind === "custom"}
            onClick={() => setKind("custom")}
          >
            {t("Custom")}
          </button>
        </div>

        {kind === "custom" ? (
          <div className="pv-picker">
            <div className="pv-head">
              <span className="pv-month">{monthTitle(year, month)}</span>
              <div className="pv-nav">
                <IconButton
                  label={t("Previous month")}
                  onClick={() => setYm(shiftMonth(year, month, -1))}
                >
                  <ChevronLeft size={15} strokeWidth={1.5} aria-hidden="true" />
                </IconButton>
                <IconButton
                  label={t("Next month")}
                  onClick={() => setYm(shiftMonth(year, month, 1))}
                >
                  <ChevronRight size={15} strokeWidth={1.5} aria-hidden="true" />
                </IconButton>
              </div>
              <p className="pv-hint">{t("Tap a day, or drag across a span.")}</p>
            </div>

            <div className="pv-cal">
              <div className="pv-week" aria-hidden="true">
                {WEEK_ORDER.map((d) => (
                  <span key={d}>{weekdayLetter(d)}</span>
                ))}
              </div>

              <div className="pv-grid">
              {cells.map((date, i) => {
                if (!date) return <span key={`b-${i}`} className="pv-blank" />;
                const future = date > today;
                const active =
                  pressing !== null &&
                  date >= (pressing.from <= pressing.to ? pressing.from : pressing.to) &&
                  date <= (pressing.from <= pressing.to ? pressing.to : pressing.from);
                return (
                  <button
                    key={date}
                    type="button"
                    className="pv-day"
                    disabled={future}
                    data-sel={inRanges(date, ranges)}
                    data-active={active}
                    data-today={date === today}
                    aria-pressed={inRanges(date, ranges)}
                    aria-label={dayLabel(date)}
                    onPointerDown={(event) => {
                      if (future) return;
                      if (event.shiftKey && anchor) {
                        const from = anchor <= date ? anchor : date;
                        const to = anchor <= date ? date : anchor;
                        setRanges((prev) =>
                          prev.some((r) => r.from <= from && r.to >= to)
                            ? prev
                            : [...prev, { id: `${from}|${to}`, from, to }],
                        );
                        setKind("custom");
                        return;
                      }
                      setPressing({ from: date, to: date });
                    }}
                    onPointerOver={() => {
                      if (!pressing || future) return;
                      setPressing({ from: pressing.from, to: future ? today : date });
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      pick(date);
                    }}
                  >
                    {Number(date.slice(-2))}
                  </button>
                );
              })}
              </div>
            </div>

            <div className="pv-side">
              {ranges.length ? (
                <div className="pv-chips">
                  <span className="pv-chips-label">{t("Selected ranges")}</span>
                  {ranges.map((range) => (
                    <span className="pv-chip" key={range.id}>
                      {rangeLabel(range, today)}
                      <button
                        type="button"
                        aria-label={t("Remove range")}
                        onClick={() => setRanges((prev) => prev.filter((r) => r.id !== range.id))}
                      >
                        <X size={11} strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                  <button type="button" className="link" onClick={() => setRanges([])}>
                    {t("Clear")}
                  </button>
                </div>
              ) : (
                <p className="pv-empty">{t("Pick days above to chart them.")}</p>
              )}
            </div>
          </div>
        ) : null}
      </section>

      <section className="card" aria-label={t("Completion by day")}>
        <header className="card-head">
          <h2 className="card-title">{t("Completion by day")}</h2>
          <span className="card-sub tabular">
            {days.length === 0
              ? t("Nothing selected")
              : `${dayLabel(series.from)} ${series.from.slice(0, 4)} – ${dayLabel(series.to)} ${series.to.slice(0, 4)}`}
          </span>
        </header>
        <AreaChart
          values={series.values}
          xLabels={axisLabels(series)}
          height={168}
          todayIndex={
            series.length && today >= series.from && today <= series.to
              ? Math.floor(diffDays(today, series.from) / series.step)
              : undefined
          }
          emptyLabel={
            days.length === 0 ? t("Pick days above to chart them.") : t("Nothing logged in this range.")
          }
        />
      </section>

      <div className="progress-cols">
        <section className="card" aria-label={t("Selection")}>
          <header className="card-head">
            <h2 className="card-title">{t("Selection")}</h2>
          </header>
          <dl className="review-grid pv-stats">
            <div className="review-stat">
              <dt>{t("Overall")}</dt>
              <dd className="tabular">{percent(stats.done, stats.scheduled)}%</dd>
            </div>
            <div className="review-stat">
              <dt>{t("Days with data")}</dt>
              <dd className="tabular">{stats.tracked}</dd>
            </div>
            <div className="review-stat">
              <dt>{t("Done")}</dt>
              <dd className="tabular">
                {stats.done}/{stats.scheduled}
              </dd>
            </div>
            <div className="review-stat">
              <dt>{t("Best day")}</dt>
              <dd className="tabular">
                {stats.best ? `${dayLabel(stats.best.date)} · ${Math.round(stats.best.rate * 100)}%` : "—"}
              </dd>
            </div>
          </dl>
        </section>

        <section className="card" aria-label={t("Progress by year")}>
          <header className="card-head">
            <h2 className="card-title">{t("Progress by year")}</h2>
            <span className="card-sub tabular">{years.length}</span>
          </header>
          {years.length === 0 ? (
            <p className="empty-sub">{t("Nothing logged in this range.")}</p>
          ) : (
            <ul className="analysis-list">
              {years.map((row) => (
                <li className="analysis-row" key={row.year}>
                  <span className="analysis-name tabular">{row.year}</span>
                  <Bar value={row.stats.rate} />
                  <span className="analysis-count tabular">
                    {row.stats.done}/{row.stats.scheduled}
                  </span>
                  <span className="analysis-streak tabular">
                    {percent(row.stats.done, row.stats.scheduled)}%
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
