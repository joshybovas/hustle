import { useCallback, useRef } from "react";
import { Heart, Snowflake, Sparkles } from "lucide-react";

function seasonalDetail(date: Date) {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  if (m === 12 && d >= 26) return "sparkle";
  if (m === 1 && d <= 2) return "sparkle";
  if (m === 2 && d >= 7 && d <= 14) return "heart";
  if (m === 10 && d >= 25) return "bat";
  if (m === 12 && d >= 15 && d <= 25) return "snow";
  return null;
}

function Bat() {
  return (
    <svg viewBox="0 0 16 8" className="logo-detail-svg" aria-hidden="true" fill="currentColor">
      <path d="M8 1.2c.6 0 1 .5 1.1 1.1.9-.9 2-1.4 3.2-1.5-.6.6-.9 1.4-.9 2.2 0 .9.4 1.6 1 2.1-1.3 0-2.5-.4-3.4-1.2-.3.5-.6 1-.9 1.6-.3-.6-.6-1.1-.9-1.6-.9.8-2.1 1.2-3.4 1.2.6-.5 1-1.2 1-2.1 0-.8-.3-1.6-.9-2.2 1.2.1 2.3.6 3.2 1.5.1-.6.5-1.1.9-1.1Z" />
    </svg>
  );
}

export function Logo({ onSecret }: { onSecret: () => void }) {
  const taps = useRef(0);
  const reset = useRef<number | null>(null);
  const detail = seasonalDetail(new Date());

  const handleTap = useCallback(() => {
    taps.current += 1;
    if (taps.current >= 5) {
      taps.current = 0;
      onSecret();
      return;
    }
    if (reset.current) window.clearTimeout(reset.current);
    reset.current = window.setTimeout(() => {
      taps.current = 0;
    }, 1400);
  }, [onSecret]);

  return (
    <button type="button" className="logo" onClick={handleTap} aria-label="Hustle">
      <span className="logo-mark" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="logo-word">Hustle</span>
      {detail ? (
        <span className="logo-detail" data-kind={detail} aria-hidden="true">
          {detail === "heart" ? (
            <Heart size={9} strokeWidth={1.5} />
          ) : detail === "snow" ? (
            <Snowflake size={9} strokeWidth={1.5} />
          ) : detail === "bat" ? (
            <Bat />
          ) : (
            <Sparkles size={9} strokeWidth={1.5} />
          )}
        </span>
      ) : null}
    </button>
  );
}
