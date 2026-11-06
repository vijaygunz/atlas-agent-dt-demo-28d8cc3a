import { DndContext } from '@dnd-kit/core';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ChevronDown, ChevronRight, LocateFixed, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { WorkforceChips } from '@/components/people/workforce-chips';
import { commencingLabel, startOfWeek, weekTooltip } from '@/data/calendar';
import { useRmViewing } from '@/data/rm-viewing';
import { useRequestVersion } from '@/data/request-store';
import { useGanttVersion } from '@/data/gantt';
import { teamStore, stageOverrides } from '@/data/pursuit-holds';
import { allocationIndex, bookedPercentOnDate, dateAfter, daysBetween, isWorkingDate, rangeUtilisation, timelineBars, type TimelineKind } from '@/data/scheduling-timeline';
import { formatDate, formatNumber, t } from '@/locales/i18n';
import { cn } from '@/lib/utils';
import { BookingDetailsPanel, type BookingSelection } from './booking-details-panel';

const KIND_LABELS: Record<TimelineKind, string> = { confirmed: 'Confirmed', soft: 'Soft-booked', proposed: 'Proposed by agent', pursuit: 'Pursuit hold', leave: 'Leave', internal: 'Training / internal' };
const kindLabel = (kind: TimelineKind) => t(`timeline_kind_${kind}`, { defaultValue: KIND_LABELS[kind] });
const KINDS = Object.keys(KIND_LABELS) as TimelineKind[];
type Zoom = 'day' | 'week' | 'month';

