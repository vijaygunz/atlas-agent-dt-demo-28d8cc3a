/**
 * SEA standard reports and prototype report scheduling. Reports compose existing SEA sources:
 * frozen weekly forecast snapshots + timesheet actuals (completed weeks), shared SEA weekly capacity
 * (current/future weeks) and open roles. Scheduled runs are simulated into a browser-local "Sent reports" list.
 */
import { startOfWeek, commencingLabel } from './calendar';
import { createLocalList } from './local-store';
import { getPersona } from './session';
import { auditEvents } from './seed';
import { seaSourceRows } from './sea-source-store';
import { getSeaData, type SeaPractitioner } from './sea-seed';
import { getSeaActuals, getSeaHistory, actualsAsOf } from './sea-history';
import { seaWeeklyCapacity, type SeaBooking } from './sea-bookings';
import { getSeaOpportunities } from './sea-opportunities';
import { getSeaSettings } from './sea-settings';
import { getRegionProfile } from '@/config/regions';
import { seaOffering, seaScope, type SeaFilters } from './sea-workspace';

export type SeaReportId = 'utilisation' | 'assignments' | 'demand' | 'forecast-actual' | 'availability';
export type SeaReportDim = 'country' | 'offering' | 'employee' | 'project' | 'period';
export type PeriodKind = 'fy' | 'period' | 'week' | 'month' | 'custom';
export interface ReportRange { from: string; to: string; label: string }
export interface ReportColumn { key: string; label: string; unit: 'h' | '%' | 'FTE' | '' }
export interface ReportRow { key: string; label: string; values: Record<string, number | null> }
export interface ReportResult { report: SeaReportId; dim: SeaReportDim; range: ReportRange; columns: ReportColumn[]; rows: ReportRow[]; total: ReportRow; weeks: string[] }
export interface DrillStep { dim: SeaReportDim; key: string; label: string }

export const SEA_REPORTS: { id: SeaReportId; label: string; purpose: string }[] = [
  { id: 'utilisation', label: 'Utilisation (actual and forecast)', purpose: 'Actual hours on completed weeks and forecast hours on every week, as a share of capacity.' },
  { id: 'assignments', label: 'Assignments', purpose: 'Who is booked on which project, with hours by booking status.' },
  { id: 'demand', label: 'Demand by win band', purpose: 'Booked hours plus open-role hours by win band, with probability-weighted demand.' },
  { id: 'forecast-actual', label: 'Forecast vs actual', purpose: 'Frozen weekly forecast against timesheet actuals for completed weeks.' },
  { id: 'availability', label: 'Availability and bench', purpose: 'Capacity, booked and free hours, Available FTE and bench person-weeks.' },
];
export const DIMS: { id: SeaReportDim; label: string }[] = [{ id: 'country', label: 'Country' }, { id: 'offering', label: 'Offering' }, { id: 'employee', label: 'Employee' }, { id: 'project', label: 'Project name' }, { id: 'period', label: 'Period' }];

const DAY = 86400000, r1 = (n: number) => Math.round(n * 10) / 10;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(new Date(Date.parse(`${s}T00:00:00Z`) + n * DAY));
const weekStart = (s: string) => iso(startOfWeek(new Date(`${s}T00:00:00Z`)));
const fmt = (s: string, o: Intl.DateTimeFormatOptions) => new Date(`${s}T00:00:00Z`).toLocaleDateString('en-SG', { ...o, timeZone: 'UTC' });

