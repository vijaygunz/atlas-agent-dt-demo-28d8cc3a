import { startOfWeek, weeks } from './calendar';
import { getCalendarSettings } from './admin-calendar';

export interface SearchWindow { startWeek: number; startDate: string; endDate: string; weeks: number; percent: number; source: string; outsideForecast: boolean }
const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
const WEEK_MS = 7 * 86400000;
export function dateToForecastWeek(date: string): number {
  return Math.round((startOfWeek(new Date(`${date}T00:00:00Z`)).getTime() - Date.parse(weeks[0]?.startDate ?? '2026-11-02')) / WEEK_MS);
}
export function parseRelativeWindow(text: string, now = new Date()): SearchWindow | null {
  const t = text.toLowerCase();
  let date: Date | null = null;
  let source = '';
  const relative = t.match(/\bin\s+(?:about\s+)?(\d+)\s+(months?|weeks?|days?)\b/);
  const quarter = t.match(/\bq([1-4])\s+(next|this)\s+fy\b/);
  const explicit = [...t.matchAll(/\b(?:from|starting|start)\s+(\d{4}-\d{2}-\d{2})\b/g)].at(-1);
  const month = t.match(new RegExp(`\\b(?:from|starting|available(?: from)?)\\s+(${MONTHS.join('|')})(?:\\s+(20\\d{2}))?\\b`));
  if (explicit) {
    date = new Date(`${explicit[1]}T00:00:00Z`); source = explicit[0];
  } else if (relative) {
    date = new Date(now); source = relative[0];
    const n = Number(relative[1]);
    if (relative[2]?.startsWith('month')) {
      const day = date.getUTCDate(); date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() + n);
      const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
      date.setUTCDate(Math.min(day, last));
    } else date.setUTCDate(date.getUTCDate() + n * (relative[2]?.startsWith('week') ? 7 : 1));
  } else if (quarter) {
    const [m = 6, d = 1] = getCalendarSettings().fyStart.split('-').map(Number);
    let y = now.getUTCFullYear();
    if (now < new Date(Date.UTC(y, m - 1, d))) y -= 1;
    if (quarter[2] === 'next') y += 1;
    date = new Date(Date.UTC(y, m - 1 + (Number(quarter[1]) - 1) * 3, d)); source = quarter[0];
  } else if (month) {
    const m = MONTHS.indexOf(month[1] ?? '');
    let y = Number(month[2] ?? now.getUTCFullYear());
    if (!month[2] && new Date(Date.UTC(y,m,1)) < startOfWeek(now)) y += 1;
    date = new Date(Date.UTC(y,m,1)); source = month[0];
  } else if (/available (now|immediately)/.test(t) || /\bfor \d+ weeks?\b/.test(t)) {
    date = now; source = 'this week';
  }
  if (!date || !Number.isFinite(date.getTime())) return null;
  const startDate = startOfWeek(date).toISOString().slice(0,10);
  const startWeek = dateToForecastWeek(startDate);
  const duration = Math.max(1, Number([...t.matchAll(/\bfor\s+(\d+)\s+weeks?\b/g)].at(-1)?.[1] ?? 4));
  const percent = Math.max(1, Math.min(100, Number([...t.matchAll(/(\d{1,3})\s*%/g)].at(-1)?.[1] ?? 50)));
  const end = startOfWeek(date); end.setUTCDate(end.getUTCDate() + (duration - 1) * 7);
  return { startWeek, startDate, endDate: end.toISOString().slice(0,10), weeks: duration, percent, source, outsideForecast: startWeek < 0 || startWeek + duration > 52 };
}