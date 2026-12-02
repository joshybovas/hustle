import { useId, type ReactNode } from "react";
import { weekdayLetter, weekdayOf } from "../lib/date";
import { t } from "../lib/i18n";
import type { WeekDay } from "../lib/score";

export function Ring({
  value,
  size = 76,
  stroke = 6,
  children,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  className?: string;
}) {
  const p = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;

  return (
    <div className={`ring ${className ?? ""}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          className="ring-track"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
        />
        <circle
          className="ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - p)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}

export function WeekBars({ days }: { days: WeekDay[] }) {
  return (
    <div className="weekbars">
      {days.map((d) => (
        <div className="wb-col" key={d.date} data-today={d.isToday}>
          <div className="wb-track">
            <div
              className="wb-fill"
              data-empty={d.scheduled === 0}
              style={{ transform: `scaleY(${d.rate})` }}
            />
          </div>
          <span className="wb-letter">{weekdayLetter(weekdayOf(d.date))}</span>
        </div>
      ))}
    </div>
  );
}

export function LineChart({
  series,
  labels,
  height = 128,
  emptyLabel = t("No data yet"),
}: {
  series: { values: (number | null)[]; className: string; label: string }[];
  labels?: string[];
  height?: number;
  emptyLabel?: string;
}) {
  const width = 320;
  const pad = 6;
  const hasData = series.some((s) => s.values.some((v) => v !== null));

  if (!hasData) {
    return (
      <div className="chart-empty" style={{ height }}>
        {emptyLabel}
      </div>
    );
  }

  const count = Math.max(...series.map((s) => s.values.length), 2);

  return (
    <div className="line-chart" style={{ height }}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
        {[0.25, 0.5, 0.75].map((g) => (
          <line
            key={g}
            className="chart-grid"
            x1={pad}
            x2={width - pad}
            y1={pad + (height - pad * 2) * g}
            y2={pad + (height - pad * 2) * g}
          />
        ))}
        {series.map((s) => {
          const pts = s.values.map((v, i) => {
            if (v === null) return null;
            const x = pad + ((width - pad * 2) * i) / (count - 1);
            const y = pad + (height - pad * 2) * (1 - Math.max(0, Math.min(1, v)));
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          });
          const d = pts.filter(Boolean).join(" ");
          return (
            <polyline
              key={s.label}
              className={`chart-line ${s.className}`}
              points={d}
              fill="none"
            />
          );
        })}
      </svg>
      {labels ? (
        <div className="chart-labels">
          <span>{labels[0]}</span>
          <span>{labels[labels.length - 1]}</span>
        </div>
      ) : null}
    </div>
  );
}

export function ColumnChart({
  values,
  labels,
  highlight,
  suffix = "%",
}: {
  values: number[];
  labels: string[];
  highlight?: number;
  suffix?: string;
}) {
  return (
    <div className="column-chart">
      {values.map((v, i) => (
        <div className="cc-col" key={labels[i]} data-best={i === highlight}>
          <div className="cc-track">
            <div
              className="cc-fill"
              style={{ transform: `scaleY(${v})` }}
            />
          </div>
          <span className="cc-value">{Math.round(v * 100)}{suffix}</span>
          <span className="cc-label">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

export function Bar({ value }: { value: number }) {
  return (
    <div className="mini-bar">
      <div className="mini-bar-fill" style={{ transform: `scaleX(${Math.max(0, value)})` }} />
    </div>
  );
}

/**
 * Filled progress curve: one point per day, 0–100% on the vertical axis.
 * Gaps in `values` (days outside the selection) break the area rather than
 * drawing through them.
 */
export function AreaChart({
  values,
  xLabels = [],
  height = 140,
  todayIndex,
  emptyLabel = t("No data yet"),
}: {
  values: (number | null)[];
  xLabels?: { at: number; label: string }[];
  height?: number;
  todayIndex?: number;
  emptyLabel?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const width = 640;
  const pad = 8;
  const hasData = values.some((v) => v !== null);

  if (!hasData) {
    return (
      <div className="chart-empty" style={{ height }}>
        {emptyLabel}
      </div>
    );
  }

  const n = Math.max(values.length, 2);
  const px = (i: number) => pad + ((width - pad * 2) * i) / (n - 1);
  const py = (v: number) =>
    pad + (height - pad * 2) * (1 - Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0)));
  const base = height - pad;

  const runs: { x: number; y: number }[][] = [];
  let run: { x: number; y: number }[] = [];
  values.forEach((v, i) => {
    if (v === null) {
      if (run.length) runs.push(run);
      run = [];
      return;
    }
    run.push({ x: px(i), y: py(v) });
  });
  if (run.length) runs.push(run);

  return (
    <div className="area-chart">
      <div className="area-plot" style={{ height }}>
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={`area-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" className="area-stop-top" />
              <stop offset="100%" className="area-stop-bottom" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75].map((g) => (
            <line
              key={g}
              className="chart-grid"
              x1={pad}
              x2={width - pad}
              y1={pad + (height - pad * 2) * g}
              y2={pad + (height - pad * 2) * g}
            />
          ))}

          {typeof todayIndex === "number" && todayIndex >= 0 && todayIndex < n ? (
            <line
              className="chart-now"
              x1={px(todayIndex)}
              x2={px(todayIndex)}
              y1={pad}
              y2={base}
            />
          ) : null}

          {runs.map((points, i) => {
            const line = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
            const area = `M ${points[0].x.toFixed(1)},${base} L ${line.replaceAll(" ", " L ")} L ${points[
              points.length - 1
            ].x.toFixed(1)},${base} Z`;
            return (
              <g key={i}>
                <path className="area-fill" d={area} fill={`url(#area-${uid})`} />
                <polyline className="chart-line" points={line} fill="none" strokeLinejoin="round" />
              </g>
            );
          })}
        </svg>

        <div className="area-y" aria-hidden="true">
          <span>100%</span>
          <span>50%</span>
          <span>0%</span>
        </div>

        {xLabels.length ? (
          <div className="area-x" aria-hidden="true">
            {xLabels.map((entry) => (
              <span
                key={`${entry.at}-${entry.label}`}
                style={{ left: `${(entry.at / Math.max(1, n - 1)) * 100}%` }}
              >
                {entry.label}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
