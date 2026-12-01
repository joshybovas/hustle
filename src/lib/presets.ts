import { IS_WOMEN } from "./variant";
import { t } from "./i18n";

export type Preset = { name: string; icon: string };

const MEN_PRESETS: Preset[] = [
  { name: "Wake up at 06:00", icon: "sunrise" },
  { name: "Meditation", icon: "brain" },
  { name: "Gym", icon: "dumbbell" },
  { name: "Cold shower", icon: "droplets" },
  { name: "Deep work", icon: "target" },
  { name: "Read 10 pages", icon: "bookopen" },
  { name: "Sleep before 23:00", icon: "moon" },
];

const WOMEN_PRESETS: Preset[] = [
  { name: "Wake up at 07:00", icon: "sunrise" },
  { name: "Skincare", icon: "sparkles" },
  { name: "Move your body", icon: "footprints" },
  { name: "Hydrate", icon: "glasswater" },
  { name: "Evening reflection", icon: "notebookpen" },
  { name: "Read 10 pages", icon: "bookopen" },
  { name: "Sleep before 23:00", icon: "moon" },
];

/** Translated at read time, so the chips follow the chosen language. */
export function presets(): Preset[] {
  return (IS_WOMEN ? WOMEN_PRESETS : MEN_PRESETS).map((preset) => ({
    icon: preset.icon,
    name: t(preset.name),
  }));
}

export const MAX_HABITS = 12;
