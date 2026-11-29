import { useEffect, useRef } from "react";
import { pad2 } from "../lib/format";

const MINUTES = Array.from({ length: 12 }, (_, i) => pad2(i * 5));
const HOURS = Array.from({ length: 24 }, (_, i) => pad2(i));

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

  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>("[data-selected='true']");
    if (el && ref.current) {
      ref.current.scrollTop = el.offsetTop - ref.current.clientHeight / 2 + el.offsetHeight / 2;
    }
  }, [value]);

  return (
    <div className="wheel-col" role="listbox" aria-label={label} ref={ref}>
      {items.map((item) => (
        <button
          key={item}
          type="button"
          role="option"
          aria-selected={item === value}
          data-selected={item === value}
          className="wheel-item"
          onClick={() => onSelect(item)}
        >
          {item}
        </button>
      ))}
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

  return (
    <div className="wheel">
      <div className="wheel-hairline" aria-hidden="true" />
      <Column items={HOURS} value={pad2(Number(h))} onSelect={(next) => onChange(`${next}:${minute}`)} label="Hour" />
      <span className="wheel-colon" aria-hidden="true">:</span>
      <Column items={MINUTES} value={minute} onSelect={(next) => onChange(`${pad2(Number(h))}:${next}`)} label="Minute" />
    </div>
  );
}
