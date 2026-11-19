/**
 * SEA overview for the SEA RM Lead: composes existing SEA selectors only
 * (history actuals/frozen forecasts, shared weekly capacity via supply rows, opportunities,
 * alerts, leakage). Summary sentences come from fixed templates.
 */
import { fyStartFor } from './sea-reports';
import { getRegionProfile } from '@/config/regions';
import { weekAt } from './calendar';
import { getSeaHistory, getSeaActuals } from './sea-history';
import { seaBookingWeekHours, SEA_BOOKING_STATUSES, type SeaBooking } from './sea-bookings';
import { seaBookingBand } from './sea-workspace';
import { supplyTotals, benchMatrix, type SeaSupplyRow } from './sea-capacity-bench';
import type { SeaAlert } from './sea-alerts';
import { SEA_ALERT_RULES_LABEL } from './sea-overview-labels';

/** Prototype planning target for SEA utilisation (percent of usable hours). */
export const SEA_UTILISATION_TARGET = 80;
export type SplitBy = 'country' | 'level';
const r1 = (n: number) => Math.round(n * 10) / 10;
const pct = (h: number, c: number) => c > 0 ? r1(h / c * 100) : 0;

interface Opp { winBand: string; roles: { status: string; hoursPerWeek: number; start: string; end: string; bookingStatus?: string }[] }

