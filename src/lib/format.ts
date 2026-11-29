export const pad2 = (n: number) => String(n).padStart(2, "0");

export function percent(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 100);
}

export function changeLabel(value: number): string {
  if (value === 0) return "No change";
  return `${value > 0 ? "+" : "−"}${Math.abs(value)}`;
}
