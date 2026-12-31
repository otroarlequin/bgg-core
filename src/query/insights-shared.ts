export { parseJsonArray } from "../utils/json-array.js";

export function yearOf(isoDate: string): number | null {
  const year = Number(isoDate.slice(0, 4));
  return Number.isFinite(year) && year >= 1970 ? year : null;
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso.slice(0, 10)}T12:00:00Z`);
  const b = Date.parse(`${toIso.slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

export function addDays(iso: string, delta: number): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Calendar date in the app timezone (Fly runs in UTC). */
export const APP_TIMEZONE = process.env.BGG_TIMEZONE?.trim() || "America/Bogota";

export function todayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function pct(part: number, total: number): number | null {
  if (total <= 0) return null;
  return round1((part / total) * 100);
}
