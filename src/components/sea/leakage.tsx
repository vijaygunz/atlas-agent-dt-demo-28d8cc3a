import { useEffect, useMemo, useState } from 'react';
import { useSearch, Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Copy, Mail } from 'lucide-react';
import { seaScope } from '@/data/sea-workspace';
import { seaActualEdits } from '@/data/sea-history';
import { commencingLabel } from '@/data/calendar';
import { formatNumber } from '@/locales/i18n';
import { draftFollowUps, leakageFollowUps, leakageRange, leakageRows, leakageTiles, leakageTrend, logFollowUp, type LeakagePeriod, type LeakageRow } from '@/data/sea-leakage';
import { EmptyState, ExportMenu, LoadingState, StatTile, type ExportColumn } from './standards';
import { cn } from '@/lib/utils';

const PERIODS: { id: LeakagePeriod; label: string }[] = [{ id: 'week', label: 'Last week' }, { id: 'period', label: 'Last 4 weeks' }, { id: 'month', label: 'This month' }, { id: 'ytd', label: 'Year to date' }, { id: 'custom', label: 'Custom' }];
const COLS = 'minmax(170px,1.4fr) 110px 90px minmax(160px,1.4fr) 100px 70px 70px 80px 80px 120px';
const EXPORT: ExportColumn<LeakageRow>[] = [{ label: 'Practitioner', value: r => r.name }, { label: 'Employee ID', value: r => r.employeeId }, { label: 'Level', value: r => r.level }, { label: 'Country', value: r => r.country }, { label: 'Engagement', value: r => `${r.engagement} (${r.engagementCode})` }, { label: 'Week', value: r => commencingLabel(r.week) }, { label: 'Forecast h', value: r => r.forecast }, { label: 'Actual h', value: r => r.actual }, { label: 'Shortfall h', value: r => r.shortfall }, { label: 'Variance %', value: r => r.variancePct ?? '' }];
type Draft = ReturnType<typeof draftFollowUps>[number];

