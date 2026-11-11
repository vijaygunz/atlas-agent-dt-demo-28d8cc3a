/**
 * SEA Utilisation Leakage: completed weeks where timesheet actuals fall below the frozen
 * weekly forecast snapshot. Pure arithmetic over sea-history; follow-up drafts are never sent.
 */
import { weekAt } from './calendar';
import { createLocalList } from './local-store';
import { getPersona } from './session';
import { auditEvents } from './seed';
import { getSeaData } from './sea-seed';
import { getSeaActuals, getSeaHistory } from './sea-history';

export type LeakagePeriod = 'week' | 'period' | 'month' | 'ytd' | 'custom';
export interface LeakageRow { id: string; employeeId: string; name: string; level: string; country: string; engagementCode: string; engagement: string; week: string; forecast: number; actual: number; shortfall: number; variancePct: number | null }
const r1 = (n: number) => Math.round(n * 10) / 10;
/** shortfall = forecast − actual; variance % = (actual − forecast) / forecast, only when forecast > 0. */
export function leakageMath(forecast: number, actual: number) {
  return { shortfall: r1(forecast - actual), variancePct: forecast > 0 ? r1((actual - forecast) / forecast * 100) : null };
}
/** Completed weeks only: the current week's actuals are partial, so it never counts as leakage. */
export function leakageRange(period: LeakagePeriod, asOf = new Date(), custom?: { from: string; to: string }) {
  const last = weekAt(-1, asOf).startDate;
  if (period === 'week') return { from: last, to: last };
  if (period === 'period') return { from: weekAt(-4, asOf).startDate, to: last };
  if (period === 'month') return { from: `${weekAt(0, asOf).startDate.slice(0, 7)}-01`, to: last };
  if (period === 'ytd') return { from: `${asOf.getUTCFullYear()}-01-01`, to: last };
  return { from: custom?.from ?? last, to: custom?.to && custom.to < weekAt(0, asOf).startDate ? custom.to : last };
}
let cache: { key: unknown; rows: LeakageRow[] } | null = null;
export function allLeakageRows(): LeakageRow[] {
  const h = getSeaHistory(), actuals = getSeaActuals();
  if (cache?.key === actuals.length + ':' + h.asOf) return cache.rows;
  const d = getSeaData(), people = new Map(d.practitioners.map(p => [p.employeeId, p])), eng = new Map(d.engagements.map(e => [e.engagementCode, e.name]));
  const act = new Map(actuals.map(a => [`${a.employeeId}:${a.engagementCode}:${a.week}`, a.actualHours])), current = weekAt(0, new Date(h.asOf)).startDate;
  const rows: LeakageRow[] = [];
  for (const s of h.snapshots) {
    if (s.capturedWeek !== s.week || !s.engagementCode || s.week >= current) continue;
    const actual = act.get(`${s.employeeId}:${s.engagementCode}:${s.week}`); if (actual === undefined) continue;
    const p = people.get(s.employeeId);
    rows.push({ id: `${s.employeeId}:${s.engagementCode}:${s.week}`, employeeId: s.employeeId, name: p?.name ?? s.employeeId, level: s.level, country: s.country, engagementCode: s.engagementCode, engagement: eng.get(s.engagementCode) ?? 'Engagement not recorded', week: s.week, forecast: s.forecastHours, actual, ...leakageMath(s.forecastHours, actual) });
  }
  cache = { key: actuals.length + ':' + h.asOf, rows };
  return rows;
}
export function leakageRows(range: { from: string; to: string }, people?: Set<string>, negativeOnly = true) {
  return allLeakageRows().filter(r => r.week >= range.from && r.week <= range.to && (!people || people.has(r.employeeId)) && (!negativeOnly || r.shortfall > 0))
    .sort((a, b) => b.shortfall - a.shortfall || a.name.localeCompare(b.name));
}
export function leakageTiles(rows: LeakageRow[]) {
  const neg = rows.filter(r => r.shortfall > 0), withPct = rows.filter(r => r.variancePct !== null);
  return { shortfallHours: r1(neg.reduce((s, r) => s + r.shortfall, 0)), negativePeople: new Set(neg.map(r => r.employeeId)).size, avgVariancePct: withPct.length ? r1(withPct.reduce((s, r) => s + (r.variancePct ?? 0), 0) / withPct.length) : 0 };
}
export function leakageTrend(people?: Set<string>, asOf = new Date(getSeaHistory().asOf)) {
  const all = allLeakageRows();
  return Array.from({ length: 13 }, (_, i) => { const week = weekAt(i - 13, asOf).startDate; return { week, shortfall: r1(all.filter(r => r.week === week && r.shortfall > 0 && (!people || people.has(r.employeeId))).reduce((s, r) => s + r.shortfall, 0)) }; });
}
export interface LeakageFollowUp { id: string; employeeId: string; rowIds: string[]; channel: 'mail app' | 'copy'; by: string; at: string }
export const leakageFollowUps = createLocalList<LeakageFollowUp>('atlas-sea-leakage-followups');
const fmtWeek = (w: string) => `w/c ${new Date(`${w}T00:00:00Z`).toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`;
/** One draft per person; totals are sums of the selected rows. */
export function draftFollowUps(rows: LeakageRow[], sender = getPersona()?.name ?? 'SEA Scheduling') {
  const by = new Map<string, LeakageRow[]>(); for (const r of rows) by.set(r.employeeId, [...(by.get(r.employeeId) ?? []), r]);
  return [...by].map(([employeeId, list]) => {
    const sorted = [...list].sort((a, b) => a.week.localeCompare(b.week)), f = r1(list.reduce((s, r) => s + r.forecast, 0)), a = r1(list.reduce((s, r) => s + r.actual, 0)), first = list[0]!.name.split(' ')[0];
    const lines = sorted.map(r => `- ${fmtWeek(r.week)} · ${r.engagement} (${r.engagementCode}): forecast ${r.forecast}h, actual ${r.actual}h, shortfall ${r.shortfall}h`);
    return { employeeId, name: list[0]!.name, rowIds: list.map(r => r.id), forecast: f, actual: a, shortfall: r1(f - a),
      subject: `Timesheet check: ${r1(f - a)}h below forecast`,
      body: `Hi ${first},\n\nI hope you're well. While reviewing timesheets, I noticed your recorded hours are below what was scheduled:\n\n${lines.join('\n')}\n\nTotal: forecast ${f}h, actual ${a}h, shortfall ${r1(f - a)}h.\n\nCould you let me know if any time is still to be entered, or if the schedule should be updated? Thank you.\n\nKind regards,\n${sender}` };
  });
}
export function logFollowUp(employeeId: string, rowIds: string[], channel: LeakageFollowUp['channel']) {
  const by = getPersona()?.name ?? 'SEA Scheduler', at = new Date().toISOString();
  const entry: LeakageFollowUp = { id: crypto.randomUUID(), employeeId, rowIds, channel, by, at };
  leakageFollowUps.set([entry, ...leakageFollowUps.all()]);
  auditEvents.push({ id: `aud-${entry.id}`, timestamp: at, agent: by, action: 'Utilisation leakage follow-up drafted', dataAccessed: ['sea.timesheet-actuals', 'sea.forecast-snapshots'], outcome: `Follow-up for ${employeeId} (${rowIds.length} row${rowIds.length > 1 ? 's' : ''}) via ${channel}; not sent by Atlas.`, humanOverride: false });
  return entry;
}
