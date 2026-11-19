import { useEffect, useMemo, useState } from 'react';
import { useSearch, Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { CalendarClock, ChevronRight, Eye, Play, Send, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { commencingLabel, startOfWeek } from '@/data/calendar';
import { seaSourceRows } from '@/data/sea-source-store';
import { seaSettingsStore } from '@/data/sea-settings';
import { seaImportBatches } from '@/data/sea-upload-apply';
import {
  DIMS, RELATIVE_PERIODS, SEA_REPORTS, WEEKDAYS, buildRecipientPreviews, currentFyPeriod, deleteReportSchedule, describeSchedule, formatSgt, fyLabel, fyStartFor,
  nextRunAt, parseRecipients, periodRange, processDueReportRuns, runScheduleNow, runSeaReport, saveReportSchedule, seaReportSchedules, seaSentReports,
  type DrillStep, type Frequency, type PeriodKind, type RelativePeriod, type ReportColumn, type ReportResult, type ReportRow, type SeaReportDim, type SeaReportId, type SeaReportSchedule, type SentRecipient,
} from '@/data/sea-reports';
import { EmptyState, ExportMenu, LoadingState, type ExportColumn } from './standards';
import { cn } from '@/lib/utils';
import { SummarisePage } from './briefing-controls';
import { reportSummary } from '@/data/sea-briefings';

const sel = 'h-8 rounded-md border border-input bg-background px-2 text-xs';
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000));
const fmtV = (v: number | null | undefined, u: ReportColumn['unit']) => v === null || v === undefined ? '—' : `${v.toLocaleString('en-SG')}${u === 'h' ? ' h' : u === '%' ? '%' : u === 'FTE' ? ' FTE' : ''}`;
const PERIOD_KINDS: { id: PeriodKind; label: string }[] = [{ id: 'fy', label: 'Financial year' }, { id: 'period', label: 'Period' }, { id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }, { id: 'custom', label: 'Custom range' }];

function periodOptions(kind: PeriodKind) {
  const today = iso(new Date()), fy = fyStartFor(today), cur = iso(startOfWeek(new Date()));
  if (kind === 'fy') return [-1, 0, 1].map(i => { const v = `${Number(fy.slice(0, 4)) + i}${fy.slice(4)}`; return { value: v, label: fyLabel(v) }; });
  if (kind === 'period') return Array.from({ length: 13 }, (_, i) => ({ value: `${fy}|${i + 1}`, label: periodRange('period', `${fy}|${i + 1}`).label + ` · ${commencingLabel(periodRange('period', `${fy}|${i + 1}`).from)}` }));
  if (kind === 'week') return Array.from({ length: 39 }, (_, i) => { const v = addDays(cur, (i - 26) * 7); return { value: v, label: commencingLabel(v, true) + (v === cur ? ' (this week)' : '') }; });
  if (kind === 'month') return Array.from({ length: 10 }, (_, i) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + i - 6); const v = iso(d).slice(0, 7); return { value: v, label: d.toLocaleDateString('en-SG', { month: 'long', year: 'numeric', timeZone: 'UTC' }) }; });
  return [];
}
function defaultValue(kind: PeriodKind) {
  const today = iso(new Date());
  if (kind === 'fy') return fyStartFor(today);
  if (kind === 'period') { const { fy, n } = currentFyPeriod(today); return `${fy}|${n}`; }
  if (kind === 'week') return addDays(iso(startOfWeek(new Date())), -7);
  if (kind === 'month') return today.slice(0, 7);
  return '';
}