export function SeaLeakage() {
  const v = seaActualEdits.useVersion(); leakageFollowUps.useVersion();
  const { seaFilters = {} } = useSearch({ from: '/sea' });
  const [period, setPeriod] = useState<LeakagePeriod>('period'), [custom, setCustom] = useState({ from: '', to: '' }), [negOnly, setNegOnly] = useState(true);
  const [sel, setSel] = useState<Set<string>>(new Set()), [drafts, setDrafts] = useState<Draft[] | null>(null), [ready, setReady] = useState(false);
  useEffect(() => { const t = setTimeout(() => setReady(true), 30); return () => clearTimeout(t); }, []);
  const people = useMemo(() => ready ? new Set(seaScope(seaFilters).people.map(p => (p as { employeeId: string }).employeeId)) : null, [ready, JSON.stringify(seaFilters)]);
  const range = leakageRange(period, new Date(), custom.from && custom.to ? custom : undefined);
  const rows = useMemo(() => people ? leakageRows(range, people, negOnly) : null, [people, range.from, range.to, negOnly, v]);
  const trend = useMemo(() => people ? leakageTrend(people) : [], [people, v]);
  if (!rows) return <LoadingState/>;
  const tiles = leakageTiles(rows), followed = new Map<string, number>(); for (const f of leakageFollowUps.all()) for (const id of f.rowIds) followed.set(id, (followed.get(id) ?? 0) + 1);
  const lastFollow = (id: string) => leakageFollowUps.all().find(f => f.rowIds.includes(id));
  const shown = rows.slice(0, 500), toggle = (id: string) => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const done = (d: Draft, channel: 'mail app' | 'copy') => { logFollowUp(d.employeeId, d.rowIds, channel); setDrafts(x => x?.filter(y => y.employeeId !== d.employeeId) ?? null); };
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end gap-2">
      <div role="radiogroup" aria-label="Period" className="flex flex-wrap gap-1">{PERIODS.map(p => <Button key={p.id} size="sm" variant={period === p.id ? 'default' : 'outline'} role="radio" aria-checked={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</Button>)}</div>
      {period === 'custom' && <><div><Label htmlFor="lk-from" className="text-xs">From</Label><Input id="lk-from" type="date" className="h-8" value={custom.from} onChange={e => setCustom(c => ({ ...c, from: e.target.value }))}/></div><div><Label htmlFor="lk-to" className="text-xs">To</Label><Input id="lk-to" type="date" className="h-8" value={custom.to} onChange={e => setCustom(c => ({ ...c, to: e.target.value }))}/></div></>}
      <p className="text-xs text-muted-foreground">{commencingLabel(range.from)} – {commencingLabel(range.to)} · completed weeks only</p>
      <label className="ml-auto flex items-center gap-2 text-xs"><Checkbox checked={negOnly} onCheckedChange={c => setNegOnly(c === true)}/>Negative variances only</label>
      <ExportMenu rows={rows} columns={EXPORT} filename="atlas-sea-utilisation-leakage"/>
    </div>
    <div className="grid gap-3 sm:grid-cols-3">
      <StatTile label="Total shortfall" value={tiles.shortfallHours} unit="h" metric={{ definition: 'Hours forecast but not recorded in timesheets.', threshold: 'Any row where actual is below forecast.', calculation: 'Sum of forecast − actual over rows with a shortfall in the period.' }}/>
      <StatTile label="People with negative variance" value={tiles.negativePeople} unit="people" metric={{ definition: 'Distinct practitioners with at least one shortfall row.', threshold: 'Shortfall above 0 h.', calculation: 'Count of unique employees among shortfall rows.' }}/>
      <StatTile label="Average variance" value={tiles.avgVariancePct} unit="%" metric={{ definition: 'Mean of row variance % in the table.', threshold: 'Rows with forecast above 0 h only.', calculation: '(actual − forecast) ÷ forecast × 100, averaged across rows.' }}/>
    </div>
    <section className="rounded-md border border-border bg-card p-3"><h2 className="mb-2 text-sm font-semibold">Weekly shortfall · last 13 weeks</h2><div className="h-48"><ResponsiveContainer><BarChart data={trend.map(t => ({ ...t, label: commencingLabel(t.week) }))}><CartesianGrid strokeDasharray="3 3" className="stroke-border"/><XAxis dataKey="label" tick={{ fontSize: 10 }} interval={1}/><YAxis tick={{ fontSize: 10 }} unit="h"/><Tooltip formatter={(x: number) => [`${formatNumber(x)} h`, 'Shortfall']}/><Bar dataKey="shortfall" fill="var(--sea-over, var(--destructive))" radius={[2, 2, 0, 0]}/></BarChart></ResponsiveContainer></div></section>
    <div className="flex flex-wrap items-center gap-2"><p role="status" className="mr-auto text-xs text-muted-foreground">{formatNumber(rows.length)} rows · sorted by largest shortfall{rows.length > 500 ? ' · showing first 500 (export includes all)' : ''}{sel.size ? ` · ${sel.size} selected` : ''}</p>
      {sel.size > 0 && <Button size="sm" variant="outline" onClick={() => setSel(new Set())}>Clear selection</Button>}
      <Button size="sm" disabled={!sel.size} onClick={() => setDrafts(draftFollowUps(rows.filter(r => sel.has(r.id))))}><Mail className="size-4"/>Draft follow-up</Button></div>
    {!rows.length ? <EmptyState message="No forecast-versus-actual gaps in this period. Try a longer period or clear filters."/> : <div className="overflow-x-auto"><div className="min-w-[1080px] text-xs" role="table" aria-label="Utilisation leakage">
      <div role="row" className="grid h-9 items-center gap-2 border-y border-border px-2 font-medium" style={{ gridTemplateColumns: '28px ' + COLS }}><span/>{['Practitioner', 'Level', 'Country', 'Engagement', 'Week', 'Forecast', 'Actual', 'Shortfall', 'Variance', 'Follow-up'].map((h, i) => <span key={h} role="columnheader" className={cn(i >= 5 && i <= 8 && 'text-right')}>{h}</span>)}</div>
      <div className="max-h-[480px] overflow-auto">{shown.map(r => { const f = lastFollow(r.id); return <div role="row" key={r.id} className={cn('grid min-h-9 items-center gap-2 border-b border-border px-2', sel.has(r.id) && 'bg-muted')} style={{ gridTemplateColumns: '28px ' + COLS }}>
        <span role="cell"><Checkbox aria-label={`Select ${r.name} ${commencingLabel(r.week)}`} checked={sel.has(r.id)} onCheckedChange={() => toggle(r.id)}/></span>
        <span role="cell" className="truncate font-medium"><Link to="/sea/people/$id" params={{id:r.employeeId}} className="text-primary hover:underline">{r.name}</Link></span><span role="cell">{r.level}</span><span role="cell">{r.country}</span><span role="cell" className="truncate" title={r.engagementCode}>{r.engagement}</span><span role="cell">{commencingLabel(r.week)}</span>
        <span role="cell" className="text-right tabular-nums">{formatNumber(r.forecast)} h</span><span role="cell" className="text-right tabular-nums">{formatNumber(r.actual)} h</span><span role="cell" className="text-right font-medium tabular-nums">{formatNumber(r.shortfall)} h</span>
        <span role="cell" className={cn('text-right tabular-nums', (r.variancePct ?? 0) < 0 && 'text-sea-over')}>{r.variancePct === null ? '—' : `${formatNumber(r.variancePct)}%`}</span>
        <span role="cell" className="text-muted-foreground" title={f ? `${f.by} · ${new Date(f.at).toLocaleString()}` : undefined}>{f ? `Followed up ×${followed.get(r.id)} · ${new Date(f.at).toLocaleDateString()}` : '—'}</span></div>; })}</div></div></div>}
    <Dialog open={!!drafts} onOpenChange={o => !o && setDrafts(null)}><DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto"><DialogHeader><DialogTitle>Draft follow-up</DialogTitle><DialogDescription>One email per person. Edit, then open it in your mail app or copy it. Atlas never sends it.</DialogDescription></DialogHeader>
      {drafts && !drafts.length && <p className="text-sm">All drafts handled.</p>}
      {drafts?.map((d, i) => <article key={d.employeeId} className="space-y-2 border-b border-border pb-3" aria-label={`Follow-up for ${d.name}`}><h3 className="text-sm font-semibold">{d.name} <span className="font-normal text-muted-foreground">· forecast {d.forecast} h · actual {d.actual} h · shortfall {d.shortfall} h</span></h3>
        <Input aria-label={`Subject for ${d.name}`} value={d.subject} onChange={e => setDrafts(x => x!.map((y, j) => j === i ? { ...y, subject: e.target.value } : y))}/>
        <Textarea aria-label={`Message for ${d.name}`} rows={10} className="text-xs" value={d.body} onChange={e => setDrafts(x => x!.map((y, j) => j === i ? { ...y, body: e.target.value } : y))}/>
        <div className="flex gap-2"><Button size="sm" onClick={() => { window.location.href = `mailto:?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`; done(d, 'mail app'); toast.success(`Opened mail app for ${d.name}`); }}><Mail className="size-4"/>Open in mail app</Button>
          <Button size="sm" variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(`Subject: ${d.subject}\n\n${d.body}`); } catch { toast.error('Copy failed. Try again or open the mail app.');return; } done(d, 'copy'); toast.success(`Copied follow-up for ${d.name}`); }}><Copy className="size-4"/>Copy</Button></div></article>)}
    </DialogContent></Dialog>
  </div>;
}