export function SchedulingTimeline() {
  const viewing = useRmViewing();
  const version = useRequestVersion();
  const ganttVersion = useGanttVersion();
  const teamVersion = teamStore.useVersion();
  const stageVersion = stageOverrides.useVersion();
  const today = viewing.date;
  const anchor = useMemo(() => new Date(`${today}T00:00:00Z`), [today]);
  const monday = startOfWeek(anchor).toISOString().slice(0, 10);
  const [start, setStart] = useState(monday);
  const [end, setEnd] = useState(dateAfter(monday, 181));
  const [zoom, setZoom] = useState<Zoom>('week');
  const [groupBy, setGroupBy] = useState('offering');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [details, setDetails] = useState<BookingSelection | null>(null);
  const [jumpId, setJumpId] = useState<string | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => { setDetails(null); }, [viewing.scopeKey]);
  const valid = start <= end && daysBetween(start, end) < 732;
  const count = valid ? daysBetween(start, end) + 1 : 0;
  const dayWidth = zoom === 'day' ? 42 : zoom === 'week' ? 20 : 8;
  const people = useMemo(() => {
    void version; void ganttVersion;
    const own = allocationIndex();
    return viewing.people.map((p, i) => {
      const bookings = own.get(p.id) ?? [];
      const bars = timelineBars(p, bookings, anchor, i).filter(b => b.end >= start && b.start <= end);
      return { p, bars, util: valid ? rangeUtilisation(p, bookings, start, end, anchor) : 0, height: Math.max(76, 28 + (Math.max(-1, ...bars.map(b => b.lane)) + 1) * 26) };
    });
  }, [viewing.scopeKey, version, ganttVersion, teamVersion, stageVersion, anchor, start, end, valid]);
  const rows = useMemo(() => {
    const groups = new Map<string, typeof people>();
    people.forEach(person => { const key = groupBy === 'offering' ? person.p.offering : person.p.levelBand; const group = groups.get(key) ?? []; group.push(person); groups.set(key, group); });
    return [...groups].sort(([a], [b]) => a.localeCompare(b)).flatMap(([key, members]) => [
      { key: `group-${key}`, group: key, count: members.length, person: null, height: 38 },
      ...(collapsed.has(key) ? [] : members.sort((a, b) => a.p.name.localeCompare(b.p.name)).map(person => ({ key: person.p.id, group: key, count: 0, person, height: person.height }))),
    ]);
  }, [people, groupBy, collapsed]);
  const vertical = useVirtualizer({ count: rows.length, getScrollElement: () => scroll.current, estimateSize: i => rows[i]?.height ?? 76, getItemKey: i => rows[i]?.key ?? i, overscan: 5, scrollMargin: 64 });
  const horizontal = useVirtualizer({ horizontal: true, count, getScrollElement: () => scroll.current, estimateSize: () => dayWidth, overscan: 8, getItemKey: i => `${zoom}-${i}` });
  useEffect(() => { horizontal.measure(); }, [zoom, horizontal]);
  useEffect(() => { vertical.measure(); }, [rows, vertical]);
  useEffect(() => { if (!jumpId) return; const index = rows.findIndex(r => r.key === jumpId); if (index >= 0) { vertical.scrollToIndex(index, { align: 'center' }); setJumpId(null); } }, [jumpId, rows, vertical]);
  const visibleDays = horizontal.getVirtualItems();
  const width = count * dayWidth;
  const headers = useMemo(() => {
    const out: { key: string; date: string; offset: number; days: number }[] = [];
    for (let i = 0; i < count; i++) {
      const date = dateAfter(start, i);
      const key = zoom === 'month' ? date.slice(0, 7) : startOfWeek(new Date(`${date}T00:00:00Z`)).toISOString().slice(0, 10);
      const last = out[out.length - 1];
      if (last?.key === key) last.days++; else out.push({ key, date, offset: i, days: 1 });
    }
    return out;
  }, [count, start, zoom]);
  const minDay = visibleDays[0]?.index ?? 0;
  const maxDay = visibleDays[visibleDays.length - 1]?.index ?? count;
  function jumpToday() {
    if (today < start || today > end) { setStart(monday); setEnd(dateAfter(monday, 181)); scroll.current?.scrollTo({ left: 0 }); }
    else horizontal.scrollToIndex(daysBetween(start, today), { align: 'center' });
  }
  function jumpPerson() {
    const person = people.find(r => r.p.name.toLowerCase().includes(query.trim().toLowerCase()) || r.p.id.toLowerCase() === query.trim().toLowerCase());
    if (!person || !query.trim()) return;
    const group = groupBy === 'offering' ? person.p.offering : person.p.levelBand;
    setCollapsed(current => { const next = new Set(current); next.delete(group); return next; });
    setJumpId(person.p.id);
  }
  const todayOffset = daysBetween(start, today);
  return <section className="min-w-0 space-y-4" aria-label="Scheduling timeline">
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs" aria-label="Booking legend">{KINDS.map(kind => <span key={kind} className="flex items-center gap-2"><span className={`timeline-swatch timeline-${kind}`} />{kindLabel(kind)}</span>)}<span className="flex items-center gap-2"><span className="h-1 w-5 bg-destructive" />Over 100%</span></div>
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1"><span className="text-xs text-muted-foreground">Zoom</span><ToggleGroup type="single" variant="outline" value={zoom} onValueChange={v => { if (v) { setZoom(v as Zoom); scroll.current?.scrollTo({ left: 0 }); } }} aria-label="Timeline zoom"><ToggleGroupItem value="day">Day</ToggleGroupItem><ToggleGroupItem value="week">Week</ToggleGroupItem><ToggleGroupItem value="month">Month</ToggleGroupItem></ToggleGroup></div>
      <label className="space-y-1 text-xs text-muted-foreground">From<Input aria-label="Timeline start date" type="date" value={start} onChange={e => e.target.value && setStart(e.target.value)} className="w-40 text-foreground" /></label>
      <label className="space-y-1 text-xs text-muted-foreground">To<Input aria-label="Timeline end date" type="date" value={end} onChange={e => e.target.value && setEnd(e.target.value)} className="w-40 text-foreground" /></label>
      <Button variant="outline" onClick={jumpToday}><LocateFixed className="size-4" />Jump to today</Button>
      <Select value={groupBy} onValueChange={v => { setGroupBy(v); setCollapsed(new Set()); }}><SelectTrigger aria-label="Group by" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="offering">By offering</SelectItem><SelectItem value="level">By level</SelectItem></SelectContent></Select>
      <form className="flex min-w-0 gap-1" onSubmit={e => { e.preventDefault(); jumpPerson(); }}><Input aria-label="Jump to person" placeholder="Find a person" value={query} onChange={e => setQuery(e.target.value)} className="w-44" /><Button type="submit" size="icon" variant="outline" aria-label="Find person" title="Find person"><Search className="size-4" /></Button></form>
    </div>
    <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>Showing {formatNumber(people.length)} of {formatNumber(viewing.basePeople.length)} people</span><span>{commencingLabel(start, true)} – {commencingLabel(end, true)}</span></div>
    {!valid ? <p role="alert" className="text-sm text-destructive">Choose an end date on or after the start, within two years.</p> : !people.length ? <p className="py-10 text-center text-muted-foreground">Nobody matches these filters.</p> : <DndContext><div ref={scroll} className="timeline-scroll relative isolate h-[640px] max-h-[75dvh] overflow-auto rounded-md border border-border bg-background" aria-label="Practitioner timeline" tabIndex={0}>
      <div className="timeline-header sticky top-0 z-30 grid h-16 border-b border-border bg-background" style={{ width: `calc(var(--timeline-left) + ${width}px)` }}>
        <div className="timeline-left sticky left-0 z-40 grid items-center border-r border-border bg-background px-3 text-xs font-semibold"><span>Name / FTE</span><span>Level</span><span>Util. %</span></div>
        <div className="relative overflow-hidden">{headers.filter(h => h.offset + h.days >= minDay && h.offset <= maxDay).map(h => <div key={h.key} className="absolute top-0 h-9 overflow-hidden border-r border-border px-1 pt-2 text-center text-xs font-medium" style={{ left: h.offset * dayWidth, width: h.days * dayWidth }} title={weekTooltip(0, new Date(`${h.date}T00:00:00Z`))}>{zoom === 'month' ? formatDate(h.date, { month: 'short', year: 'numeric', timeZone: 'UTC' }) : commencingLabel(h.key)}</div>)}{zoom === 'day' && visibleDays.map(d => <span key={d.key} className="absolute bottom-0 h-6 border-r border-border text-center text-[11px] text-muted-foreground" style={{ left: d.start, width: dayWidth }}>{formatDate(dateAfter(start, d.index), { day: 'numeric', timeZone: 'UTC' })}</span>)}</div>
      </div>
      <div className="relative" style={{ height: vertical.getTotalSize(), width: `calc(var(--timeline-left) + ${width}px)` }}>
        {vertical.getVirtualItems().map(item => { const row = rows[item.index]; if (!row) return null; const person = row.person; return <div key={item.key} className="timeline-row absolute grid w-full border-b border-border" style={{ top: item.start - 64, height: item.size }}>
          {!person ? <><div className="sticky left-0 z-20 border-r border-border bg-secondary"><Button variant="ghost" className="h-full w-full justify-start rounded-none px-3 text-xs" onClick={() => setCollapsed(current => { const next = new Set(current); if (next.has(row.group)) next.delete(row.group); else next.add(row.group); return next; })} aria-expanded={!collapsed.has(row.group)}>{collapsed.has(row.group) ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}<span className="truncate">{row.group}</span><span className="ml-auto tabular-nums">{row.count}</span></Button></div><div className="bg-secondary/50" /></> : <><div className={cn('timeline-left sticky left-0 z-20 grid items-center gap-2 border-r border-border bg-background px-3', query && person.p.name.toLowerCase().includes(query.toLowerCase()) && 'bg-accent')}><div className="min-w-0"><p className="truncate text-xs font-medium" title={person.p.name}>{person.p.name}</p><WorkforceChips person={person.p} /></div><span className="text-[11px]">{person.p.levelBand}</span><span className="text-right text-xs tabular-nums">{formatNumber(person.util)}%</span></div>
          <div className="relative overflow-hidden">{visibleDays.map(d => { const date = dateAfter(start, d.index); const over = bookedPercentOnDate(person.p, person.bars, date); return <div key={d.key} className={cn('absolute inset-y-0 border-r border-border/40', !isWorkingDate(person.p, date) && 'bg-muted')} style={{ left: d.start, width: dayWidth }}>{over > 100 && <span className="absolute inset-x-0 bottom-0 h-1 bg-destructive" title={`${date}: ${over}%`} />}</div>; })}
            {person.bars.filter(b => daysBetween(start, b.end) >= minDay && daysBetween(start, b.start) <= maxDay).map(b => { const left = Math.max(0, daysBetween(start, b.start)); const right = Math.min(count, daysBetween(start, b.end) + 1); return <Button key={b.id} variant="ghost" aria-pressed={selected === b.id} aria-label={`${kindLabel(b.kind)}: ${b.title}${b.percent === null ? '' : ` · ${b.percent}%`}`} title={`${b.title} · ${b.start} – ${b.end}${b.percent === null ? '' : ` · ${b.percent}%`}`} onClick={() => { setSelected(b.id); setDetails({ person: person.p, bar: b, bars: person.bars }); }} className={cn('timeline-booking absolute justify-start overflow-hidden rounded-sm px-2 text-[11px]', `timeline-${b.kind}`, selected === b.id && 'ring-2 ring-foreground ring-offset-1')} style={{ left: left * dayWidth + 2, width: Math.max(2, (right - left) * dayWidth - 4), top: 8 + b.lane * 26 }}><span className="truncate">{b.title}{b.percent === null ? '' : ` · ${formatNumber(b.percent)}%`}</span></Button>; })}
            {todayOffset >= 0 && todayOffset < count && <div className="pointer-events-none absolute inset-y-0 z-10 border-l-2 border-destructive" style={{ left: (todayOffset + .5) * dayWidth }} />}
          </div></>}
        </div>; })}
      </div>
      {todayOffset >= 0 && todayOffset < count && <span className="pointer-events-none absolute top-10 z-40 bg-destructive px-1 text-[10px] text-destructive-foreground" style={{ left: `calc(var(--timeline-left) + ${(todayOffset + .5) * dayWidth}px)` }}>Today</span>}
    </div></DndContext>}
    <BookingDetailsPanel selection={details} onClose={() => setDetails(null)} />
  </section>;
}