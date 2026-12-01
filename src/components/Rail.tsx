import {
  Activity,
  Calendar,
  CheckCheck,
  Flower2,
  LayoutGrid,
  Settings as SettingsIcon,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "../lib/types";
import { IS_WOMEN } from "../lib/variant";
import { Logo } from "./Logo";

type Item = { route: Route; label: string; Icon: LucideIcon };

const ITEMS: Item[] = [
  { route: "dashboard", label: "Dashboard", Icon: LayoutGrid },
  { route: "habits", label: "Habits", Icon: CheckCheck },
  { route: "mood", label: "Mood", Icon: Activity },
  { route: "year", label: "Year", Icon: Calendar },
];

export function Rail({
  route,
  onNavigate,
  divine,
  onSecret,
}: {
  route: Route;
  onNavigate: (next: Route) => void;
  divine: boolean;
  onSecret: () => void;
}) {
  const items = [...ITEMS];
  if (IS_WOMEN && divine) items.push({ route: "divine", label: "Divine", Icon: Flower2 });

  return (
    <nav className="rail" aria-label="Main" data-tauri-drag-region>
      <div className="rail-top">
        <Logo onSecret={onSecret} />
        {items.map(({ route: r, label, Icon }) => (
          <button
            key={r}
            type="button"
            className="rail-item"
            data-active={route === r}
            aria-label={label}
            aria-current={route === r ? "page" : undefined}
            onClick={() => onNavigate(r)}
          >
            <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
            <span className="rail-tip">{label}</span>
          </button>
        ))}
      </div>
      <div className="rail-bottom">
        <button
          type="button"
          className="rail-item"
          data-active={route === "settings"}
          aria-label="Settings"
          aria-current={route === "settings" ? "page" : undefined}
          onClick={() => onNavigate("settings")}
        >
          <SettingsIcon size={18} strokeWidth={1.5} aria-hidden="true" />
          <span className="rail-tip">Settings</span>
        </button>
      </div>
    </nav>
  );
}
