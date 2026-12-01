import type { ReactNode } from "react";
import { weekdayLetter, weekdayOf } from "../lib/date";
import { t } from "../lib/i18n";
import { useTween } from "../lib/motion";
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
  const p = useTween(Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)));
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
  const reveal = useTween(1, 700);
  return (
    <div className="weekbars">
      {days.map((d) => (
        <div className="wb-col" key={d.date} data-today={d.isToday}>
          <div className="wb-track">
            <div
              className="wb-fill"
              data-empty={d.scheduled === 0}
              style={{ transform: `scaleY(${Math.max(0.02, d.rate * reveal)})` }}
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
  const reveal = useTween(1, 700);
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
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1 - reveal}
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
  const reveal = useTween(1, 700);
  return (
    <div className="column-chart">
      {values.map((v, i) => (
        <div className="cc-col" key={labels[i]} data-best={i === highlight}>
          <div className="cc-track">
            <div
              className="cc-fill"
              style={{ transform: `scaleY(${Math.max(0.015, v * reveal)})` }}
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
  const reveal = useTween(1, 600);
  return (
    <div className="mini-bar">
      <div className="mini-bar-fill" style={{ transform: `scaleX(${Math.max(0, value * reveal)})` }} />
    </div>
  );
}
