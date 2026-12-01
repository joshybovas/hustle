import type { CSSProperties } from "react";
import { useStore } from "../../lib/store";
import { monthDates, monthName, monthShort, parseISO } from "../../lib/date";
import { t } from "../../lib/i18n";
import { completionOn } from "../../lib/score";
import { LineChart } from "../Charts";
import { Logo } from "../Logo";
import { NavRow } from "../NavRow";

function Slider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="mood-slider">
      <div className="mood-slider-head">
        <span className="row-label">{label}</span>
        <span className="figure-sm tabular">{value}</span>
      </div>
      <input
        className="range"
        type="range"
        min={0}
        max={10}
        step={1}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--fill": `${value * 10}%` } as CSSProperties}
      />
      <div className="ticks" aria-hidden="true">
        {Array.from({ length: 11 }, (_, i) => (
          <span key={i} data-past={i <= value} />
        ))}
      </div>
    </div>
  );
}

export function MoodScreen() {
  const { state, today, actions } = useStore();
  const d = parseISO(today);
  const dates = monthDates(d.getFullYear(), d.getMonth());
  const entry = state.moods[today] ?? { mood: 5, motivation: 5 };

  const mood = dates.map((date) => (state.moods[date] ? state.moods[date].mood / 10 : null));
  const motivation = dates.map((date) =>
    state.moods[date] ? state.moods[date].motivation / 10 : null,
  );
  const completion = dates.map((date) => {
    if (date > today) return null;
    const c = completionOn(state, date);
    if (!c.scheduled) return null;
    return c.rate;
  });

  const logged = Object.keys(state.moods).length;

  return (
    <div className="screen mood-screen">
      <div className="brand-row">
        <Logo />
      </div>

      <header className="page-head">
        <div>
          <h1 className="page-title">{t("Mood")}</h1>
          <p className="card-sub">
            {logged === 1
              ? t("{month} · {n} day logged", { month: monthName(d.getMonth()), n: logged })
              : t("{month} · {n} days logged", { month: monthName(d.getMonth()), n: logged })}
          </p>
        </div>
        <span className="card-sub tabular">{t("Today")}</span>
      </header>

      <NavRow />

      <section className="card">
        <header className="card-head">
          <h2 className="card-title">{t("Today")}</h2>
          <span className="card-sub">{t("0 to 10")}</span>
        </header>
        <div className="mood-sliders">
          <Slider
            label={t("Mood")}
            value={entry.mood}
            onChange={(next) => actions.setMood(today, { mood: next })}
          />
          <Slider
            label={t("Motivation")}
            value={entry.motivation}
            onChange={(next) => actions.setMood(today, { motivation: next })}
          />
        </div>
      </section>

      <section className="card">
        <header className="card-head">
          <h2 className="card-title">{t("Against completion")}</h2>
          <span className="chart-legend">
            <span className="legend-item"><i className="dot mood" />{t("Mood")}</span>
            <span className="legend-item"><i className="dot motivation" />{t("Motivation")}</span>
            <span className="legend-item"><i className="dot completion" />{t("Completion")}</span>
          </span>
        </header>
        <LineChart
          series={[
            { values: mood, className: "line-mood", label: t("Mood") },
            { values: motivation, className: "line-motivation", label: t("Motivation") },
            { values: completion, className: "line-completion", label: t("Completion") },
          ]}
          labels={[monthShort(d.getMonth()), today.slice(-2)]}
          height={188}
          emptyLabel={t("Log a mood to see the month")}
        />
      </section>
    </div>
  );
}
