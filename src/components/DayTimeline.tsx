import { useStore } from "../lib/store";
import { habitIcon } from "../lib/icons";
import { scheduledOn } from "../lib/score";
import { timeLabel } from "../lib/date";
import { t } from "../lib/i18n";

const DAY_MIN = 24 * 60;
const LANE_H = 30;
/** Blocks closer than this share the next lane instead of colliding. */
const GAP_MIN = 100;
/** Once a block starts this far along the axis it grows to the left of its time. */
const FLIP_AT = 68;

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
        {hint ? <span className="card-sub">{hint}</span> : null}
      </header>

      {habits.length === 0 ? (
        <p className="empty-sub slim">{t("Nothing scheduled today.")}</p>
      ) : (
        <div className="tl">
          <div className="tl-grid" aria-hidden="true">
            {[6, 12, 18].map((hour) => (
              <i key={hour} style={{ left: `${(hour / 24) * 100}%` }} />
            ))}
          </div>

          <div className="tl-rows" style={{ height: lanes * LANE_H }}>
            {placed.map(({ habit, minutes, lane }) => {
              const Icon = habitIcon(habit.icon);
              const isDone = done.has(`${habit.id}|${today}`);
              const left = (minutes / DAY_MIN) * 100;
              const when = spaced ? "" : `${timeLabel(habit.time as string)}, `;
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
                  aria-label={`${habit.name}, ${when}${t(isDone ? "done" : "not done")}`}
                  onClick={() => actions.toggleMark(habit.id, today)}
                >
                  <Icon size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span className="tl-name">{habit.name}</span>
                  {spaced ? null : (
                    <span className="tl-time tabular">{timeLabel(habit.time as string)}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="tl-now" style={{ left: `${(nowMinutes / DAY_MIN) * 100}%` }} aria-hidden="true">
            <i />
          </div>

          <div className="tl-hours" aria-hidden="true">
            {[6, 12, 18].map((hour) => (
              <span key={hour} style={{ left: `${(hour / 24) * 100}%` }}>
                {timeLabel(`${String(hour).padStart(2, "0")}:00`)}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