/** Weekly actual utilisation (last 26 completed weeks) per group, from timesheet actuals over frozen-week capacity. */
export function actualSeries(people: Set<string>, split: SplitBy) {
  const h = getSeaHistory(), asOf = new Date(h.asOf), act = new Map<string, number>();
  for (const a of getSeaActuals()) if (people.has(a.employeeId)) act.set(`${a.employeeId}:${a.week}`, (act.get(`${a.employeeId}:${a.week}`) ?? 0) + a.actualHours);
  const weeks = Array.from({ length: 26 }, (_, i) => weekAt(i - 26, asOf).startDate), idx = new Map(weeks.map((w, i) => [w, i]));
  const g = new Map<string, { hours: number[]; cap: number[]; fc: number[] }>(), seen = new Set<string>(), fcSum = new Map<string, number>();
  const cell = (k: string) => { let x = g.get(k); if (!x) { x = { hours: weeks.map(() => 0), cap: weeks.map(() => 0), fc: weeks.map(() => 0) }; g.set(k, x); } return x; };
  for (const s of h.snapshots) { if (s.capturedWeek !== s.week || !people.has(s.employeeId)) continue; const i = idx.get(s.week); if (i === undefined) continue; const k = `${s.employeeId}:${s.week}`; fcSum.set(k, (fcSum.get(k) ?? 0) + s.forecastHours); }
  for (const s of h.snapshots) {
    if (s.capturedWeek !== s.week || !people.has(s.employeeId)) continue; const i = idx.get(s.week); if (i === undefined) continue;
    const k = `${s.employeeId}:${s.week}`; if (seen.has(k)) continue; seen.add(k);
    for (const key of ['All', split === 'country' ? s.country : s.level, `C:${s.country} ${s.level}s`]) { const c = cell(key); c.hours[i]! += act.get(k) ?? 0; c.cap[i]! += s.capacityHours; c.fc[i]! += fcSum.get(k) ?? 0; }
  }
  return { weeks, groups: g };
}
const inc = (a: number[], i: number, v: number) => { a[i] = (a[i] ?? 0) + v; };
/** Forecast utilisation next N weeks per group from shared weekly capacity (booked ÷ usable). */
export function forecastSeries(rows: readonly SeaSupplyRow[], split: SplitBy) {
  const n = Math.min(12, rows[0]?.weeks.length ?? 12), g = new Map<string, { booked: number[]; usable: number[]; free: number[]; bench: number[]; heads: number[] }>();
  for (const r of rows) for (const key of ['All', split === 'country' ? r.person.homeCountry : r.person.levelBand]) {
    let c = g.get(key)!; if (!c) { c = { booked: Array(n).fill(0), usable: Array(n).fill(0), free: Array(n).fill(0), bench: Array(n).fill(0), heads: Array(n).fill(0) }; g.set(key, c); }
    for (let w = 0; w < n; w++) { const x = r.weeks[w]; if (!x) continue; inc(c.booked, w, x.bookedHours); inc(c.usable, w, x.usableHours); inc(c.free, w, x.freeHours); if (x.usableHours > 0) { inc(c.heads, w, 1); if (x.bookedHours === 0) inc(c.bench, w, 1); } }
  }
  return { weeks: Array.from({ length: n }, (_, i) => weekAt(i).startDate), groups: g };
}
export function utilisationChart(a: ReturnType<typeof actualSeries>, f: ReturnType<typeof forecastSeries>, keys: string[]) {
  return [...a.weeks.map((week, i) => ({ week, kind: 'actual' as const, ...Object.fromEntries(keys.map(k => [k, pct(a.groups.get(k)?.hours[i] ?? 0, a.groups.get(k)?.cap[i] ?? 0)])) })),
    ...f.weeks.map((week, i) => ({ week, kind: 'forecast' as const, ...Object.fromEntries(keys.map(k => [k, pct(f.groups.get(k)?.booked[i] ?? 0, f.groups.get(k)?.usable[i] ?? 0)])) }))];
}
/** Demand hours per win band per week (bookings + open role hours) vs available capacity (usable hours). */
export function demandVsSupply(bookings: readonly SeaBooking[], opps: readonly Opp[], f: ReturnType<typeof forecastSeries>, asOf = new Date()) {
  return f.weeks.map((week, w) => {
    const row: Record<string, number | string> = { week, capacity: r1(f.groups.get('All')?.usable[w] ?? 0) };
    for (const b of SEA_BOOKING_STATUSES) row[b] = 0;
    for (const b of bookings) { const hrs = seaBookingWeekHours(b, w, asOf); if (hrs) row[seaBookingBand(b)] = (row[seaBookingBand(b)] as number ?? 0) + hrs; }
    const end = weekAt(w, asOf).startDate;
    for (const o of opps) for (const r of o.roles) if (r.status === 'open' && r.start <= end && r.end >= end) { const band = r.bookingStatus ?? o.winBand; row[band] = (row[band] as number ?? 0) + r.hoursPerWeek; }
    for (const b of SEA_BOOKING_STATUSES) row[b] = r1(row[b] as number);
    return row;
  });
}
export const ALERT_AGE_BANDS = ['0–2 days', '3–5 days', '6–10 days', 'Over 10 days'] as const;
export const ageBand = (d: number) => d <= 2 ? ALERT_AGE_BANDS[0] : d <= 5 ? ALERT_AGE_BANDS[1] : d <= 10 ? ALERT_AGE_BANDS[2] : ALERT_AGE_BANDS[3];
export function alertsByTypeAge(alerts: readonly SeaAlert[], age: (a: SeaAlert) => number) {
  const m = new Map<string, Record<string, number | string>>();
  for (const a of alerts) { const k = SEA_ALERT_RULES_LABEL[a.ruleId] ?? a.ruleId, r = m.get(k) ?? { type: k, ruleId: a.ruleId, ...Object.fromEntries(ALERT_AGE_BANDS.map(b => [b, 0])) }; const b = ageBand(age(a)); r[b] = (r[b] as number) + 1; m.set(k, r); }
  return [...m.values()];
}
export interface OverviewNumbers { ytdActualPct: number; ytdForecastPct: number; ytdFrom: string; next12Pct: number; benchPct: number; availableFte: number; benchOver: number; openSoldRoles: number; openAlerts: number; alertsOver5: number; focus: { key: string; gapPts: number } | null; focusSplit: SplitBy }
export function ytd(a: ReturnType<typeof actualSeries>, key = 'All', asOf = new Date(getSeaHistory().asOf)) {
  const year = fyStartFor(asOf.toISOString().slice(0,10)), g = a.groups.get(key); let h = 0, c = 0, fc = 0, from = '';
  a.weeks.forEach((w, i) => { if (w >= year && g) { if (!from) from = w; h += g.hours[i]!; c += g.cap[i]!; fc += g.fc[i]!; } });
  return { actualPct: pct(h, c), forecastPct: pct(fc, c), from, shortfall: fc - h };
}
export function overviewNumbers(rows: readonly SeaSupplyRow[], a: ReturnType<typeof actualSeries>, f: ReturnType<typeof forecastSeries>, opps: readonly Opp[], alerts: readonly SeaAlert[], age: (x: SeaAlert) => number, split: SplitBy): OverviewNumbers {
  const t = supplyTotals(rows), y = ytd(a), all = f.groups.get('All');
  let focus: OverviewNumbers['focus'] = null;
  for (const k of a.groups.keys()) { if (!k.startsWith('C:')) continue; const z = ytd(a, k); const gap = r1(z.actualPct - z.forecastPct); if (z.shortfall > 0 && (!focus || gap < focus.gapPts)) focus = { key: k.slice(2), gapPts: gap }; }
  return { ytdActualPct: y.actualPct, ytdForecastPct: y.forecastPct, ytdFrom: y.from, next12Pct: pct(all?.booked.reduce((s, x) => s + x, 0) ?? 0, all?.usable.reduce((s, x) => s + x, 0) ?? 0),
    benchPct: rows.length ? r1(t.bench / rows.length * 100) : 0, availableFte: t.available, benchOver: t['bench-over'],
    openSoldRoles: opps.filter(o => o.winBand === 'Sold').flatMap(o => o.roles).filter(r => r.status === 'open' && (r.bookingStatus ?? 'Sold') === 'Sold').length,
    openAlerts: alerts.length, alertsOver5: alerts.filter(x => age(x) > 5).length, focus, focusSplit: split };
}
/** Fixed sentence templates only; no generated prose. */
export function overviewSummary(n: OverviewNumbers) {
  const gap = r1(n.ytdActualPct - n.ytdForecastPct), out: string[] = [];
  out.push(Math.abs(gap) < 0.1 ? `Utilisation is on forecast at ${n.ytdActualPct}%.` : `Utilisation is ${Math.abs(gap)} points ${gap < 0 ? 'below' : 'above'} forecast${gap < 0 && n.focus ? `, mainly ${n.focus.key}` : ''}.`);
  out.push(n.ytdActualPct < SEA_UTILISATION_TARGET ? `Actual utilisation is ${r1(SEA_UTILISATION_TARGET - n.ytdActualPct)} points under the ${SEA_UTILISATION_TARGET}% target.` : `Actual utilisation meets the ${SEA_UTILISATION_TARGET}% target.`);
  out.push(`${n.benchOver} ${n.benchOver === 1 ? 'person has' : 'people have'} been on bench over ${getRegionProfile('SEA').benchAlertWeeks} weeks.`);
  if (n.openSoldRoles) out.push(`${n.openSoldRoles} open ${n.openSoldRoles === 1 ? 'role needs' : 'roles need'} filling on Sold projects.`);
  if (n.alertsOver5) out.push(`${n.alertsOver5} of ${n.openAlerts} open alerts are older than 5 days.`);
  return out;
}
export { benchMatrix };
