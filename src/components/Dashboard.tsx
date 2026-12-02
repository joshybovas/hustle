import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BellOff,
  ChevronLeft,
  ChevronRight,
  Minus,
  X,
} from "lucide-react";
import { useStore } from "../lib/store";
import type { Habit } from "../lib/types";
import {
  monthName,
  addDays,
  dayLabel,
  diffDays,
  greeting,
  monthDates,
  monthShortList,
  monthTitle,
  parseISO,
  shiftMonth,
} from "../lib/date";
import {
  closedRange,
  completionOn,
  currentScore,
  habitRange,
  monthCompletion,
  perfectDays,
  previousWeekScore,
  rangeStats,
  scoreChange,
  streakOf,
  weekStats,
} from "../lib/score";
import { changeLabel, percent } from "../lib/format";
import { resolveNotificationState } from "../lib/native";
import { affirmationFor } from "../lib/affirmations";
import { IS_WOMEN } from "../lib/variant";
import { t } from "../lib/i18n";
import { AreaChart, Bar, LineChart, Ring, WeekBars } from "./Charts";
import { DayTimeline } from "./DayTimeline";
import { Matrix } from "./Matrix";
import { TodayChecklist } from "./TodayChecklist";
import { IconButton } from "./ui";
import { Logo } from "./Logo";
import { NavRow } from "./NavRow";

type Props = {
  onOpenReview: () => void;
  onEditHabit: (habit: Habit) => void;
  onAddHabit: () => void;
};

