import { useRef } from "react";
import {
  Activity,
  Calendar,
  CheckCheck,
  Flower2,
  LayoutGrid,
  Settings as SettingsIcon,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "../lib/types";
import { useNav } from "../lib/nav";
import { t } from "../lib/i18n";

type Item = { route: Route; label: string; Icon: LucideIcon };

const ITEMS: Item[] = [
  { route: "dashboard", label: "Dashboard", Icon: LayoutGrid },
  { route: "habits", label: "Habits", Icon: CheckCheck },
  { route: "mood", label: "Mood", Icon: Activity },
  { route: "year", label: "Year", Icon: Calendar },
  { route: "progress", label: "Progress", Icon: TrendingUp },
];

/**
 * Floating glass navigation. Each button is its own container: the row itself
 * is transparent and ignores the pointer, so content shows through the gaps.
 */
export function NavRow() {
  const { route, go, divine } = useNav();
  const rowRef = useRef<HTMLElement>(null);

  const items = ITEMS.map((item) => ({ ...item, label: t(item.label) }));
  if (divine) items.push({ route: "divine", label: "Divine", Icon: Flower2 });
  items.push({ route: "settings", label: "Settings", Icon: SettingsIcon });

  const moveFocus = (direction: 1 | -1) => {
    const buttons = Array.from(
      rowRef.current?.querySelectorAll<HTMLButtonElement>(".nav-pill") ?? [],
    );
    if (!buttons.length) return;
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const from = current === -1 ? (direction === 1 ? -1 : 0) : current;
    const next = (from + direction + buttons.length) % buttons.length;
    buttons[next]?.focus();
  };

  return (
    <nav
      className="navrow"
      aria-label={t("Sections")}
      ref={rowRef}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          moveFocus(1);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          moveFocus(-1);
        }
      }}
    >
      {items.map(({ route: target, label, Icon }) => {
        const active = route === target;
        return (
          <button
            key={target}
            type="button"
            className="nav-pill"
            data-active={active}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            onClick={() => go(target)}
          >
            <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
            <span className="nav-label" aria-hidden={active ? undefined : true}>
              {label}
            </span>
            <span className="nav-tip" aria-hidden="true">
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