/* ---------- Periods (financial year start comes from SEA Admin settings) ---------- */
export function fyStartFor(date: string, fyStart = getSeaSettings().fyStart || '06-01') {
  const y = Number(date.slice(0, 4)), cand = `${y}-${fyStart}`;
  return date >= cand ? cand : `${y - 1}-${fyStart}`;
}
export const fyLabel = (start: string) => `FY${String(Number(start.slice(0, 4)) + 1).slice(2)}`;
/** FY periods are 13 four-week blocks starting with the week containing the FY start date. */
export function fyPeriodRange(fy: string, n: number): ReportRange {
  const from = addDays(weekStart(fy), (n - 1) * 28);
  return { from, to: addDays(from, 27), label: `${fyLabel(fy)} P${n}` };
}
export function periodRange(kind: PeriodKind, value: string, custom?: { from: string; to: string }): ReportRange {
  if (kind === 'fy') { const from = value; const to = addDays(`${Number(from.slice(0, 4)) + 1}${from.slice(4)}`, -1); return { from, to, label: fyLabel(from) }; }
  if (kind === 'period') { const [fy, n] = value.split('|'); return fyPeriodRange(fy!, Number(n)); }
  if (kind === 'week') return { from: value, to: addDays(value, 6), label: commencingLabel(value, true) };
  if (kind === 'month') { const from = `${value}-01`, d = new Date(`${from}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); return { from, to: addDays(iso(d), -1), label: fmt(from, { month: 'long', year: 'numeric' }) }; }
  const from = custom?.from || iso(new Date()), to = custom?.to && custom.to >= from ? custom.to : from;
  return { from, to, label: `${fmt(from, { day: 'numeric', month: 'short', year: 'numeric' })} – ${fmt(to, { day: 'numeric', month: 'short', year: 'numeric' })}` };
}
/** Week starts (Monday) whose week overlaps the range. */
export function rangeWeeks(range: { from: string; to: string }) {
  const out: string[] = []; for (let w = weekStart(range.from); w <= range.to && out.length < 120; w = addDays(w, 7)) out.push(w); return out;
}
export function currentFyPeriod(asOf = iso(new Date())) {
  const fy = fyStartFor(asOf); let n = 1; while (n < 13 && fyPeriodRange(fy, n + 1).from <= asOf) n++; return { fy, n };
}

/* ---------- Per-person-week facts ---------- */
interface Line { project: string; projectLabel: string; hours: number; actual: number | null; band: string; activity: string }
interface PersonWeek { capacity: number; leave: number; lines: Line[]; past: boolean; country: string; level: string }
let actualRows:ReturnType<typeof getSeaActuals>|undefined;
let reportSources:ReturnType<typeof seaSourceRows.all>|undefined;
let ctx: { key: string; snaps: Map<string, { capacity: number; country: string; level: string; lines: Map<string, number> }>; forecastActivities:Map<string,Record<string,number>>; actualActivities:Map<string,Record<string,number>>; actuals: Map<string, number>; activities:Map<string,string>; actCodes: Map<string, string[]>; codeToEng: Map<string, { id: string; name: string }>; engById: Map<string, { code: string; name: string }>; bookings: Map<string, SeaBooking[]>; pw: Map<string, PersonWeek> } | null = null;
function context(asOf: Date) {
  const d = getSeaData(), h = getSeaHistory(), actuals = getSeaActuals(), key = `${d.allocations.length}:${actuals.length}:${h.asOf}:${iso(asOf)}`;
  if (ctx?.key === key&&reportSources===seaSourceRows.all()&&actualRows===actuals) return ctx;
  reportSources=seaSourceRows.all();actualRows=actuals;
  const forecastActivities=new Map(h.snapshots.map(s=>[`${s.employeeId}:${s.engagementCode}:${s.week}`,s.activityHours??{}])),actualActivities=new Map(actuals.map(a=>{const hours=a.activityHours??{},sum=Object.values(hours).reduce((n,h)=>n+h,0);return [`${a.employeeId}:${a.engagementCode}:${a.week}`,Object.fromEntries(Object.entries(hours).map(([activity,h])=>[activity,sum?h*a.actualHours/sum:0]))] as const;}));
  const snaps = new Map<string, { capacity: number; country: string; level: string; lines: Map<string, number> }>();
  for (const s of h.snapshots) { if (s.capturedWeek !== s.week) continue; const k = `${s.employeeId}:${s.week}`; const e = snaps.get(k) ?? { capacity: s.capacityHours, country: s.country, level: s.level, lines: new Map() }; if (s.engagementCode) e.lines.set(s.engagementCode, (e.lines.get(s.engagementCode) ?? 0) + s.forecastHours); snaps.set(k, e); }
  const activities=new Map<string,string>();const act = new Map<string, number>(), actCodes = new Map<string, string[]>(); for (const a of actuals) { act.set(`${a.employeeId}:${a.engagementCode}:${a.week}`, a.actualHours);activities.set(`${a.employeeId}:${a.engagementCode}:${a.week}`,a.activityType??'Billable'); const k = `${a.employeeId}:${a.week}`; actCodes.set(k, [...(actCodes.get(k) ?? []), a.engagementCode]); }
  const bookings = new Map<string, SeaBooking[]>(); for (const b of d.allocations) bookings.set(b.practitionerId, [...(bookings.get(b.practitionerId) ?? []), b]);
  ctx = { key, snaps, forecastActivities, actualActivities, actuals: act, activities, actCodes, codeToEng: new Map(d.engagements.map(e => [(e as { engagementCode?: string }).engagementCode ?? e.id, { id: e.id, name: e.name }])), engById: new Map(d.engagements.map(e => [e.id, { code: (e as { engagementCode?: string }).engagementCode ?? e.id, name: e.name }])), bookings, pw: new Map() };
  return ctx;
}
function personWeek(c: NonNullable<typeof ctx>, p: SeaPractitioner, week: string, asOf: Date): PersonWeek {
  const k = `${p.id}:${week}`, hit = c.pw.get(k); if (hit) return hit;
  const current = iso(startOfWeek(asOf)); let out: PersonWeek;
  const snap = week < current ? c.snaps.get(`${p.employeeId}:${week}`) : undefined;
  if (snap) {
    out = { past: true, capacity: snap.capacity, leave: 0, country: snap.country, level: snap.level, lines: [...snap.lines].flatMap(([code, hours]) => { const e = c.codeToEng.get(code),key=`${p.employeeId}:${code}:${week}`,actual=c.actuals.get(key),forecast=c.forecastActivities.get(key)??{},recorded=c.actualActivities.get(key)??{},keys=new Set([...Object.keys(forecast),...Object.keys(recorded)]);if(!keys.size)keys.add(c.activities.get(key)??'Billable');return [...keys].map(activity=>({project:e?.id??code,projectLabel:e?.name??code,hours:forecast[activity]??(keys.size===1?hours:0),actual:actual===undefined?null:recorded[activity]??(hours?actual*(forecast[activity]??hours)/hours:actual),band:'Sold',activity})); }) };
    // timesheet hours on engagements with no forecast still count as actuals
    for (const code of c.actCodes.get(`${p.employeeId}:${week}`) ?? []) { const e = c.codeToEng.get(code); if (!e || snap.lines.has(code)) continue; const a = c.actuals.get(`${p.employeeId}:${code}:${week}`); if (a) out.lines.push({ project: e.id, projectLabel: e.name, hours: 0, actual: a, band: 'Sold', activity: 'Billable' }); }
  } else {
    const idx = Math.round((Date.parse(week) - Date.parse(current)) / (7 * DAY)), w = seaWeeklyCapacity(p, idx, c.bookings.get(p.id) ?? [], asOf);
    out = { past: week < current, capacity: w.capacityHours, leave: w.leaveHours, country: p.homeCountry, level: p.levelBand, lines: w.lines.filter(l => l.hours > 0).map(l => ({ project: l.booking.engagementId, projectLabel: c.engById.get(l.booking.engagementId)?.name ?? l.booking.engagementId, hours: l.hours, actual: c.actuals.get(`${p.employeeId}:${l.booking.engagementCode}:${week}`)??null, band: l.booking.bookingStatus ?? 'Sold', activity: l.booking.activityType ?? 'Billable' })) };
  }
  c.pw.set(k, out); return out;
}

interface Fact { country: string; offering: string; employee: string; employeeLabel: string; project: string; projectLabel: string; week: string; pair?: string; m: Record<string, number> }
const UNASSIGNED = 'Not project-specific';
function facts(report: SeaReportId, range: ReportRange, filters: SeaFilters, asOf: Date): Fact[] {
  const scope = seaScope(filters), weeks = rangeWeeks(range), projectOk = (id: string) => !filters.engagement?.length || filters.engagement.includes(id), out: Fact[] = [];
  const bandOk = (b: string) => !filters.bookingStatus?.length || filters.bookingStatus.includes(b), actOk = (a: string) => !filters.activityType?.length || filters.activityType.includes(a);
  const current = iso(startOfWeek(asOf)), probs = getRegionProfile('SEA').winBands, c = context(asOf);
  for (const p of scope.people as SeaPractitioner[]) {
    const base = { offering: seaOffering(p.offeringId), employee: p.id, employeeLabel: `${p.name} · ${p.id}` };
    for (const week of weeks) {
      const pw = personWeek(c, p, week, asOf), lines = pw.lines.filter(l => projectOk(l.project) && bandOk(l.band) && actOk(l.activity)), f = (project: string, projectLabel: string, m: Record<string, number>, pair?: string) => out.push({ ...base, country: pw.country, project, projectLabel, week, m, ...(pair ? { pair } : {}) });
      const booked = pw.lines.reduce((s, l) => s + l.hours, 0);
      if (report === 'utilisation') {
        f('', UNASSIGNED, { capacity: pw.capacity, capacityPast: c.actCodes.has(`${p.employeeId}:${week}`) ? pw.capacity : 0, actualRows:lines.some(l=>l.actual!==null)?1:0 });
        for (const l of lines) f(l.project, l.projectLabel, { forecast: l.hours, actual: l.actual ?? 0, actualRows:l.actual===null?0:1 });
      } else if (report === 'forecast-actual') {
        if (week >= current) continue;
        for (const l of lines) f(l.project, l.projectLabel, { forecast: l.hours, actual: l.actual ?? 0, actualRows:l.actual===null?0:1 });
      } else if (report === 'assignments') {
        for (const l of lines) f(l.project, l.projectLabel, { hours: l.hours, [`band:${l.band}`]: l.hours, billable: l.activity === 'Billable' ? l.hours : 0 }, `${p.id}:${l.project}`);
      } else if (report === 'demand') {
        for (const l of lines) f(l.project, l.projectLabel, { [`band:${l.band}`]: l.hours, total: l.hours, weighted: l.hours * (probs[l.band] ?? 100) / 100, booked: l.hours });
      } else {
        const free = Math.max(0, pw.capacity - pw.leave - booked);
        f('', UNASSIGNED, { capacity: pw.capacity, booked, free, bench: pw.capacity > 0 && booked === 0 ? 1 : 0 });
      }
    }
  }
  if (report === 'demand' && !filters.employee?.length) for (const o of scope.opportunities) for (const r of o.roles) {
    if (r.status !== 'open' || !projectOk(r.engagementId)) continue;
    const band = r.bookingStatus ?? o.winBand; if (!bandOk(band)) continue;
    if (filters.level?.length && !filters.level.includes(r.level)) continue;
    const eng = c.engById.get(r.engagementId);
    for (const week of weeks) { if (addDays(week, 6) < r.start || week > r.end) continue;
      out.push({ country: o.country ?? '—', offering: '—', employee: '', employeeLabel: 'Open role (unassigned)', project: r.engagementId, projectLabel: eng?.name ?? o.name, week, m: { [`band:${band}`]: r.hoursPerWeek, total: r.hoursPerWeek, weighted: r.hoursPerWeek * (probs[band] ?? 0) / 100, open: r.hoursPerWeek } }); }
  }
  return out;
}
const BANDS = ['Sold', 'High Win', 'Medium Win', 'Low Win'];
function columns(report: SeaReportId): ReportColumn[] {
  if (report === 'utilisation') return [{ key: 'capacity', label: 'Capacity', unit: 'h' }, { key: 'actual', label: 'Actual hours', unit: 'h' }, { key: 'forecast', label: 'Forecast hours', unit: 'h' }, { key: 'actualPct', label: 'Actual utilisation', unit: '%' }, { key: 'forecastPct', label: 'Forecast utilisation', unit: '%' }];
  if (report === 'forecast-actual') return [{ key: 'forecast', label: 'Forecast', unit: 'h' }, { key: 'actual', label: 'Actual', unit: 'h' }, { key: 'variance', label: 'Variance (actual − forecast)', unit: 'h' }, { key: 'variancePct', label: 'Variance %', unit: '%' }];
  if (report === 'assignments') return [{ key: 'assignments', label: 'Assignments', unit: '' }, { key: 'hours', label: 'Booked hours', unit: 'h' }, { key: 'billable', label: 'Billable hours', unit: 'h' }, ...BANDS.map(b => ({ key: `band:${b}`, label: b, unit: 'h' as const }))];
  if (report === 'demand') return [...BANDS.map(b => ({ key: `band:${b}`, label: b, unit: 'h' as const })), { key: 'total', label: 'Total demand', unit: 'h' }, { key: 'weighted', label: 'Weighted demand', unit: 'h' }, { key: 'open', label: 'Open-role hours', unit: 'h' }];
  return [{ key: 'capacity', label: 'Capacity', unit: 'h' }, { key: 'booked', label: 'Booked', unit: 'h' }, { key: 'free', label: 'Free hours', unit: 'h' }, { key: 'fte', label: 'Available FTE', unit: 'FTE' }, { key: 'bench', label: 'Bench person-weeks', unit: '' }, { key: 'benchPct', label: 'Bench %', unit: '%' }, { key: 'people', label: 'People', unit: '' }];
}
function derive(report: SeaReportId, m: Record<string, number>, n: { pairs: number; people: number; weeks: number }): Record<string, number | null> {
  const pct = (a: number, b: number) => b > 0 ? r1(a / b * 100) : null, v: Record<string, number | null> = {};
  for (const [k, x] of Object.entries(m)) v[k] = r1(x);
  if (report === 'utilisation') { v['actualPct'] = m['actualRows']?pct(m['actual'] ?? 0, m['capacityPast'] ?? 0):null;if(!m['actualRows'])v['actual']=null; v['forecastPct'] = pct(m['forecast'] ?? 0, m['capacity'] ?? 0); if (!m['capacity']) { v['capacity'] = null; v['actualPct'] = null; v['forecastPct'] = null; } }
  if (report === 'forecast-actual') { if(!m['actualRows']){v['actual']=null;v['variance']=null;v['variancePct']=null;return v;}v['variance'] = r1((m['actual'] ?? 0) - (m['forecast'] ?? 0)); v['variancePct'] = pct((m['actual'] ?? 0) - (m['forecast'] ?? 0), m['forecast'] ?? 0); }
  if (report === 'assignments') v['assignments'] = n.pairs;
  if (report === 'availability') { const std = getRegionProfile('SEA').standardWeekHours || 40; v['fte'] = n.weeks ? r1((m['free'] ?? 0) / std / n.weeks) : 0; v['people'] = n.people; v['benchPct'] = pct(m['bench'] ?? 0, n.people * n.weeks); }
  return v;
}
function periodKey(week: string, range: ReportRange) { return rangeWeeks(range).length > 13 ? week.slice(0, 7) : week; }
function dimOf(f: Fact, dim: SeaReportDim, range: ReportRange): [string, string] {
  if (dim === 'country') return [f.country, f.country];
  if (dim === 'offering') return [f.offering, f.offering];
  if (dim === 'employee') return [f.employee, f.employeeLabel];
  if (dim === 'project') return [f.project, f.projectLabel];
  const k = periodKey(f.week, range); return [k, k.length === 7 ? fmt(`${k}-01`, { month: 'short', year: 'numeric' }) : commencingLabel(k, true)];
}
export function runSeaReport(report: SeaReportId, range: ReportRange, filters: SeaFilters, dim: SeaReportDim, drill: DrillStep[] = [], asOf = new Date()): ReportResult {
  const all = facts(report, range, filters, asOf).filter(f => drill.every(s => dimOf(f, s.dim, range)[0] === s.key)), weeks = rangeWeeks(range);
  const groups = new Map<string, { label: string; m: Record<string, number>; pairs: Set<string>; people: Set<string>; weeks: Set<string> }>();
  const tot = { label: 'Total', m: {} as Record<string, number>, pairs: new Set<string>(), people: new Set<string>(), weeks: new Set<string>() };
  for (const f of all) {
    const [key, label] = dimOf(f, dim, range), g = groups.get(key) ?? { label, m: {}, pairs: new Set(), people: new Set(), weeks: new Set() };
    for (const x of [g, tot]) { for (const [k, v] of Object.entries(f.m)) x.m[k] = (x.m[k] ?? 0) + v; if (f.pair) x.pairs.add(f.pair); if (f.employee) x.people.add(f.employee); x.weeks.add(f.week); }
    groups.set(key, g);
  }
  const n = (g: typeof tot) => ({ pairs: g.pairs.size, people: g.people.size, weeks: report === 'availability' ? (dim === 'period' ? g.weeks.size : weeks.length) : g.weeks.size });
  const rows = [...groups].map(([key, g]) => ({ key, label: g.label, values: derive(report, g.m, n(g)) }));
  const sortKey = { utilisation: 'forecast', 'forecast-actual': 'forecast', assignments: 'hours', demand: 'total', availability: 'free' }[report];
  rows.sort((a, b) => dim === 'period' ? a.key.localeCompare(b.key) : ((b.values[sortKey] ?? 0) - (a.values[sortKey] ?? 0)) || a.label.localeCompare(b.label));
  return { report, dim, range, columns: columns(report), rows, total: { key: 'total', label: 'Total', values: derive(report, tot.m, { pairs: tot.pairs.size, people: tot.people.size, weeks: weeks.length }) }, weeks };
}

/* ---------- Scheduling (prototype: runs are simulated, nothing is emailed) ---------- */
export type Frequency = 'daily' | 'weekly' | 'monthly';
export type RelativePeriod = 'previous-week' | 'current-week' | 'current-period' | 'fy-to-date' | 'next-12-weeks';
export const RELATIVE_PERIODS: { id: RelativePeriod; label: string }[] = [{ id: 'previous-week', label: 'Previous week' }, { id: 'current-week', label: 'Current week' }, { id: 'current-period', label: 'Current FY period' }, { id: 'fy-to-date', label: 'Financial year to date' }, { id: 'next-12-weeks', label: 'Next 12 weeks' }];
export interface SeaReportSchedule { id: string; name: string; report: SeaReportId; dim: SeaReportDim; period: RelativePeriod; filters: SeaFilters; frequency: Frequency; day: number; time: string; recipients: string[]; createdBy: string; createdAt: string; lastRunAt?: string }
export interface SentRecipient { email: string; subject: string; body: string; rows: ReportRow[]; total: ReportRow; columns: ReportColumn[] }
export interface SentReport { id: string; scheduleId: string; name: string; report: SeaReportId; ranAt: string; scheduledFor: string; trigger: 'scheduled' | 'run now'; rangeLabel: string; recipients: SentRecipient[] }
export const seaReportSchedules = createLocalList<SeaReportSchedule>('atlas-sea-report-schedules');
export const seaSentReports = createLocalList<SentReport>('atlas-sea-sent-reports');
export const REPORT_TZ = 'Asia/Singapore', TZ_OFFSET_H = 8;
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function parseRecipients(text: string) { const list = [...new Set(text.split(/[\s,;]+/).map(s => s.trim().toLowerCase()).filter(Boolean))]; return { valid: list.filter(e => EMAIL.test(e)), invalid: list.filter(e => !EMAIL.test(e)) }; }
/** Next run strictly after `after`, in Singapore time. weekly: day = 0–6 (Sunday=0); monthly: day = 1–28. */
export function nextRunAt(s: Pick<SeaReportSchedule, 'frequency' | 'day' | 'time'>, after: Date): Date {
  const [hh, mm] = s.time.split(':').map(Number), local = new Date(after.getTime() + TZ_OFFSET_H * 3600000);
  const at = (y: number, mo: number, d: number) => new Date(Date.UTC(y, mo, d, hh!, mm!) - TZ_OFFSET_H * 3600000);
  const y = local.getUTCFullYear(), mo = local.getUTCMonth(), d = local.getUTCDate();
  if (s.frequency === 'monthly') { let c = at(y, mo, s.day); if (c <= after) c = at(y, mo + 1, s.day); return c; }
  for (let i = 0; i < 8; i++) { const c = at(y, mo, d + i); const dow = new Date(Date.UTC(y, mo, d + i)).getUTCDay(); if (c > after && (s.frequency === 'daily' || dow === s.day)) return c; }
  return at(y, mo, d + 7);
}
export function describeSchedule(s: Pick<SeaReportSchedule, 'frequency' | 'day' | 'time'>) {
  return s.frequency === 'daily' ? `Daily at ${s.time} SGT` : s.frequency === 'weekly' ? `Weekly on ${WEEKDAYS[s.day]} at ${s.time} SGT` : `Monthly on day ${s.day} at ${s.time} SGT`;
}
export const formatSgt = (d: Date | string) => new Date(d).toLocaleString('en-SG', { timeZone: REPORT_TZ, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' SGT';
export function relativeRange(p: RelativePeriod, asOf = new Date()): ReportRange {
  const cur = iso(startOfWeek(asOf)), today = iso(asOf);
  if (p === 'previous-week') return periodRange('week', addDays(cur, -7));
  if (p === 'current-week') return periodRange('week', cur);
  if (p === 'current-period') { const { fy, n } = currentFyPeriod(today); return fyPeriodRange(fy, n); }
  if (p === 'fy-to-date') { const fy = fyStartFor(today); return { from: fy, to: today, label: `${fyLabel(fy)} to date` }; }
  return { from: cur, to: addDays(cur, 83), label: 'Next 12 weeks' };
}
const unitText = (v: number | null, u: ReportColumn['unit']) => v === null ? '—' : `${v.toLocaleString('en-SG')}${u === 'h' ? ' h' : u === '%' ? '%' : u === 'FTE' ? ' FTE' : ''}`;
/** What each recipient would receive. Content is identical per recipient apart from the greeting. */
export function buildRecipientPreviews(s: SeaReportSchedule, asOf = new Date()): { rangeLabel: string; recipients: SentRecipient[] } {
  const range = relativeRange(s.period, asOf), res = runSeaReport(s.report, range, s.filters, s.dim, [], asOf), top = res.rows.slice(0, 10), name = SEA_REPORTS.find(r => r.id === s.report)!.label;
  const filterText = Object.entries(s.filters).filter(([, v]) => v?.length).map(([k, v]) => `${k}: ${v!.length} selected`).join('; ') || 'none';
  return { rangeLabel: range.label, recipients: s.recipients.map(email => {
    const first = email.split('@')[0]!.split(/[._-]/)[0]!, hello = first ? first[0]!.toUpperCase() + first.slice(1) : 'there';
    const lines = top.map(r => `- ${r.label}: ${res.columns.slice(0, 4).map(c => `${c.label} ${unitText(r.values[c.key] ?? null, c.unit)}`).join(', ')}`);
    return { email, columns: res.columns, rows: top, total: res.total, subject: `${s.name} · ${range.label}`,
      body: `Hi ${hello},\n\nHere is the scheduled ${name} report for ${range.label}, grouped by ${DIMS.find(d => d.id === s.dim)!.label.toLowerCase()}.\nFilters: ${filterText}.\n\nTotal: ${res.columns.slice(0, 4).map(c => `${c.label} ${unitText(res.total.values[c.key] ?? null, c.unit)}`).join(', ')}.\n\nTop ${top.length} of ${res.rows.length}:\n${lines.join('\n') || '- No rows for this period.'}\n\nThe full table is attached as Excel and CSV.\n\nAtlas SEA Reports (prototype preview — not sent)` };
  }) };
}
const who = () => getPersona()?.name ?? 'SEA Scheduler';
function audit(action: string, outcome: string) { const at = new Date().toISOString(); auditEvents.push({ id: `aud-sea-report-${crypto.randomUUID()}`, timestamp: at, agent: who(), action, dataAccessed: ['sea.reports'], outcome, humanOverride: false }); }
export function saveReportSchedule(input: Omit<SeaReportSchedule, 'id' | 'createdBy' | 'createdAt'>, now = new Date()) {
  if (!input.name.trim()) throw Error('Give the schedule a name.');
  if (!input.recipients.length) throw Error('Add at least one valid recipient email.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) throw Error('Choose a time as HH:MM.');
  if (input.frequency === 'weekly' && !(input.day >= 0 && input.day <= 6)) throw Error('Choose a weekday.');
  if (input.frequency === 'monthly' && !(input.day >= 1 && input.day <= 28)) throw Error('Choose a day from 1 to 28.');
  const s: SeaReportSchedule = { ...input, name: input.name.trim(), id: crypto.randomUUID(), createdBy: who(), createdAt: now.toISOString() };
  seaReportSchedules.set([s, ...seaReportSchedules.all()]);
  audit('SEA report scheduled', `${s.name}: ${describeSchedule(s)} to ${s.recipients.length} recipient(s); next run ${formatSgt(nextRunAt(s, now))}`);
  return s;
}
export function deleteReportSchedule(id: string) { const s = seaReportSchedules.all().find(x => x.id === id); seaReportSchedules.set(seaReportSchedules.all().filter(x => x.id !== id)); if (s) audit('SEA report schedule deleted', s.name); }
function record(s: SeaReportSchedule, scheduledFor: Date, trigger: SentReport['trigger'], now: Date): SentReport {
  const p = buildRecipientPreviews(s, scheduledFor);
  return { id: crypto.randomUUID(), scheduleId: s.id, name: s.name, report: s.report, ranAt: now.toISOString(), scheduledFor: scheduledFor.toISOString(), trigger, rangeLabel: p.rangeLabel, recipients: p.recipients };
}
export function runScheduleNow(id: string, now = new Date()) {
  const s = seaReportSchedules.all().find(x => x.id === id); if (!s) throw Error('Schedule not found.');
  const sent = record(s, now, 'run now', now); seaSentReports.set([sent, ...seaSentReports.all()].slice(0, 100));
  audit('SEA report run (simulated)', `${s.name} to ${s.recipients.length} recipient(s); not emailed`); return sent;
}
/** Simulates due runs since the last run (max 3 catch-up runs per schedule). */
export function processDueReportRuns(now = new Date()) {
  const added: SentReport[] = [];
  const next = seaReportSchedules.all().map(s => { let s2 = s; for (let i = 0; i < 3; i++) { const due = nextRunAt(s2, new Date(s2.lastRunAt ?? s2.createdAt)); if (due > now) break; added.push(record(s2, due, 'scheduled', now)); s2 = { ...s2, lastRunAt: due.toISOString() }; } return s2; });
  if (added.length) { seaReportSchedules.set(next); seaSentReports.set([...added.reverse(), ...seaSentReports.all()].slice(0, 100)); }
  return added;
}

/** Shared Atlas/Reports periods: last completed FY period when the current period has no timesheets. */
export function seaActualRanges(now=new Date()){
 const end=actualsAsOf(),cur=currentFyPeriod(end),period=periodRange('period',`${cur.fy}|${cur.n}`);
 return {ytd:{from:fyStartFor(end),to:end,label:'Year to date'},period:{...period,to:end},week:periodRange('week',weekStart(iso(now))),lastWeek:periodRange('week',weekStart(end))};
}
export function seaActualSummary(filters:SeaFilters={},now=new Date()){
 const ranges=seaActualRanges(now),report=runSeaReport('utilisation',ranges.period,filters,'employee',[],now),ytd=runSeaReport('utilisation',ranges.ytd,filters,'employee',[],now),week=runSeaReport('utilisation',ranges.week,filters,'employee',[],now);
 return {report,ytd,week,asOf:actualsAsOf(),ranges};
}