export function SeaReports() {
  const linked=useSearch({from:'/sea/reports'});
  const { seaFilters = {} } = useSearch({ from: '/sea' });
  const sourceVersion=seaSourceRows.useVersion();const v1 = seaImportBatches.useVersion(), v2 = seaSettingsStore.useVersion(); seaReportSchedules.useVersion(); seaSentReports.useVersion();
  const [report, setReport] = useState<SeaReportId>('utilisation'), [kind, setKind] = useState<PeriodKind>('period'), [value, setValue] = useState(() => defaultValue('period'));
  const [custom, setCustom] = useState({ from: '', to: '' }), [dim, setDim] = useState<SeaReportDim>('country'), [drill, setDrill] = useState<DrillStep[]>([]);
  const [result, setResult] = useState<ReportResult | null>(null), [scheduleOpen, setScheduleOpen] = useState(false), [preview, setPreview] = useState<{ title: string; when: string; rangeLabel: string; recipients: SentRecipient[] } | null>(null);
  useEffect(()=>{if(linked.reportRange){setKind('custom');setCustom(linked.reportRange);setReport(linked.reportId??'utilisation');setDim(linked.reportDim??'country');}},[JSON.stringify(linked)]);
  const range = useMemo(() => periodRange(kind, value, custom), [kind, value, custom.from, custom.to, v2]);
  const fKey = JSON.stringify(seaFilters);
  useEffect(() => { setDrill([]); }, [report, fKey, range.from, range.to]);
  useEffect(() => { setResult(null); const t = setTimeout(() => setResult(runSeaReport(report, range, seaFilters, dim, drill)), 30); return () => clearTimeout(t); }, [report, range.from, range.to, dim, JSON.stringify(drill), fKey, v1,sourceVersion]);
  useEffect(() => { const run = () => { const added = processDueReportRuns(); if (added.length) toast.success(`${added.length} scheduled report run${added.length > 1 ? 's' : ''} added to Sent reports`); }; const t = setTimeout(run, 500), i = setInterval(run, 60000); return () => { clearTimeout(t); clearInterval(i); }; }, []);
  const meta = SEA_REPORTS.find(r => r.id === report)!;
  const drillInto = (row: ReportRow) => { const next = [...drill, { dim, key: row.key, label: row.label }], used = new Set(next.map(s => s.dim)); setDrill(next); setDim(DIMS.find(d => !used.has(d.id))?.id ?? dim); };
  const canDrill = drill.length < DIMS.length - 1 && !(dim === 'project' && report === 'availability');
  const exportCols: ExportColumn<ReportRow>[] = result ? [{ label: DIMS.find(d => d.id === dim)!.label, value: r => r.label }, ...result.columns.map(c => ({ label: c.unit ? `${c.label} (${c.unit})` : c.label, value: (r: ReportRow) => r.values[c.key] ?? '' }))] : [];
  return <div className="space-y-4">
    {result&&<SummarisePage page="/sea/reports" filters={seaFilters} lines={reportSummary(result)} reportRange={range}/>}
    <div role="tablist" aria-label="Standard reports" className="flex flex-wrap gap-1">{SEA_REPORTS.map(r => <Button key={r.id} size="sm" role="tab" aria-selected={report === r.id} variant={report === r.id ? 'default' : 'outline'} onClick={() => setReport(r.id)}>{r.label}</Button>)}</div>
    <p className="text-xs text-muted-foreground">{meta.purpose} Uses the global filters above.</p>
    <div className="flex flex-wrap items-end gap-2">
      <div><Label htmlFor="rp-kind" className="text-xs">Period type</Label><select id="rp-kind" className={cn(sel, 'block')} value={kind} onChange={e => { const k = e.target.value as PeriodKind; setKind(k); setValue(defaultValue(k)); }}>{PERIOD_KINDS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></div>
      {kind !== 'custom' ? <div><Label htmlFor="rp-val" className="text-xs">{PERIOD_KINDS.find(p => p.id === kind)!.label}</Label><select id="rp-val" className={cn(sel, 'block max-w-64')} value={value} onChange={e => setValue(e.target.value)}>{periodOptions(kind).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>
        : <><div><Label htmlFor="rp-from" className="text-xs">From</Label><Input id="rp-from" type="date" className="h-8" value={custom.from} onChange={e => setCustom(c => ({ ...c, from: e.target.value }))}/></div><div><Label htmlFor="rp-to" className="text-xs">To</Label><Input id="rp-to" type="date" className="h-8" value={custom.to} onChange={e => setCustom(c => ({ ...c, to: e.target.value }))}/></div></>}
      <div><Label htmlFor="rp-dim" className="text-xs">Group by</Label><select id="rp-dim" className={cn(sel, 'block')} value={dim} onChange={e => setDim(e.target.value as SeaReportDim)}>{DIMS.filter(d => !drill.some(s => s.dim === d.id)).map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select></div>
      <p className="text-xs text-muted-foreground">{range.label} · {new Date(range.from + 'T00:00:00Z').toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })} – {new Date(range.to + 'T00:00:00Z').toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}</p>
      <div className="ml-auto flex gap-2">{result && <ExportMenu rows={[...result.rows, result.total]} columns={exportCols} filename={`atlas-sea-report-${report}`}/>}<Button size="sm" variant="outline" onClick={() => setScheduleOpen(true)}><CalendarClock className="size-4"/>Schedule report</Button></div>
    </div>
    {drill.length > 0 && <nav aria-label="Drill-down path" className="flex flex-wrap items-center gap-1 text-xs">
      <Button size="sm" variant="ghost" className="h-7" onClick={() => { setDrill([]); setDim(drill[0]!.dim); }}>All</Button>
      {drill.map((s, i) => <span key={i} className="flex items-center gap-1"><ChevronRight className="size-3"/><Button size="sm" variant="secondary" className="h-7" onClick={() => { setDrill(drill.slice(0, i + 1)); }}>{DIMS.find(d => d.id === s.dim)!.label}: {s.label}</Button></span>)}
      <Button size="icon" variant="ghost" className="size-7" aria-label="Go up one level" onClick={() => { setDim(drill[drill.length - 1]!.dim); setDrill(drill.slice(0, -1)); }}><X className="size-3"/></Button>
    </nav>}
    {!result ? <LoadingState/> : !result.rows.length ? <EmptyState message="No data for this report, period and filters. Try another period or clear filters."/> :
      <ReportTable result={result} onDrill={canDrill ? drillInto : undefined}/>}
    {report === 'forecast-actual' && <p className="text-xs text-muted-foreground">Completed weeks only: forecast is the frozen snapshot taken at the start of each week.</p>}
    <Schedules onPreview={setPreview}/>
    <SentReports onPreview={setPreview}/>
    <ScheduleDialog open={scheduleOpen} onOpenChange={setScheduleOpen} report={report} dim={drill[0]?.dim ?? dim} filters={seaFilters}/>
    <PreviewDialog preview={preview} onClose={() => setPreview(null)}/>
  </div>;
}

function ReportTable({ result, onDrill, compact }: { result: ReportResult | { columns: ReportColumn[]; rows: ReportRow[]; total: ReportRow; dim?: SeaReportDim }; onDrill?: ((r: ReportRow) => void) | undefined; compact?: boolean }) {
  const shown = result.rows.slice(0, compact ? 10 : 500);
  return <div className="overflow-x-auto rounded-md border border-border"><table className="w-full min-w-[640px] text-xs">
    <thead><tr className="border-b border-border bg-muted/40"><th className="px-2 py-2 text-left font-medium">{DIMS.find(d => d.id === result.dim)?.label ?? 'Group'}</th>{result.columns.map(c => <th key={c.key} className="px-2 py-2 text-right font-medium">{c.label}</th>)}</tr></thead>
    <tbody>{shown.map(r => <tr key={r.key} className="border-b border-border/60 hover:bg-muted/30">
      <td className="max-w-72 truncate px-2 py-1.5">{result.dim==='employee'?<Link to="/sea/people/$id" params={{id:r.key}} className="text-primary hover:underline">{r.label}</Link>:onDrill ? <button className="text-left font-medium text-primary underline-offset-2 hover:underline" onClick={() => onDrill(r)} title={`Drill into ${r.label}`}>{r.label}</button> : r.label}</td>
      {result.columns.map(c => <td key={c.key} className="px-2 py-1.5 text-right tabular-nums">{fmtV(r.values[c.key], c.unit)}</td>)}</tr>)}</tbody>
    <tfoot><tr className="border-t border-border bg-muted/40 font-semibold"><td className="px-2 py-2">Total</td>{result.columns.map(c => <td key={c.key} className="px-2 py-2 text-right tabular-nums">{fmtV(result.total.values[c.key], c.unit)}</td>)}</tr></tfoot>
  </table>{result.rows.length > shown.length && <p className="px-2 py-1 text-xs text-muted-foreground">Showing {shown.length} of {result.rows.length} rows{compact ? '' : ' · export includes all'}.</p>}</div>;
}

type PreviewState = { title: string; when: string; rangeLabel: string; recipients: SentRecipient[] };
function Schedules({ onPreview }: { onPreview: (p: PreviewState) => void }) {
  const list = seaReportSchedules.all(), [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(i); }, []);
  return <section aria-labelledby="sched-h" className="space-y-2"><h2 id="sched-h" className="text-sm font-semibold">Scheduled reports</h2>
    {!list.length ? <p className="text-xs text-muted-foreground">No scheduled reports yet. Use "Schedule report" to add one.</p> :
      <ul className="divide-y divide-border rounded-md border border-border">{list.map(s => { const next = nextRunAt(s, new Date(Math.max(Date.now(), Date.parse(s.lastRunAt ?? s.createdAt)))); return <li key={s.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-xs">
        <div className="min-w-56 flex-1"><p className="font-medium">{s.name}</p><p className="text-muted-foreground">{SEA_REPORTS.find(r => r.id === s.report)!.label} · {RELATIVE_PERIODS.find(p => p.id === s.period)!.label} · by {DIMS.find(d => d.id === s.dim)!.label.toLowerCase()} · {describeSchedule(s)}</p><p className="text-muted-foreground">{s.recipients.length} recipient{s.recipients.length > 1 ? 's' : ''}: {s.recipients.join(', ')}</p></div>
        <p data-testid="next-run"><span className="text-muted-foreground">Next run </span><span className="font-medium">{formatSgt(next)}</span></p>
        <div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => { const p = buildRecipientPreviews(s, next); onPreview({ title: `${s.name} — next run preview`, when: formatSgt(next), ...p }); }}><Eye className="size-4"/>Preview</Button>
          <Button size="sm" variant="outline" onClick={() => { const r = runScheduleNow(s.id); toast.success(`Added to Sent reports for ${r.recipients.length} recipient(s). Nothing was emailed.`); }}><Play className="size-4"/>Run now</Button>
          <Button size="icon" variant="ghost" className="size-8" aria-label={`Delete ${s.name}`} onClick={() => { if (confirm(`Delete the schedule "${s.name}"?`)) { deleteReportSchedule(s.id); toast.success('Schedule deleted'); } }}><Trash2 className="size-4"/></Button></div></li>; })}</ul>}
  </section>;
}
function SentReports({ onPreview }: { onPreview: (p: PreviewState) => void }) {
  const list = seaSentReports.all();
  return <section aria-labelledby="sent-h" className="space-y-2"><h2 id="sent-h" className="flex items-center gap-2 text-sm font-semibold"><Send className="size-4"/>Sent reports <span className="font-normal text-muted-foreground">(prototype — runs are recorded here, nothing is emailed)</span></h2>
    {!list.length ? <p className="text-xs text-muted-foreground">No runs yet. Scheduled runs appear here when due, or use "Run now".</p> :
      <ul className="divide-y divide-border rounded-md border border-border">{list.slice(0, 30).map(r => <li key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-xs">
        <div className="flex-1"><p className="font-medium">{r.name} · {r.rangeLabel}</p><p className="text-muted-foreground">{r.trigger === 'scheduled' ? `Scheduled for ${formatSgt(r.scheduledFor)}` : `Run now at ${formatSgt(r.ranAt)}`} · {r.recipients.length} recipient{r.recipients.length > 1 ? 's' : ''}</p></div>
        <Button size="sm" variant="outline" onClick={() => onPreview({ title: r.name, when: formatSgt(r.scheduledFor), rangeLabel: r.rangeLabel, recipients: r.recipients })}><Eye className="size-4"/>View what recipients received</Button></li>)}</ul>}
  </section>;
}
function PreviewDialog({ preview, onClose }: { preview: PreviewState | null; onClose: () => void }) {
  const [i, setI] = useState(0); useEffect(() => setI(0), [preview]);
  const r = preview?.recipients[i];
  return <Dialog open={!!preview} onOpenChange={o => !o && onClose()}><DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto">
    <DialogHeader><DialogTitle>{preview?.title}</DialogTitle><DialogDescription>{preview?.when} · {preview?.rangeLabel} · preview per recipient. Atlas does not send email in this prototype.</DialogDescription></DialogHeader>
    {preview && <div role="tablist" aria-label="Recipients" className="flex flex-wrap gap-1">{preview.recipients.map((x, j) => <Button key={x.email} size="sm" role="tab" aria-selected={i === j} variant={i === j ? 'default' : 'outline'} onClick={() => setI(j)}>{x.email}</Button>)}</div>}
    {r && <article aria-label={`Preview for ${r.email}`} className="space-y-3 rounded-md border border-border p-3">
      <dl className="grid grid-cols-[60px_1fr] gap-1 text-xs"><dt className="text-muted-foreground">To</dt><dd>{r.email}</dd><dt className="text-muted-foreground">Subject</dt><dd className="font-medium">{r.subject}</dd><dt className="text-muted-foreground">Attached</dt><dd>Excel and CSV of the full table</dd></dl>
      <pre className="whitespace-pre-wrap font-sans text-xs">{r.body}</pre>
      <ReportTable result={{ columns: r.columns, rows: r.rows, total: r.total }} compact/>
    </article>}
  </DialogContent></Dialog>;
}
function ScheduleDialog({ open, onOpenChange, report, dim, filters }: { open: boolean; onOpenChange: (o: boolean) => void; report: SeaReportId; dim: SeaReportDim; filters: SeaReportSchedule['filters'] }) {
  const [f, setF] = useState({ name: '', report, dim, period: 'previous-week' as RelativePeriod, frequency: 'weekly' as Frequency, day: 1, time: '08:00', recipients: '' }), [err, setErr] = useState('');
  useEffect(() => { if (open) { setF(x => ({ ...x, report, dim, name: `Weekly ${SEA_REPORTS.find(r => r.id === report)!.label.split(' (')[0]!.toLowerCase()}` })); setErr(''); } }, [open]);
  const rec = parseRecipients(f.recipients), next = /^\d\d:\d\d$/.test(f.time) ? nextRunAt(f, new Date()) : null;
  const save = () => { try { if (rec.invalid.length) throw Error(`Check these emails: ${rec.invalid.join(', ')}`); const s = saveReportSchedule({ name: f.name, report: f.report, dim: f.dim, period: f.period, filters, frequency: f.frequency, day: f.day, time: f.time, recipients: rec.valid }); toast.success(`Scheduled. Next run ${formatSgt(nextRunAt(s, new Date()))}`); onOpenChange(false); } catch (e) { setErr((e as Error).message); } };
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-lg">
    <DialogHeader><DialogTitle>Schedule a report</DialogTitle><DialogDescription>Uses the current global filters. Times are Singapore time. In the prototype, runs appear in Sent reports instead of being emailed.</DialogDescription></DialogHeader>
    <div className="grid gap-3 text-xs sm:grid-cols-2">
      <div className="sm:col-span-2"><Label htmlFor="sc-name">Name</Label><Input id="sc-name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })}/></div>
      <div><Label htmlFor="sc-rep">Report</Label><select id="sc-rep" className={cn(sel, 'block w-full')} value={f.report} onChange={e => setF({ ...f, report: e.target.value as SeaReportId })}>{SEA_REPORTS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}</select></div>
      <div><Label htmlFor="sc-dim">Group by</Label><select id="sc-dim" className={cn(sel, 'block w-full')} value={f.dim} onChange={e => setF({ ...f, dim: e.target.value as SeaReportDim })}>{DIMS.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select></div>
      <div><Label htmlFor="sc-per">Period covered</Label><select id="sc-per" className={cn(sel, 'block w-full')} value={f.period} onChange={e => setF({ ...f, period: e.target.value as RelativePeriod })}>{RELATIVE_PERIODS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></div>
      <div><Label htmlFor="sc-freq">Frequency</Label><select id="sc-freq" className={cn(sel, 'block w-full')} value={f.frequency} onChange={e => { const fr = e.target.value as Frequency; setF({ ...f, frequency: fr, day: fr === 'monthly' ? 1 : fr === 'weekly' ? 1 : 0 }); }}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></div>
      {f.frequency === 'weekly' && <div><Label htmlFor="sc-day">Day</Label><select id="sc-day" className={cn(sel, 'block w-full')} value={f.day} onChange={e => setF({ ...f, day: Number(e.target.value) })}>{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></div>}
      {f.frequency === 'monthly' && <div><Label htmlFor="sc-day">Day of month</Label><select id="sc-day" className={cn(sel, 'block w-full')} value={f.day} onChange={e => setF({ ...f, day: Number(e.target.value) })}>{Array.from({ length: 28 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></div>}
      <div><Label htmlFor="sc-time">Time (SGT)</Label><Input id="sc-time" type="time" className="h-8" value={f.time} onChange={e => setF({ ...f, time: e.target.value })}/></div>
      <div className="sm:col-span-2"><Label htmlFor="sc-rec">Recipients</Label><Textarea id="sc-rec" rows={3} placeholder="name@example.com, another@example.com" value={f.recipients} onChange={e => setF({ ...f, recipients: e.target.value })}/>
        <p className="mt-1 text-muted-foreground">{rec.valid.length} valid{rec.invalid.length ? ` · not valid: ${rec.invalid.join(', ')}` : ''}. Separate with commas or new lines.</p></div>
    </div>
    {next && <p className="text-xs">First run: <span className="font-medium">{formatSgt(next)}</span></p>}
    {err && <p role="alert" className="text-xs text-destructive">{err}</p>}
    <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={save}>Save schedule</Button></DialogFooter>
  </DialogContent></Dialog>;
}
