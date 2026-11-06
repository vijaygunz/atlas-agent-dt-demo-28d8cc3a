import { getCalendarSettings } from './admin-calendar';
import type { Week } from "./types";
import { getWorkforceSettings } from './workforce-settings';
import { formatDate,formatNumber,t } from '@/locales/i18n';

export function commencingLabel(date:string,year=false){return t('calendar_commencing',{date:formatDate(date,{day:'numeric',month:'short',...(year?{year:'numeric' as const}:{}),timeZone:'UTC'})});}
export function displayWeek(index:number,from?:Date){const w=weekAt(index,from);return getWorkforceSettings().weekDisplay==='fy'?t('calendar_fy',{week:formatNumber(w.fyWeek)}):commencingLabel(w.weekCommencing);}
export function weekTooltip(index:number,from?:Date){const w=weekAt(index,from);return t('calendar_tooltip',{date:commencingLabel(w.weekCommencing,true),iso:formatNumber(w.isoWeek),fy:formatNumber(w.fyWeek)});}
export function weekRange(start=0,end=12,from?:Date){return `${commencingLabel(weekAt(start,from).startDate,true)} - ${commencingLabel(weekAt(end,from).startDate,true)}`;}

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

/** FY week 1 contains 1 June; the week containing the next 1 June resets to 1. */
export function financialWeekNumber(date: Date): number {
  const monday = startOfWeek(date);
  let year = monday.getUTCFullYear();
  const [month=6,day=1]=getCalendarSettings().fyStart.split('-').map(Number);
  let first = startOfWeek(new Date(Date.UTC(year, month-1, day)));
  if (monday < first) first = startOfWeek(new Date(Date.UTC(--year, month-1, day)));
  return Math.floor((monday.getTime() - first.getTime()) / (7 * 86400000)) + 1;
}

export function weekMetadata(date: Date) {
  const monday = startOfWeek(date);
  const weekCommencing = monday.toISOString().slice(0, 10);
  const isoWeek = isoWeekNumber(monday);
  return { weekCommencing, isoWeek, fyWeek: financialWeekNumber(monday) };
}

export function weekAt(index: number, from: Date = new Date()): Week {
  const d = startOfWeek(from);
  d.setUTCDate(d.getUTCDate() + index * 7);
  const metadata = weekMetadata(d);
  return { index, startDate: metadata.weekCommencing, ...metadata,
    get fyWeek(){return financialWeekNumber(d);},
    get label(){return getWorkforceSettings().weekDisplay==='fy'?t('calendar_fy',{week:formatNumber(financialWeekNumber(d))}):commencingLabel(metadata.weekCommencing);} };
}

/** Rolling window; the default length remains unchanged for existing stories. */
export function buildWeeks(from: Date = new Date(), count = WINDOW_WEEKS): Week[] {
  const base = startOfWeek(from);
  return Array.from({ length: count }, (_, index) => {
    return weekAt(index, base);
  });
}

export const weeks: Week[] = buildWeeks();

export function weekDate(index: number): string {
  return weeks[Math.max(0, Math.min(weeks.length - 1, index))]?.startDate ?? weekAt(index).startDate;
}
