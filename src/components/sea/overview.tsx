import { seaSourceRows } from '@/data/sea-source-store';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { seaScope, type SeaFilters } from '@/data/sea-workspace';
import { seaBookingEdits } from '@/data/sea-history-store';
import { seaImportBatches } from '@/data/sea-upload-apply';
import { seaRoleEdits } from '@/data/sea-opportunities';
import { seaDayLeave, SEA_BOOKING_STATUSES } from '@/data/sea-bookings';
import { seaSettingsStore } from '@/data/sea-settings';
import { seaSupplyRows, type SeaSupplyRow } from '@/data/sea-capacity-bench';
import { type SeaAlert } from '@/data/sea-alerts';
import { getOpenSeaAlerts } from '@/data/sea-alert-queue';
import { seaAlertAgeDays, seaAlertStates, markSeaAlertsSeen } from '@/data/sea-alert-queue';
import { leakageTrend } from '@/data/sea-leakage';
import { commencingLabel } from '@/data/calendar';
import { formatNumber } from '@/locales/i18n';
import { actualSeries, forecastSeries, utilisationChart, demandVsSupply, alertsByTypeAge, ALERT_AGE_BANDS, overviewNumbers, overviewSummary, benchMatrix, SEA_UTILISATION_TARGET, type SplitBy } from '@/data/sea-overview';
import { LoadingState, MetricInfo, ExportMenu } from './standards';
import { cn } from '@/lib/utils';

const COLORS = ['var(--primary)', 'var(--chart-1)', 'var(--chart-3)', 'var(--sea-over)', 'var(--sea-partial)', 'var(--chart-4)', 'var(--chart-5)', 'var(--muted-foreground)'];
const BAND_COLORS: Record<string, string> = { Sold: 'var(--primary)', 'High Win': 'var(--chart-1)', 'Medium Win': 'var(--chart-3)', 'Low Win': 'var(--muted-foreground)' };
let supplyCache: { key: string; rows: SeaSupplyRow[] } | null = null, alertCache: { key: string; value: SeaAlert[] } | null = null;
type Page = '/sea/reports' | '/sea/master-schedule' | '/sea/capacity-bench' | '/sea/pipeline' | '/sea/dashboard' | '/sea/utilisation-leakage';

