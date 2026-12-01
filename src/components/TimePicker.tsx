import { useEffect, useRef } from "react";
import { pad2 } from "../lib/format";

const MINUTES = Array.from({ length: 12 }, (_, i) => pad2(i * 5));
const HOURS = Array.from({ length: 24 }, (_, i) => pad2(i));

const ITEM = 36;
const VIEW = 168;
const CENTER = (VIEW - ITEM) / 2;

function snapMinute(value: string): string {
  const m = Number(value);
  return pad2(Math.min(55, Math.round(m / 5) * 5));
}

function Column({
  items,
  value,
  onSelect,
  label,
}: {
  items: string[];
  value: string;
  onSelect: (next: string) => void;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const acc = useRef(0);
  const lastStep = useRef(0);
  const index = Math.max(0, items.indexOf(value));

  /* A wheel notch (or a trackpad nudge) moves exactly one row. */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const now = performance.now();
      acc.current += event.deltaY;
      if (Math.abs(acc.current) < 24) return;
      acc.current = 0;
      // One notch, one row: a trackpad's stream of small deltas may not spin
      // the wheel faster than this.
      if (now - lastStep.current < 90) return;
      lastStep.current = now;
      const direction = event.deltaY > 0 ? 1 : -1;
      const current = items.indexOf(value);
      const next = Math.min(items.length - 1, Math.max(0, current + direction));
      if (next !== current) onSelect(items[next]);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [items, value, onSelect]);

  /* Clicking or focusing a row must never nudge the container's own scroll. */
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [value]);

  const step = (direction: 1 | -1) => {
    const next = Math.min(items.length - 1, Math.max(0, index + direction));
    if (next !== index) onSelect(items[next]);
  };

  return (
    <div
      className="wheel-col"
      role="listbox"
      aria-label={label}
      tabIndex={0}
      ref={ref}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          step(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          step(-1);
        } else if (event.key === "Home") {
          event.preventDefault();
          onSelect(items[0]);
        } else if (event.key === "End") {
          event.preventDefault();
          onSelect(items[items.length - 1]);
        }
      }}
    >
      <div className="wheel-track" style={{ transform: `translateY(${CENTER - index * ITEM}px)` }}>
        {items.map((item, i) => (
          <button
            key={item}
            type="button"
            role="option"
            aria-selected={i === index}
            data-selected={i === index}
            tabIndex={-1}
            className="wheel-item"
            onClick={() => onSelect(item)}
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}

export function TimeWheel({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [h, m] = value.split(":");
  const minute = snapMinute(m ?? "00");
  const hour = pad2(Number(h));

  return (
    <div className="wheel">
      <div className="wheel-hairline" aria-hidden="true" />
      <Column
        items={HOURS}
        value={hour}
        onSelect={(next) => onChange(`${next}:${minute}`)}
        label="Hour"
      />
      <span className="wheel-colon" aria-hidden="true">
        :
      </span>
      <Column
        items={MINUTES}
        value={minute}
        onSelect={(next) => onChange(`${hour}:${next}`)}
        label="Minute"
      />
    </div>
  );
}
