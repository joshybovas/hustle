/**
 * Which time of year it is, and what the five-tap secret does with it.
 * Kept in one place so the logo decoration and the burst always agree.
 */

export type Season = "christmas" | "winter" | "spring" | "summer" | "autumn";
export type BurstKind = "confetti" | "sparkles" | "snow" | "leaves" | "petals";

export function seasonOn(date = new Date()): Season {
  const month = date.getMonth() + 1;
  if (month === 12 && date.getDate() <= 26) return "christmas";
  if (month === 12 || month === 1 || month === 2) return "winter";
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  return "autumn";
}

export function burstForSeason(season: Season): BurstKind {
  switch (season) {
    case "christmas":
    case "winter":
      return "snow";
    case "spring":
      return "petals";
    case "autumn":
      return "leaves";
    default:
      return "sparkles";
  }
}

type Listener = (kind: BurstKind) => void;

const listeners = new Set<Listener>();

/** Anything can fire the seasonal effect; the shell renders it. */
export function fireSeasonEffect(): void {
  const kind = burstForSeason(seasonOn());
  listeners.forEach((listener) => listener(kind));
}

export function onSeasonEffect(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