function Spark({ data, color = 'var(--primary)' }: { data: number[]; color?: string }) {
  return <div className="h-8" aria-hidden><ResponsiveContainer><LineChart data={data.map((v, i) => ({ i, v }))}><Line dataKey="v" stroke={color} dot={false} strokeWidth={1.5} isAnimationActive={false}/></LineChart></ResponsiveContainer></div>;
}
function Tile({ label, value, unit, sub, spark, onClick, def }: { label: string; value: number; unit: string; sub?: string; spark: number[]; onClick: () => void; def: string }) {
  return <div className="rounded-md border border-border bg-card p-3"><div className="flex items-start justify-between gap-1"><h2 className="text-xs text-muted-foreground">{label}</h2><MetricInfo label={label} definition={def} threshold={`Utilisation target ${SEA_UTILISATION_TARGET}%.`} calculation="Uses the same shared SEA selectors as the linked page, scoped by the filters above."/></div>
    <button type="button" onClick={onClick} className="mt-1 block w-full text-left" aria-label={`${label}: ${value} ${unit}. Open details`}><p className="text-2xl font-semibold tabular-nums">{formatNumber(value)} <span className="text-sm font-normal">{unit}</span></p>{sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}<Spark data={spark}/></button></div>;
}
function Panel({ title, onOpen, children, actions }: { title: string; onOpen: () => void; children: ReactNode; actions?: ReactNode }) {
  return <section className="rounded-md border border-border bg-card p-3"><div className="mb-2 flex flex-wrap items-center gap-2"><h2 className="mr-auto text-sm font-semibold">{title}</h2>{actions}<Button size="sm" variant="ghost" onClick={onOpen}>Open<ArrowUpRight className="size-3.5"/></Button></div>{children}</section>;
}
export function SeaOverview() {
  const v = [seaSourceRows.useVersion(),seaBookingEdits.useVersion(), seaImportBatches.useVersion(), seaDayLeave.useVersion(), seaSettingsStore.useVersion(), seaRoleEdits.useVersion()].join('.');
  seaAlertStates.useVersion();
  const { seaFilters = {} } = useSearch({ from: '/sea' }), navigate = useNavigate(), fkey = JSON.stringify(seaFilters);
  const [split, setSplit] = useState<SplitBy>('country'), [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 30); return () => clearTimeout(t); }, []);
  const go = (to: Page, extra: SeaFilters = {}) => void navigate({ to, search: { seaFilters: { ...seaFilters, ...extra } } });
  const d = useMemo(() => {
    if (!ready) return null;
    const s = seaScope(seaFilters), ids = new Set(s.people.map(p => p.id));
    if (supplyCache?.key !== fkey + v) supplyCache = { key: fkey + v, rows: seaSupplyRows(s.people as never, s.bookings as never) };
    const ak = v + ':' + seaAlertStates.all().length; if (alertCache?.key !== ak) alertCache = { key: ak, value: getOpenSeaAlerts() };
    const alerts = alertCache.value.filter(a => !a.employeeId || ids.has(a.employeeId));
    return { s, ids, rows: supplyCache.rows, alerts };
  }, [ready, fkey, v]);
  useEffect(() => { if (!d) return; const t = setTimeout(() => markSeaAlertsSeen(d.alerts.map(a => a.id)), 1500); return () => clearTimeout(t); }, [d]);
  const view = useMemo(() => {
    if (!d) return null;
    const a = actualSeries(d.ids, split), f = forecastSeries(d.rows, split), age = (x: SeaAlert) => seaAlertAgeDays(x);
    const keys = [...new Set([...a.groups.keys(), ...f.groups.keys()])].filter(k => k !== 'All' && !k.startsWith('C:')).sort();
    const n = overviewNumbers(d.rows, a, f, d.s.opportunities as never, d.alerts, age, split);
    const allF = f.groups.get('All'), allA = a.groups.get('All');
    return { a, f, keys, n, util: utilisationChart(a, f, ['All', ...keys]), dvs: demandVsSupply(d.s.bookings as never, d.s.opportunities as never, f), matrix: benchMatrix(d.rows), leak: leakageTrend(d.ids), alertRows: alertsByTypeAge(d.alerts, age),
      spark: { util: allA ? allA.hours.map((h, i) => allA.cap[i] ? h / allA.cap[i]! * 100 : 0) : [], fc: allF ? allF.booked.map((b, i) => allF.usable[i] ? b / allF.usable[i]! * 100 : 0) : [], bench: allF ? allF.bench.map((b, i) => allF.heads[i] ? b / allF.heads[i]! * 100 : 0) : [], fte: allF ? allF.free.map(x => x / 40) : [],
        roles: (d.s.opportunities as { winBand: string; roles: { status: string; start: string }[] }[]).filter(o => o.winBand === 'Sold').flatMap(o => o.roles).filter(r => r.status === 'open').reduce((acc, r) => { const i = Math.max(0, Math.min(11, Math.floor((Date.parse(r.start) - Date.parse(f.weeks[0]!)) / 604800000))); acc[i]!++; return acc; }, Array(12).fill(0) as number[]),
        alerts: (() => { const rows = alertsByTypeAge(d.alerts, age) as Record<string, unknown>[]; return ALERT_AGE_BANDS.map(b => rows.reduce((t, r) => t + (Number(r[b]) || 0), 0)); })() } };
  }, [d, split]);
  if (!view) return <LoadingState/>;
  const { n } = view, lines = split && ['All', ...view.keys];
  const cellPct = (c: { pct: number }) => `color-mix(in oklab, var(--sea-over) ${Math.min(24, c.pct / 2)}%, transparent)`;
  return <div className="space-y-4">
    <section aria-label="Summary" className="rounded-md border border-border bg-card p-3"><h2 className="mb-1 text-sm font-semibold">How SEA is doing</h2><ul className="list-disc space-y-0.5 pl-5 text-sm">{overviewSummary(n).map(s => <li key={s}>{s}</li>)}</ul></section>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
      <Tile label="Utilisation YTD (actual)" value={n.ytdActualPct} unit="%" sub={`Forecast ${n.ytdForecastPct}% · since ${n.ytdFrom ? commencingLabel(n.ytdFrom) : '—'}`} spark={view.spark.util} onClick={() => go('/sea/reports')} def="Timesheet actual hours ÷ usable hours for completed weeks this year with history."/>
      <Tile label="Forecast next 12 weeks" value={n.next12Pct} unit="%" sub="Booked ÷ usable hours" spark={view.spark.fc} onClick={() => go('/sea/master-schedule')} def="All booked hours (every win band) ÷ usable hours over the next 12 weeks."/>
      <Tile label="Bench" value={n.benchPct} unit="%" sub={`${n.benchOver} over 4 weeks`} spark={view.spark.bench} onClick={() => go('/sea/capacity-bench')} def="People with usable hours and no bookings this week ÷ active people."/>
      <Tile label="Available Now" value={n.availableFte} unit="FTE" sub="Free hours ÷ 40" spark={view.spark.fte} onClick={() => go('/sea/capacity-bench')} def="This week's free hours ÷ 40, the same as Capacity & Bench."/>
      <Tile label="Open roles on Sold" value={n.openSoldRoles} unit="roles" sub="By start week" spark={view.spark.roles} onClick={() => go('/sea/pipeline', { bookingStatus: ['Sold'] })} def="Open, unassigned roles on Sold projects."/>
      <Tile label="Open alerts" value={n.openAlerts} unit="" sub={`${n.alertsOver5} older than 5 days`} spark={view.spark.alerts} onClick={() => go('/sea/dashboard')} def="Current alert hits from the nine SEA rules; age from first seen."/>
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel title="Utilisation · last 26 weeks actual, next 12 forecast" onOpen={() => go('/sea/reports')} actions={<div role="radiogroup" aria-label="Split by" className="flex gap-1">{(['country', 'level'] as const).map(s => <Button key={s} size="sm" role="radio" aria-checked={split === s} variant={split === s ? 'default' : 'outline'} onClick={() => setSplit(s)}>By {s}</Button>)}</div>}>
        <div className="h-64"><ResponsiveContainer><LineChart data={view.util.map(r => ({ ...r, label: commencingLabel(r.week) }))} onClick={e => { const k = (e as { activeLabel?: string })?.activeLabel; if (k) go('/sea/reports'); }}><CartesianGrid strokeDasharray="3 3" className="stroke-border"/><XAxis dataKey="label" tick={{ fontSize: 10 }} interval={5}/><YAxis unit="%" tick={{ fontSize: 10 }} domain={[0, 120]}/><Tooltip/><Legend wrapperStyle={{ fontSize: 10 }}/>
          <ReferenceLine y={SEA_UTILISATION_TARGET} stroke="var(--sea-over)" strokeDasharray="4 4" label={{ value: `Target ${SEA_UTILISATION_TARGET}%`, fontSize: 10, position: 'insideTopLeft' }}/>
          <ReferenceLine x={commencingLabel(view.f.weeks[0]!)} stroke="var(--muted-foreground)" label={{ value: 'Forecast →', fontSize: 10, position: 'insideTopRight' }}/>
          {lines.map((k, i) => <Line key={k} dataKey={k} name={k === 'All' ? 'All SEA' : k} stroke={COLORS[i % COLORS.length]} strokeWidth={k === 'All' ? 2.5 : 1.25} dot={false} isAnimationActive={false}/>)}</LineChart></ResponsiveContainer></div></Panel>
      <Panel title="Demand vs supply · next 12 weeks" onOpen={() => go('/sea/pipeline')}>
        <div className="h-64"><ResponsiveContainer><ComposedChart data={view.dvs.map(r => ({ ...r, label: commencingLabel(r['week'] as string) }))}><CartesianGrid strokeDasharray="3 3" className="stroke-border"/><XAxis dataKey="label" tick={{ fontSize: 10 }}/><YAxis unit="h" tick={{ fontSize: 10 }}/><Tooltip/><Legend wrapperStyle={{ fontSize: 10 }}/>
          {SEA_BOOKING_STATUSES.map(b => <Bar key={b} dataKey={b} stackId="d" fill={BAND_COLORS[b]} cursor="pointer" onClick={() => go('/sea/pipeline', { bookingStatus: [b] })}/>)}
          <Line dataKey="capacity" name="Available capacity" stroke="var(--sea-over)" strokeWidth={2} dot={false}/></ComposedChart></ResponsiveContainer></div><p className="text-xs text-muted-foreground">Demand = booked hours plus open-role hours per week, by win band. Click a band to open it in Pipeline.</p></Panel>
      <Panel title="Bench % by country and level" onOpen={() => go('/sea/capacity-bench')} actions={<ExportMenu rows={view.matrix.cells} filename="atlas-sea-overview-bench" columns={[{label:'Country',value:r=>r.country},{label:'Level',value:r=>r.level},{label:'People',value:r=>r.heads},{label:'Bench',value:r=>r.bench},{label:'Bench %',value:r=>r.pct}]}/>}>
        <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr><th className="p-1 text-left">Level</th>{view.matrix.countries.map(c => <th key={c} className="p-1">{c}</th>)}</tr></thead><tbody>{view.matrix.levels.map(l => <tr key={l}><th className="p-1 text-left font-normal">{l}</th>{view.matrix.countries.map(c => { const cell = view.matrix.cells.find(x => x.level === l && x.country === c)!; return <td key={c} className="p-0.5"><button type="button" disabled={!cell.heads} onClick={() => go('/sea/capacity-bench', { country: [c], level: [l] })} className={cn('w-full rounded px-1 py-1.5 tabular-nums hover:ring-2 hover:ring-ring')} style={{ background: cellPct(cell) }} aria-label={`${l} in ${c}: ${cell.pct}% on bench, ${cell.bench} of ${cell.heads}`} title={`${cell.bench} of ${cell.heads} people`}>{cell.heads ? `${formatNumber(cell.pct)}%` : '—'}</button></td>; })}</tr>)}</tbody></table></div></Panel>
      <Panel title="Utilisation leakage · weekly shortfall" onOpen={() => go('/sea/utilisation-leakage')}>
        <div className="h-56"><ResponsiveContainer><BarChart data={view.leak.map(t => ({ ...t, label: commencingLabel(t.week) }))}><CartesianGrid strokeDasharray="3 3" className="stroke-border"/><XAxis dataKey="label" tick={{ fontSize: 10 }} interval={1}/><YAxis unit="h" tick={{ fontSize: 10 }}/><Tooltip/><Bar dataKey="shortfall" name="Shortfall" fill="var(--sea-over)" cursor="pointer" onClick={() => go('/sea/utilisation-leakage')}/></BarChart></ResponsiveContainer></div></Panel>
      <Panel title="Alerts by type and age" onOpen={() => go('/sea/dashboard')}>
        <div className="h-64"><ResponsiveContainer><BarChart layout="vertical" data={view.alertRows} margin={{ left: 40 }}><CartesianGrid strokeDasharray="3 3" className="stroke-border"/><XAxis type="number" tick={{ fontSize: 10 }}/><YAxis type="category" dataKey="type" tick={{ fontSize: 10 }} width={130} interval={0}/><Tooltip/><Legend wrapperStyle={{ fontSize: 10 }}/>
          {ALERT_AGE_BANDS.map((b, i) => <Bar key={b} dataKey={b} stackId="a" fill={['var(--chart-1)', 'var(--chart-3)', 'var(--sea-partial)', 'var(--sea-over)'][i]} cursor="pointer" onClick={() => go('/sea/dashboard')}/>)}</BarChart></ResponsiveContainer></div></Panel>
    </div>
  </div>;
}
