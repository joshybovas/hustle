import { createContext, useContext } from "react";
import type { Route } from "./types";

export type NavValue = {
  route: Route;
  go: (next: Route) => void;
  /** The Divine section only exists in the women's build, and only when enabled. */
  divine: boolean;
};

const NavContext = createContext<NavValue | null>(null);

export const NavProvider = NavContext.Provider;

export function useNav(): NavValue {
  const value = useContext(NavContext);
  if (!value) throw new Error("useNav must be used inside NavProvider");
  return value;
}
