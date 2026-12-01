import { useStore } from "../../lib/store";
import { monthShort, monthShortList, parseISO } from "../../lib/date";
import { t } from "../../lib/i18n";
import { rangeStats } from "../../lib/score";
import { percent } from "../../lib/format";
import { ColumnChart } from "../Charts";
import { Logo } from "../Logo";
import { NavRow } from "../NavRow";

export function YearScreen() {
  const { state, today } = useStore();
  const year = parseISO(today).getFullYear();
  const currentMonth = parseISO(today).getMonth();

  const values: number[] = [];
  let total = 0;
  let totalDone = 0;
  let totalScheduled = 0;

  for (let m = 0; m <= 11; m += 1) {
    const start = `${year}-${String(m + 1).padStart(2, "0")}-01`;
    const endOfMonth = new Date(year, m + 1, 0).getDate();
    const end = `${year}-${String(m + 1).padStart(2, "0")}-${String(endOfMonth).padStart(2, "0")}`;
    const stop = m > currentMonth ? start : m === currentMonth ? today : end;
    const stats = m > currentMonth ? { scheduled: 0, done: 0, rate: 0 } : rangeStats(state, start, stop);
    values.push(stats.rate);
    total += stats.rate;
    totalDone += stats.done;
    totalScheduled += stats.scheduled;
  }

  const scored = values.slice(0, currentMonth + 1);
  const bestValue = Math.max(...scored);
  const bestIndex = values.indexOf(bestValue);
  const average = scored.length ? total / scored.length : 0;

  return (
    <div className="screen year-screen">
      <div className="brand-row">
        <Logo />
      </div>

      <header className="page-head">
        <div>
          <h1 className="page-title">{year}</h1>
          <p className="card-sub">{t("Twelve months by consistency")}</p>
        </div>
        <span className="card-sub tabular">
          {t("{n}% overall", { n: percent(totalDone, totalScheduled) })}
        </span>
      </header>

      <NavRow />

      <section className="card">
        <header className="card-head">
          <h2 className="card-title">{t("Months")}</h2>
          <span className="card-sub tabular">
            {bestValue > 0 ? t("Best {month}", { month: monthShort(bestIndex) }) : t("No data yet")}
          </span>
        </header>
        <ColumnChart values={values} labels={monthShortList()} highlight={bestValue > 0 ? bestIndex : undefined} />
      </section>

      <section className="card">
        <header className="card-head">
          <h2 className="card-title">{t("Totals")}</h2>
        </header>
        <dl className="review-grid">
          <div className="review-stat">
            <dt>{t("Average consistency")}</dt>
            <dd className="tabular">{percent(average, 1)}%</dd>
          </div>
          <div className="review-stat">
            <dt>{t("Scheduled days done")}</dt>
            <dd className="tabular">
              {totalDone}/{totalScheduled}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
