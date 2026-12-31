const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const MONTH_NAMES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

export const WEEKDAY_LABELS = ["L", "M", "X", "J", "V", "S", "D"] as const;

export function formatLocalIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function isoToday(): string {
  return formatLocalIso(new Date());
}

/** Restar meses en calendario local (evita desfaces UTC). */
export function isoMonthsAgo(months: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setMonth(d.getMonth() - months);
  return formatLocalIso(d);
}

export function isoStartOfMonth(d = new Date()): string {
  return formatLocalIso(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function isoStartOfYear(d = new Date()): string {
  return formatLocalIso(new Date(d.getFullYear(), 0, 1));
}

export function isIsoDate(raw: string): boolean {
  if (!ISO_DATE.test(raw)) return false;
  const year = Number(raw.slice(0, 4));
  const month = Number(raw.slice(5, 7));
  const day = Number(raw.slice(8, 10));
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function parseIsoLocal(iso: string): Date | null {
  if (!isIsoDate(iso)) return null;
  return new Date(
    Number(iso.slice(0, 4)),
    Number(iso.slice(5, 7)) - 1,
    Number(iso.slice(8, 10)),
    12,
    0,
    0,
    0,
  );
}

export function formatDisplayDate(iso: string): string {
  const date = parseIsoLocal(iso);
  if (!date) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getFullYear()}`;
}

/** Acepta `dd/mm/aaaa`, `d/m/aaaa` o `aaaa-mm-dd`. Vacío → `""`. Inválido → `null`. */
export function parseUserDate(raw: string): string | null {
  const text = raw.trim();
  if (!text) return "";
  if (isIsoDate(text)) return text;
  const match = text.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return isIsoDate(iso) ? iso : null;
}

export function monthCells(year: number, month: number): Array<string | null> {
  const first = new Date(year, month, 1);
  const startPad = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < startPad; i++) cells.push(null);
  for (let day = 1; day <= days; day++) {
    cells.push(formatLocalIso(new Date(year, month, day)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function clampIso(iso: string, min?: string, max?: string): string {
  if (min && iso < min) return min;
  if (max && iso > max) return max;
  return iso;
}

export type DateRange = {
  from?: string;
  to?: string;
};

export type DateRangePresetId =
  | "this-month"
  | "1m"
  | "3m"
  | "6m"
  | "this-year"
  | "1y"
  | "all";

export const DATE_RANGE_PRESETS: Array<{
  id: DateRangePresetId;
  label: string;
}> = [
  { id: "this-month", label: "Este mes" },
  { id: "1m", label: "Último mes" },
  { id: "3m", label: "Últimos 3 meses" },
  { id: "6m", label: "Últimos 6 meses" },
  { id: "this-year", label: "Este año" },
  { id: "1y", label: "Último año" },
  { id: "all", label: "Todo" },
];

export function rangeForPreset(id: DateRangePresetId): DateRange {
  const today = isoToday();
  switch (id) {
    case "this-month":
      return { from: isoStartOfMonth(), to: today };
    case "1m":
      return { from: isoMonthsAgo(1), to: today };
    case "3m":
      return { from: isoMonthsAgo(3), to: today };
    case "6m":
      return { from: isoMonthsAgo(6), to: today };
    case "this-year":
      return { from: isoStartOfYear(), to: today };
    case "1y":
      return { from: isoMonthsAgo(12), to: today };
    case "all":
      return {};
  }
}

export function matchRangePreset(
  from?: string,
  to?: string,
): DateRangePresetId | null {
  if (!from && !to) return "all";
  for (const preset of DATE_RANGE_PRESETS) {
    if (preset.id === "all") continue;
    const range = rangeForPreset(preset.id);
    if ((from ?? "") === (range.from ?? "") && (to ?? "") === (range.to ?? "")) {
      return preset.id;
    }
  }
  return null;
}
