import { useStore } from "../lib/store";
import { habitIcon } from "../lib/icons";
import { habitRange, scheduledOn } from "../lib/score";
import { addDays, fullDayLabel, timeLabel } from "../lib/date";
import { t } from "../lib/i18n";

const DAY_MIN = 24 * 60;
const LANE_H = 58;
/** Blocks closer than this share the next lane instead of colliding. */
const GAP_MIN = 70;
/** Once a block starts this far along the axis it grows to the left of its time. */
const FLIP_AT = 68;
/** Axis ticks every three hours, with night shaded either side of the day. */
const TICKS = [3, 6, 9, 12, 15, 18, 21];

function toMinutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function DayTimeline() {
  const { state, today, done, actions, now } = useStore();
  const habits = state.habits.filter((h) => !h.archived && scheduledOn(h, today));
  const timed = habits.filter((h) => !!h.time);
  // With no times at all, today's habits are laid out one after another instead.
  const spaced = timed.length === 0;

  const items = (spaced ? habits : timed)
    .map((habit, index) => ({
      habit,
      minutes: spaced
        ? habits.length === 1
          ? 12 * 60
          : 7 * 60 + (index * 14 * 60) / (habits.length - 1)
        : toMinutes(habit.time as string),
    }))
    .sort((a, b) => a.minutes - b.minutes);

  const laneEnds: number[] = [];
  const placed = items.map((item) => {
    let lane = laneEnds.findIndex((end) => item.minutes >= end + GAP_MIN);
    if (lane === -1) {
      if (laneEnds.length < 3) {
        lane = laneEnds.length;
        laneEnds.push(0);
      } else {
        lane = 2;
      }
    }
    laneEnds[lane] = item.minutes;
    return { ...item, lane };
  });
  const lanes = Math.max(1, laneEnds.length);

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowLeft = (nowMinutes / DAY_MIN) * 100;
  const hint = spaced
    ? habits.length
      ? t("No times set. Habits are spaced evenly.")
      : null
    : habits.length > timed.length
      ? t("Only habits with a time appear here")
      : null;

  return (
    <section className="card timeline-card" aria-label={t("Today, by time")}>
      <header className="card-head">
        <h2 className="card-title">{t("Today, by time")}</h2>
        <span className="card-sub">{fullDayLabel(today)}</span>
      </header>

      {hint ? <p className="tl-hint">{hint}</p> : null}

      {habits.length === 0 ? (
        <p className="empty-sub slim">{t("Nothing scheduled today.")}</p>
      ) : (
        <div className="tl">
          <div className="tl-axis" aria-hidden="true">
            {TICKS.map((hour) => (
              <span key={hour} className="tl-tick" style={{ left: `${(hour / 24) * 100}%` }}>
                {timeLabel(`${String(hour).padStart(2, "0")}:00`)}
              </span>
            ))}
            <span className="tl-now-badge tabular" style={{ left: `${nowLeft}%` }}>
              {now.getHours()}
            </span>
          </div>

          <div className="tl-body">
            <div className="tl-bands" aria-hidden="true">
              <i style={{ left: "0%", width: `${(6 / 24) * 100}%` }} />
              <i style={{ left: `${(21 / 24) * 100}%`, width: `${(3 / 24) * 100}%` }} />
              <i
                className="tl-band-now"
                style={{ left: `${(Math.floor(nowMinutes / 60) / 24) * 100}%`, width: `${(1 / 24) * 100}%` }}
              />
            </div>

            <div className="tl-grid" aria-hidden="true">
              {TICKS.map((hour) => (
                <i key={hour} style={{ left: `${(hour / 24) * 100}%` }} />
              ))}
            </div>

            <div className="tl-rows" style={{ height: lanes * LANE_H }}>
              {placed.map(({ habit, minutes, lane }) => {
                const Icon = habitIcon(habit.icon);
                const isDone = done.has(`${habit.id}|${today}`);
                const left = (minutes / DAY_MIN) * 100;
                const when = spaced ? "" : `${timeLabel(habit.time as string)}, `;
                const rate = habitRange(state, habit, addDays(today, -29), today).rate;
                const pct = Math.round(rate * 100);
                return (
                  <button
                    key={habit.id}
                    type="button"
                    className="tl-block"
                    data-done={isDone}
                    data-spaced={spaced || undefined}
                    data-flip={left > FLIP_AT || undefined}
                    style={{ left: `${left}%`, top: lane * LANE_H }}
                    aria-pressed={isDone}
                    aria-label={`${habit.name}, ${when}${t(isDone ? "done" : "not done")}. ${t("30-day consistency")}: ${pct}%`}
                    onClick={() => actions.toggleMark(habit.id, today)}
                  >
                    <span className="tl-top">
                      <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
                      <span className="tl-name">{habit.name}</span>
                      {spaced ? null : (
                        <span className="tl-time tabular">{timeLabel(habit.time as string)}</span>
                      )}
                    </span>

                    <span className="tl-meta">
                      <span className="tl-pill">
                        <i aria-hidden="true" />
                        {t(isDone ? "Done" : "Open")}
                      </span>
                      <span className="tl-pct tabular">{pct}%</span>
                      <span className="tl-bar" aria-hidden="true">
                        <i style={{ width: `${pct}%` }} />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="tl-now" style={{ left: `${nowLeft}%` }} aria-hidden="true" />
          </div>
        </div>
      )}
    </section>
  );
}
