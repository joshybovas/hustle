import { useStore } from "../lib/store";
import { avgMood, closedRange, completionOn, currentScore, habitRange, scoreChange } from "../lib/score";
import { addDays, dayLabel } from "../lib/date";
import { t } from "../lib/i18n";
import { changeLabel, percent } from "../lib/format";
import { Sheet } from "./Overlay";
import { Ring } from "./Charts";

export function WeeklyReview({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, today } = useStore();
  const score = currentScore(state, today);
  const change = scoreChange(state, today);
  const last7 = closedRange(today, 7);
  const oldest = last7[last7.length - 1];

  let scheduled = 0;
  let done = 0;
  let solid = 0;
  let perfect = 0;

  for (const date of last7) {
    const c = completionOn(state, date);
    scheduled += c.scheduled;
    done += c.done;
    if (c.scheduled > 0 && c.rate >= 0.7) solid += 1;
    if (c.scheduled > 0 && c.done === c.scheduled) perfect += 1;
  }

  const from = addDays(today, -29);
  const ranked = state.habits
    .filter((h) => !h.archived)
    .map((h) => ({ habit: h, stats: habitRange(state, h, from, today) }))
    .filter((r) => r.stats.scheduled > 0)
    .sort((a, b) => b.stats.rate - a.stats.rate);

  const best = ranked[0];
  const weakest = ranked[ranked.length - 1];
  const mood = avgMood(state, today, 7);
  const completionRate = scheduled ? done / scheduled : 0;

  return (
    <Sheet open={open} onClose={onClose} labelledBy="review-title">
      <header className="sheet-head">
        <p className="card-sub">
          {dayLabel(oldest)} – {dayLabel(today)}
        </p>
        <h2 className="sheet-title" id="review-title">
          {t("Weekly review")}
        </h2>
      </header>

      <div className="review-hero">
        <Ring value={score.score === null ? 0 : score.score / 100} size={84} stroke={7}>
          <span className="ring-num tabular">
            {score.score === null ? "—" : Math.round(score.score)}
          </span>
        </Ring>
        <div>
          <p className="review-score-label">{t("Discipline score")}</p>
          <p className="delta" data-dir={change > 0 ? "up" : change < 0 ? "down" : "flat"}>
            {changeLabel(change)} {t("from last week")}
          </p>
        </div>
      </div>

      <dl className="review-grid">
        <div className="review-stat">
          <dt>{t("Completion")}</dt>
          <dd className="tabular">{percent(done, scheduled)}%</dd>
        </div>
        <div className="review-stat">
          <dt>{t("Solid days")}</dt>
          <dd className="tabular">{solid}/7</dd>
        </div>
        <div className="review-stat">
          <dt>{t("Perfect days")}</dt>
          <dd className="tabular">{perfect}</dd>
        </div>
        <div className="review-stat">
          <dt>{t("Average mood")}</dt>
          <dd className="tabular">{mood === null ? "—" : mood.toFixed(1)}</dd>
        </div>
        <div className="review-stat wide">
          <dt>{t("Strongest habit")}</dt>
          <dd>{best ? `${best.habit.name} · ${percent(best.stats.done, best.stats.scheduled)}%` : "—"}</dd>
        </div>
        <div className="review-stat wide">
          <dt>{t("Weakest habit")}</dt>
          <dd>
            {weakest && weakest !== best
              ? `${weakest.habit.name} · ${percent(weakest.stats.done, weakest.stats.scheduled)}%`
              : "—"}
          </dd>
        </div>
      </dl>

      <p className="review-note tabular">
        {t("{done} of {scheduled} scheduled habits done · {pct}% of the week", {
          done,
          scheduled,
          pct: Math.round(completionRate * 100),
        })}
      </p>

      <div className="sheet-actions">
        <button type="button" className="btn btn-primary" onClick={onClose}>
          {t("Done")}
        </button>
      </div>
    </Sheet>
  );
}
