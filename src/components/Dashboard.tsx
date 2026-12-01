import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BellOff,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  X,
} from "lucide-react";
import { useStore } from "../lib/store";
import type { Habit } from "../lib/types";
import {
  MONTH_NAMES,
  addDays,
  dayLabel,
  greeting,
  monthDates,
  monthTitle,
  parseISO,
  shiftMonth,
} from "../lib/date";
import {
  avgMood,
  closedRange,
  completionOn,
  currentScore,
  habitRange,
  monthCompletion,
  perfectDays,
  previousWeekScore,
  scoreChange,
  streakOf,
  weekStats,
} from "../lib/score";
import { changeLabel, percent } from "../lib/format";
import { resolveNotificationState } from "../lib/native";
import { affirmationFor } from "../lib/affirmations";
import { IS_WOMEN } from "../lib/variant";
import { useTween } from "../lib/motion";
import { Bar, LineChart, Ring, WeekBars } from "./Charts";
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
  const tweenedScore = useTween(score.score ?? 0);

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
  const mood = avgMood(state, today);

  const trend = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const d = addDays(today, -29 + i);
        const c = completionOn(state, d);
        return c.scheduled ? c.rate : null;
      }),
    [state, today],
  );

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
              label="Previous month"
              onClick={() => setYm(shiftMonth(year, month, -1))}
            >
              <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            </IconButton>
            <IconButton label="Next month" onClick={() => setYm(shiftMonth(year, month, 1))}>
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
          <IconButton label="Hide this" onClick={() => actions.patchSettings({ whyDismissedOn: today })}>
            <X size={14} strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
        </div>
      ) : null}

      {permission === "denied" && openScheduledToday.length > 0 ? (
        <div className="notif-banner" role="status">
          <BellOff size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>
            Notifications are off. Still open:{" "}
            {openScheduledToday.map((h) => h.name).join(", ")}
          </span>
        </div>
      ) : null}

      <div className="dash-row1">
        <section className="card score-card" aria-label="Discipline score">
          <header className="card-head">
            <h2 className="card-title">Discipline</h2>
            <span className="card-sub">30 days</span>
          </header>
          <button
            type="button"
            className="score-figure"
            aria-expanded={breakdown}
            aria-label={
              score.score === null
                ? "Discipline score building, show breakdown"
                : `Discipline score ${score.score}, show breakdown`
            }
            onClick={() => setBreakdown((v) => !v)}
          >
            {score.score === null ? (
              <span className="figure building">Building</span>
            ) : (
              <span className="figure tabular">{Math.round(tweenedScore)}</span>
            )}
            {score.score === null ? (
              <span className="card-sub tabular">{score.tracked}/7 days</span>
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
                { label: "Recent completion", weight: "60%", value: score.recent },
                { label: "Solid days", weight: "25%", value: score.solid },
                { label: "Momentum", weight: "15%", value: score.momentum },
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
            Weekly review
          </button>
        </section>

        <section className="card stat-card" aria-label="Today">
          <header className="card-head">
            <h2 className="card-title">Today</h2>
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
              <span className="card-sub">scheduled</span>
            </p>
          </div>
        </section>

        <section className="card stat-card" aria-label="Month consistency">
          <header className="card-head">
            <h2 className="card-title">This month</h2>
          </header>
          <div className="stat-body">
            <Ring value={monthStats.rate} size={72} stroke={6}>
              <span className="ring-num tabular">{percent(monthStats.done, monthStats.scheduled)}%</span>
            </Ring>
            <p className="stat-meta tabular">
              {monthStats.done}/{monthStats.scheduled}{" "}
              <span className="card-sub">so far</span>
            </p>
          </div>
        </section>

        <section className="card week-card" aria-label="This week">
          <header className="card-head">
            <h2 className="card-title">This week</h2>
            <span className="card-sub tabular">
              {weekDone}/{weekSched}
            </span>
          </header>
          <WeekBars days={week} />
        </section>
      </div>

      <Matrix year={year} month={month} onAddHabit={onAddHabit} />

      <div className="dash-row2">
        <TodayChecklist onEdit={onEditHabit} />
        <section className="card trend-card" aria-label="Consistency trend">
          <header className="card-head">
            <h2 className="card-title">Consistency trend</h2>
            <span className="card-sub">30 days</span>
          </header>
          <LineChart
            series={[{ values: trend, className: "line-accent", label: "Completion" }]}
            labels={[dayLabel(addDays(today, -29)), "Today"]}
            height={132}
            emptyLabel="No closed days yet"
          />
        </section>
      </div>

      <div className="dash-row3">
        <section className="card analysis-card" aria-label="Habit analysis">
          <header className="card-head">
            <h2 className="card-title">Habit analysis</h2>
            <span className="card-sub tabular">
              {perfect} perfect {perfect === 1 ? "day" : "days"}
              {mood !== null ? ` · mood ${mood.toFixed(1)}` : ""}
            </span>
          </header>

          {analysis.length === 0 ? (
            <p className="empty-sub">Add a habit to see how it is going.</p>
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
                  <span className="analysis-pct tabular">{percent(stats.done, stats.scheduled)}%</span>
                  <span className="analysis-streak tabular">
                    {streak.current}d · best {streak.best}d
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card top-card" aria-label="Top habits">
          <header className="card-head">
            <h2 className="card-title">Top habits</h2>
            <span className="card-sub">{MONTH_NAMES[initial.getMonth()]}</span>
          </header>
          {top.length === 0 ? (
            <p className="empty-sub">Nothing to rank yet.</p>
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
                  <span className="top-pct tabular">{percent(stats.done, stats.scheduled)}%</span>
                </li>
              ))}
            </ol>
          )}
          <button type="button" className="link" onClick={onAddHabit}>
            <Plus size={13} strokeWidth={1.5} aria-hidden="true" />
            New habit
          </button>
        </section>
      </div>

      {!currentMonth ? (
        <button
          type="button"
          className="today-jump"
          onClick={() => setYm([initial.getFullYear(), initial.getMonth()])}
        >
          Back to {MONTH_NAMES[initial.getMonth()]}
        </button>
      ) : null}

      <p className="sr-only" role="status">
        {previousScore.score === null
          ? "Discipline score is building"
          : `Discipline score ${score.score}, change ${change}`}
        . {monthDates(year, month).length} days shown.
      </p>
    </div>
  );
}