export function Dashboard({ onOpenReview, onEditHabit, onAddHabit }: Props) {
  const { state, today, now, done, actions } = useStore();
  const initial = parseISO(today);
  const [ym, setYm] = useState<[number, number]>([initial.getFullYear(), initial.getMonth()]);
  const [breakdown, setBreakdown] = useState(false);
  const [whyVisible, setWhyVisible] = useState(false);
  const [permission, setPermission] = useState<string>("granted");

  const score = currentScore(state, today);
  const change = scoreChange(state, today);

  const todayStats = completionOn(state, today);
  const monthStats = monthCompletion(state, today);
  const week = weekStats(state, today);
  const weekDone = week.reduce((n, d) => n + d.done, 0);
  const weekSched = week.reduce((n, d) => n + d.scheduled, 0);

  const activeHabits = state.habits.filter((h) => !h.archived);

  const analysis = useMemo(() => {
    const from = addDays(today, -29);
    return activeHabits
      .map((habit) => ({
        habit,
        stats: habitRange(state, habit, from, today),
        streak: streakOf(state, habit, today),
      }))
      .sort((a, b) => b.stats.rate - a.stats.rate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, today]);

  const top = analysis.filter((r) => r.stats.scheduled > 0).slice(0, 5);
  const perfect = perfectDays(state, today);

  const trend = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const d = addDays(today, -29 + i);
        const c = completionOn(state, d);
        return c.scheduled ? c.rate : null;
      }),
    [state, today],
  );

  /* the whole year, one point per day, nothing drawn past today */
  const yearFrom = `${initial.getFullYear()}-01-01`;
  const yearSeries = useMemo(() => {
    const length = diffDays(`${initial.getFullYear()}-12-31`, yearFrom) + 1;
    const rates = Array.from({ length }, (_, i) => {
      const date = addDays(yearFrom, i);
      if (date > today) return null;
      const c = completionOn(state, date);
      return c.scheduled ? c.rate : null;
    });
    /* a week at a time, so a year of single days still reads as a curve */
    return rates.map((_, i) => {
      let sum = 0;
      let count = 0;
      for (let k = Math.max(0, i - 6); k <= i; k += 1) {
        const rate = rates[k];
        if (rate === null) continue;
        sum += rate;
        count += 1;
      }
      return count ? sum / count : null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, today, yearFrom]);

  const yearStats = useMemo(
    () => rangeStats(state, yearFrom, today),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, today, yearFrom],
  );

  const yearMonths = monthShortList().map((label, m) => ({
    at: diffDays(`${initial.getFullYear()}-${String(m + 1).padStart(2, "0")}-01`, yearFrom),
    label,
  }));

  /* your why — only on the stated triggers, at most once a day */
  const triggers = useMemo(() => {
    if (!state.settings.why) return false;
    if (score.score !== null && score.score < 50) return true;
    if (score.score !== null && scoreChange(state, today) <= -15) return true;
    return closedRange(today, 3).every((d) => {
      const c = completionOn(state, d);
      return c.scheduled > 0 && c.done / c.scheduled < 0.5;
    });
  }, [state, today, score.score]);

  useEffect(() => {
    if (!state.settings.why || !triggers || state.settings.whyDismissedOn === today) {
      setWhyVisible(false);
      return;
    }
    setWhyVisible(true);
    if (state.settings.whyShownOn !== today) actions.patchSettings({ whyShownOn: today });
  }, [triggers, today, state.settings.why, state.settings.whyShownOn, state.settings.whyDismissedOn, actions]);

  useEffect(() => {
    let alive = true;
    const refresh = () => {
      void resolveNotificationState().then((next) => {
        if (alive) setPermission(next);
      });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      alive = false;
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const previousScore = previousWeekScore(state, today);
  const openScheduledToday = state.habits.filter((h) => {
    const c = completionOn(state, today);
    return c.scheduled > 0 && !state.marks[h.id]?.includes(today);
  });

  const [year, month] = ym;
  const currentMonth =
    year === initial.getFullYear() && month === initial.getMonth();

  return (
    <div className="dash">
      <div className="brand-row">
        <Logo />
      </div>

      <header className="dash-head">
        <p className="greet">
          {greeting(now.getHours())}
          {state.name ? `, ${state.name}` : ""}
        </p>
        <div className="month-row">
          <h1 className="month-title">{monthTitle(year, month)}</h1>
          <div className="month-nav">
            <IconButton
              label={t("Previous month")}
              onClick={() => setYm(shiftMonth(year, month, -1))}
            >
              <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            </IconButton>
            <IconButton label={t("Next month")} onClick={() => setYm(shiftMonth(year, month, 1))}>
              <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </IconButton>
          </div>
        </div>
        {IS_WOMEN ? <p className="affirmation">{affirmationFor(today)}</p> : null}
      </header>

      <NavRow />

      {whyVisible ? (
        <div className="why-line" role="status">
          <span className="why-text">{state.settings.why}</span>
          <IconButton label={t("Hide this")} onClick={() => actions.patchSettings({ whyDismissedOn: today })}>
            <X size={14} strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
        </div>
      ) : null}

      {permission === "denied" && openScheduledToday.length > 0 ? (
        <div className="notif-banner" role="status">
          <BellOff size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>
            {t("Notifications are off. Still open:")}{" "}
            {openScheduledToday.map((h) => h.name).join(", ")}
          </span>
        </div>
      ) : null}

      <div className="dash-row1">
        <section className="card score-card" aria-label={t("Discipline score")}>
          <header className="card-head">
            <h2 className="card-title">{t("Discipline")}</h2>
            <span className="card-sub">{t("30 days")}</span>
          </header>
          <button
            type="button"
            className="score-figure"
            aria-expanded={breakdown}
            aria-label={
              score.score === null
                ? t("Discipline score building, show breakdown")
                : t("Discipline score {n}, show breakdown", { n: score.score })
            }
            onClick={() => setBreakdown((v) => !v)}
          >
            {score.score === null ? (
              <span className="figure building">{t("Building")}</span>
            ) : (
              <span className="figure tabular">{Math.round(score.score ?? 0)}</span>
            )}
            {score.score === null ? (
              <span className="card-sub tabular">{t("{n}/7 days", { n: score.tracked })}</span>
            ) : (
              <span
                className="delta"
                data-dir={change > 0 ? "up" : change < 0 ? "down" : "flat"}
              >
                {change > 0 ? (
                  <ArrowUpRight size={13} strokeWidth={1.5} aria-hidden="true" />
                ) : change < 0 ? (
                  <ArrowDownRight size={13} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Minus size={13} strokeWidth={1.5} aria-hidden="true" />
                )}
                {changeLabel(change)}
              </span>
            )}
          </button>

          {breakdown ? (
            <div className="breakdown">
              {[
                { label: t("Recent completion"), weight: "60%", value: score.recent },
                { label: t("Solid days"), weight: "25%", value: score.solid },
                { label: t("Momentum"), weight: "15%", value: score.momentum },
              ].map((row) => (
                <div className="breakdown-row" key={row.label}>
                  <span className="breakdown-label">{row.label}</span>
                  <Bar value={row.value} />
                  <span className="breakdown-value tabular">{Math.round(row.value * 100)}</span>
                  <span className="breakdown-weight">{row.weight}</span>
                </div>
              ))}
            </div>
          ) : null}

          <button type="button" className="link" onClick={onOpenReview}>
            {t("Weekly review")}
          </button>
        </section>

        <section className="card stat-card" aria-label={t("Today")}>
          <header className="card-head">
            <h2 className="card-title">{t("Today")}</h2>
          </header>
          <div className="stat-body">
            <div className="ring-wrap" data-complete={todayStats.scheduled > 0 && todayStats.done === todayStats.scheduled}>
              <Ring value={todayStats.rate} size={72} stroke={6}>
                <span className="ring-num tabular">{percent(todayStats.done, todayStats.scheduled)}%</span>
              </Ring>
              {IS_WOMEN &&
              ((todayStats.scheduled > 0 && todayStats.done === todayStats.scheduled) ||
                activeHabits.some((h) => {
                  const streak = streakOf(state, h, today).current;
                  return (
                    [7, 30, 100].includes(streak) && done.has(`${h.id}|${today}`)
                  );
                })) ? (
                <span className="sparkle-ring" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
              ) : null}
            </div>
            <p className="stat-meta tabular">
              {todayStats.done}/{todayStats.scheduled}{" "}
              <span className="card-sub">{t("scheduled")}</span>
            </p>
          </div>
        </section>

        <section className="card stat-card" aria-label={t("This month")}>
          <header className="card-head">
            <h2 className="card-title">{t("This month")}</h2>
          </header>
          <div className="stat-body">
            <Ring value={monthStats.rate} size={72} stroke={6}>
              <span className="ring-num tabular">{percent(monthStats.done, monthStats.scheduled)}%</span>
            </Ring>
            <p className="stat-meta tabular">
              {monthStats.done}/{monthStats.scheduled}{" "}
              <span className="card-sub">{t("so far")}</span>
            </p>
          </div>
        </section>

        <section className="card week-card" aria-label={t("This week")}>
          <header className="card-head">
            <h2 className="card-title">{t("This week")}</h2>
            <span className="card-sub tabular">
              {weekDone}/{weekSched}
            </span>
          </header>
          <WeekBars days={week} />
        </section>
      </div>

      <Matrix year={year} month={month} onAddHabit={onAddHabit} />

      <DayTimeline />

      <div className="dash-row2">
        <TodayChecklist onEdit={onEditHabit} />
        <section className="card trend-card" aria-label={t("Consistency trend")}>
          <header className="card-head">
            <h2 className="card-title">{t("Consistency trend")}</h2>
            <span className="card-sub">{t("{n} days", { n: 30 })}</span>
          </header>
          <LineChart
            series={[{ values: trend, className: "line-accent", label: t("Completion") }]}
            labels={[dayLabel(addDays(today, -29)), t("Today")]}
            height={132}
            emptyLabel={t("No closed days yet")}
          />
        </section>
      </div>

      <div className="dash-row3">
        <section className="card analysis-card" aria-label={t("Habit analysis")}>
          <header className="card-head">
            <h2 className="card-title">{t("Habit analysis")}</h2>
            <span className="card-sub tabular">
              {perfect === 1 ? t("{n} perfect day", { n: perfect }) : t("{n} perfect days", { n: perfect })}
            </span>
          </header>

          {analysis.length === 0 ? (
            <p className="empty-sub">{t("Add a habit to see how it is going.")}</p>
          ) : (
            <ul className="analysis-list">
              {analysis.map(({ habit, stats, streak }) => (
                <li className="analysis-row" key={habit.id}>
                  <span className="analysis-name" title={habit.name}>
                    {habit.name}
                  </span>
                  <Bar value={stats.rate} />
                  <span className="analysis-count tabular">
                    {stats.done}/{stats.scheduled}
                  </span>
                  <span className="analysis-streak tabular">
                    {t("{n}d · best {n2}d", { n: streak.current, n2: streak.best })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card top-card" aria-label={t("Top habits")}>
          <header className="card-head">
            <h2 className="card-title">{t("Top habits")}</h2>
            <span className="card-sub">{monthName(initial.getMonth())}</span>
          </header>
          {top.length === 0 ? (
            <p className="empty-sub">{t("Nothing to rank yet.")}</p>
          ) : (
            <ol className="top-list">
              {top.map(({ habit, stats }, i) => (
                <li className="top-row" key={habit.id}>
                  <span className="top-rank tabular">{i + 1}</span>
                  <span className="top-name" title={habit.name}>
                    {habit.name}
                  </span>
                  <span className="top-count tabular">
                    {stats.done}/{stats.scheduled}
                  </span>
                </li>
              ))}
            </ol>
          )}
          <button type="button" className="link" onClick={onAddHabit}>
            {t("New habit")}
          </button>
        </section>
      </div>

      {!currentMonth ? (
        <button
          type="button"
          className="today-jump"
          onClick={() => setYm([initial.getFullYear(), initial.getMonth()])}
        >
          {t("Back to {month}", { month: monthName(initial.getMonth()) })}
        </button>
      ) : null}

      <section className="card year-card" aria-label={t("Year in progress")}>
        <header className="card-head">
          <h2 className="card-title">{t("Year in progress")}</h2>
          <span className="card-sub tabular">{percent(yearStats.done, yearStats.scheduled)}%</span>
        </header>
        <AreaChart
          values={yearSeries}
          xLabels={yearMonths}
          todayIndex={diffDays(today, yearFrom)}
          height={150}
        />
        <p className="area-caption tabular">
          <span className="card-sub">{t("7-day average")}</span> {yearStats.done}/
          {yearStats.scheduled} <span className="card-sub">{t("so far")}</span>
        </p>
      </section>

      <p className="sr-only" role="status">
        {previousScore.score === null
          ? t("Discipline score is building")
          : t("Discipline score {n}, change {n2}", { n: score.score ?? 0, n2: change })}
        . {t("{n} days shown.", { n: monthDates(year, month).length })}
      </p>
    </div>
  );
}
