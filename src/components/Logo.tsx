import { useCallback, useRef } from "react";
import { Flower2, Leaf, Snowflake, Sparkles, Sun } from "lucide-react";
import { fireSeasonEffect, seasonOn } from "../lib/season";

const TAPS_FOR_SECRET = 10;

/** The little seasonal flourish that rides next to the wordmark. */
function Hat() {
  return (
    <svg viewBox="0 0 16 12" className="logo-hat" aria-hidden="true">
      <path
        d="M2.4 9.1c.4-3 2.6-5.4 5.6-5.4 2.4 0 4.2 1.3 4.9 3.3.5-.2 1 0 1.2.5.2.5-.1 1-.6 1.1-1 .3-2.2.4-3.3.4H3.6c-.7 0-1.3-.4-1.2-1.1Z"
        fill="#c0313f"
      />
      <path d="M2.3 9.3h12" stroke="#f4f1ec" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12.6" cy="4.6" r="1.5" fill="#f4f1ec" />
    </svg>
  );
}

function Detail() {
  const season = seasonOn();
  if (season === "christmas") return <Hat />;
  if (season === "winter") return <Snowflake size={10} strokeWidth={1.5} />;
  if (season === "spring") return <Flower2 size={10} strokeWidth={1.5} />;
  if (season === "summer") return <Sun size={10} strokeWidth={1.5} />;
  return <Leaf size={10} strokeWidth={1.5} />;
}

export function Logo() {
  const taps = useRef(0);
  const reset = useRef<number | null>(null);

  const handleTap = useCallback(() => {
    taps.current += 1;
    if (taps.current >= TAPS_FOR_SECRET) {
      taps.current = 0;
      if (reset.current) window.clearTimeout(reset.current);
      fireSeasonEffect();
      return;
    }
    if (reset.current) window.clearTimeout(reset.current);
    reset.current = window.setTimeout(() => {
      taps.current = 0;
    }, 2000);
  }, []);

  return (
    <button type="button" className="logo" onClick={handleTap} aria-label="Hustle">
      <span className="logo-word">Hustle</span>
      <span className="logo-detail" data-season={seasonOn()} aria-hidden="true">
        <Detail />
        <Sparkles className="logo-spark" size={6} strokeWidth={1.5} aria-hidden="true" />
      </span>
    </button>
  );
}
