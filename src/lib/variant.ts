import type { Variant } from "./types";

function resolveVariant(): Variant {
  if (import.meta.env.DEV) {
    const q = new URLSearchParams(window.location.search).get("variant");
    if (q === "women" || q === "men") return q;
  }
  const env = import.meta.env.VITE_VARIANT;
  return env === "women" ? "women" : "men";
}

export const VARIANT: Variant = resolveVariant();
export const IS_WOMEN = VARIANT === "women";
export const IS_MEN = VARIANT === "men";
export const APP_ID = IS_WOMEN ? "hustle.women" : "hustle.men";
export const APP_NAME = "Hustle";
