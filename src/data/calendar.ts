import type { Week } from "./types";

export const WINDOW_WEEKS = 13;
export const WORKING_DAYS_PER_WEEK = 5;

/** Monday of the week containing `date`. */
export function startOfWeek(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

export function isoWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/** Rolling 13-week window starting from the current week. */
export function buildWeeks(from: Date = new Date()): Week[] {
  const base = startOfWeek(from);
  return Array.from({ length: WINDOW_WEEKS }, (_, index) => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + index * 7);
    const isoWeek = isoWeekNumber(d);
    return {
      index,
      startDate: d.toISOString().slice(0, 10),
      isoWeek,
      label: `W${isoWeek}`,
    };
  });
}

export const weeks: Week[] = buildWeeks();

export function weekDate(index: number): string {
  return weeks[Math.max(0, Math.min(weeks.length - 1, index))]!.startDate;
}
