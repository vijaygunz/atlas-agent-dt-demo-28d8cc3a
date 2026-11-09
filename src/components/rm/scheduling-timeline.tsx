import {isPublicHoliday,holidayStore} from '@/data/admin-calendar';
import {hasPermission,currentRole,usePolicyVersion} from '@/data/admin-policy';
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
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
import { allocationIndex, bookedPercentOnDate, dateAfter, daysBetween, isWorkingDate, rangeUtilisation, timelineBars, type TimelineKind, type TimelineBar } from '@/data/scheduling-timeline';
import { formatDate, formatNumber, t } from '@/locales/i18n';
import { cn } from '@/lib/utils';
import { BookingDetailsPanel, type BookingSelection } from './booking-details-panel';
import { bookingDates } from '@/data/booking-dates';
import { newEditId, projectBars, restoreSavedBookings, saveBookingEdits, savedBookingEdits, shiftSnapshot, snapshot, stageEdit, type BookingEdit, type BookingSnapshot } from '@/data/scheduling-edits';
import { EditToolbar, PendingChangesTray, QuickBookingForm } from './scheduling-edit-controls';
import { EditableBooking, BookingDropRow } from './editable-booking';
import { ClientScheduling } from './client-scheduling';
import { candidateBooking, type ClientRole, type StaffingGap, type ClientBooking } from '@/data/client-scheduling';
import { usePresentationPreference } from '@/components/layout/presentation-settings';
import type { Practitioner } from '@/data/types';
import {WeekPlanner} from '@/components/people/workforce-editor';
import {datedPatterns} from '@/data/workforce-patterns';

const KIND_LABELS: Record<TimelineKind, string> = { confirmed: 'Confirmed', soft: 'Soft-booked', proposed: 'Proposed by agent', pursuit: 'Pursuit hold', leave: 'Leave', internal: 'Training / internal' };
const kindLabel = (kind: TimelineKind) => t(`timeline_kind_${kind}`, { defaultValue: KIND_LABELS[kind] });
const KINDS = Object.keys(KIND_LABELS) as TimelineKind[];
type Zoom = 'day' | 'week' | 'month';

export function SchedulingTimeline({targetEngagement,initialView='resource',focusPerson}:{targetEngagement?:string|undefined;initialView?:string;focusPerson?:string|undefined}) {
  const viewing = useRmViewing();
  const holidayVersion=holidayStore.useVersion();usePolicyVersion();
  const [density]=usePresentationPreference('density','compact');
  const compact=density==='compact';
  const version = useRequestVersion();
  const ganttVersion = useGanttVersion();
  const teamVersion = teamStore.useVersion();
  const stageVersion = stageOverrides.useVersion();
  const editVersion = savedBookingEdits.useVersion();
  const datesVersion = bookingDates.useVersion();
  const patternVersion=datedPatterns.useVersion();
  const [editMode,setEditMode] = useState(false);
  const [boardView,setBoardView] = useState(initialView);
  useEffect(()=>{setBoardView(initialView);},[initialView,targetEngagement]);
  const [history,setHistory] = useState<BookingEdit[][]>([[]]);
  const [cursor,setCursor] = useState(0);
  const drafts = history[cursor] ?? [];
  const [multi,setMulti] = useState<Set<string>>(new Set());
  const [saveError,setSaveError] = useState('');
  const [quick,setQuick] = useState<{personId:string;start:string;end:string}|null>(null);
  const emptyDrag = useRef<{personId:string;day:number}|null>(null);
  const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:6}}));
  useEffect(()=>{restoreSavedBookings();},[]);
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
  useEffect(() => { setDetails(null); setHistory([[]]);setCursor(0);setMulti(new Set());setEditMode(false); }, [viewing.scopeKey,viewing.userId]);
  const valid = start <= end && daysBetween(start, end) < 732;
  const count = valid ? daysBetween(start, end) + 1 : 0;
  const dayWidth = zoom === 'day' ? 42 : zoom === 'week' ? 20 : 8;
  const people = useMemo(() => {
    void version; void ganttVersion;
    const own = allocationIndex();
    const focused = focusPerson ? viewing.people.filter(p => p.id === focusPerson) : [];
    return (focused.length ? focused : viewing.people).map((p, i) => {
      const bookings = own.get(p.id) ?? [];
      const bars = projectBars(p.id,timelineBars(p, bookings, anchor, i),drafts).filter(b => b.end >= start && b.start <= end);
      return { p, bars, util: valid ? rangeUtilisation(p, bookings, start, end, anchor) : 0, height: compact ? Math.max(28, 2 + (Math.max(-1, ...bars.map(b => b.lane)) + 1) * 26) : Math.max(76, 28 + (Math.max(-1, ...bars.map(b => b.lane)) + 1) * 26) };
    });
  }, [viewing.scopeKey, version, ganttVersion, teamVersion, stageVersion, editVersion,datesVersion,holidayVersion,patternVersion,drafts, compact, anchor, start, end, valid]);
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
  // Scenario results open filtered to, scrolled to and highlighting the person who changed.
  useEffect(() => { if (!focusPerson) return; const p = viewing.people.find(x => x.id === focusPerson); if (!p) return; setQuery(p.name); setJumpId(p.id); }, [focusPerson, viewing.people]);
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
  function stageBatch(edits:BookingEdit[]){let next=drafts;edits.forEach(e=>{next=stageEdit(next,e);});setHistory([...history.slice(0,cursor+1),next]);setCursor(cursor+1);setSaveError('');}
  function stage(edit:BookingEdit){stageBatch([edit]);setEditMode(true);}
  function currentSnapshot(personId:string,bar:TimelineBar):BookingSnapshot {return drafts.find(e=>e.after?.bar.id===bar.id)?.after??snapshot(personId,bar);}
  function editBar(personId:string,bar:TimelineBar,after:BookingSnapshot|null,reason:string){return {id:newEditId(),before:currentSnapshot(personId,bar),after,reason};}
  function bulk(mode:'move'|'release',days=7){const edits:BookingEdit[]=[];people.forEach(r=>r.bars.filter(b=>multi.has(b.id)&&!b.pendingApproval&&['confirmed','soft'].includes(b.kind)&&viewing.actIds.has(r.p.id)).forEach(b=>edits.push(editBar(r.p.id,b,mode==='release'?null:shiftSnapshot(currentSnapshot(r.p.id,b),days),`Bulk ${mode}`))));if(edits.length)stageBatch(edits);}
  function dragEnd(event:DragEndEvent){const data=event.active.data.current;const candidate=data?.['candidate'] as Practitioner|undefined;if(candidate){const role=event.over?.data.current?.['clientRole'] as ClientRole|undefined;const gap=data?.['gap'] as StaffingGap|undefined;const source=data?.['clientRole'] as ClientRole|undefined;if(role&&gap&&source?.id===role.id)addCandidate(role,gap,candidate);return;}const bar=data?.['bar'] as TimelineBar|undefined;const personId=data?.['personId'] as string|undefined;if(!bar||!personId||!viewing.actIds.has(personId))return;const days=Math.round(event.delta.x/dayWidth);const target=data?.['mode']==='move'?(event.over?.data.current?.['personId'] as string|undefined)??personId:personId;if(!viewing.actIds.has(target))return;const s=currentSnapshot(personId,bar);if(data?.['mode']==='move'){if(multi.has(bar.id)&&multi.size>1&&target===personId){bulk('move',days);return;}stage(editBar(personId,bar,shiftSnapshot(s,days,target),'Move / reassign'));}else{const after={...s,bar:{...s.bar,[data?.['mode']==='start'?'start':'end']:dateAfter(data?.['mode']==='start'?bar.start:bar.end,days)}};if(after.bar.start<=after.bar.end)stage(editBar(personId,bar,after,'Resize'));}}
  function contextAction(personId:string,b:TimelineBar,action:'split'|'copy'|'release'){const s=currentSnapshot(personId,b);if(action==='release'){stage(editBar(personId,b,null,'Release'));return;}const id=`booking-${newEditId()}`;if(action==='copy'){stage({id:newEditId(),before:null,after:{...s,bar:{...s.bar,id}},reason:'Copy'});return;}const middle=dateAfter(b.start,Math.floor(daysBetween(b.start,b.end)/2));if(middle>=b.end)return;stageBatch([editBar(personId,b,{...s,bar:{...b,end:middle}},'Split first segment'),{id:newEditId(),before:null,after:{...s,bar:{...b,id,start:dateAfter(middle,1)}},reason:'Split second segment'}]);}
  function save(){try{saveBookingEdits(drafts);setHistory([[]]);setCursor(0);setMulti(new Set());setSaveError('');}catch(e){setSaveError(e instanceof Error?e.message:'Changes could not be saved.');}}
  function addCandidate(role:ClientRole,gap:StaffingGap,p:Practitioner){if(!editMode||!viewing.actIds.has(p.id))return;if(drafts.some(e=>e.after?.roleId===role.id&&e.after.bar.start<=gap.end&&e.after.bar.end>=gap.start)){setSaveError('A staffing draft already covers this role.');return;}stage(candidateBooking(role,gap,p));}
  function selectClient(b:ClientBooking,shift:boolean){setSelected(b.bar.id);if(editMode)setMulti(current=>{const next=shift?new Set(current):new Set<string>();if(shift&&next.has(b.bar.id))next.delete(b.bar.id);else next.add(b.bar.id);return next;});if(!shift)setDetails({person:b.person,bar:b.bar,bars:people.find(r=>r.p.id===b.person.id)?.bars??[],bookingSnapshot:b.snapshot});}
  return <section className="min-w-0 space-y-4" aria-label="Scheduling timeline">
    <ToggleGroup type="single" variant="outline" value={boardView} onValueChange={v=>{if(v){setBoardView(v);setDetails(null);}}} aria-label="Scheduling view"><ToggleGroupItem value="resource">Resource view</ToggleGroupItem><ToggleGroupItem value="client">Client view</ToggleGroupItem></ToggleGroup>
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs" aria-label="Booking legend">{KINDS.map(kind => <span key={kind} className="flex items-center gap-2"><span className={`timeline-swatch timeline-${kind}`} />{kindLabel(kind)}</span>)}<span className="flex items-center gap-2"><span className="h-1 w-5 bg-destructive" />Over 100%</span></div>
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1"><span className="text-xs text-muted-foreground">Zoom</span><ToggleGroup type="single" variant="outline" value={zoom} onValueChange={v => { if (v) { setZoom(v as Zoom); scroll.current?.scrollTo({ left: 0 }); } }} aria-label="Timeline zoom"><ToggleGroupItem value="day">Day</ToggleGroupItem><ToggleGroupItem value="week">Week</ToggleGroupItem><ToggleGroupItem value="month">Month</ToggleGroupItem></ToggleGroup></div>
      <label className="space-y-1 text-xs text-muted-foreground">From<Input aria-label="Timeline start date" type="date" value={start} onChange={e => e.target.value && setStart(e.target.value)} className="w-40 text-foreground" /></label>
      <label className="space-y-1 text-xs text-muted-foreground">To<Input aria-label="Timeline end date" type="date" value={end} onChange={e => e.target.value && setEnd(e.target.value)} className="w-40 text-foreground" /></label>
      <Button variant="outline" onClick={jumpToday}><LocateFixed className="size-4" />Jump to today</Button>
      {viewing.isRm&&<WeekPlanner people={viewing.people.filter(p=>viewing.actIds.has(p.id))}/>}
      <Select value={groupBy} onValueChange={v => { setGroupBy(v); setCollapsed(new Set()); }}><SelectTrigger aria-label="Group by" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="offering">By offering</SelectItem><SelectItem value="level">By level</SelectItem></SelectContent></Select>
      <form className="flex min-w-0 gap-1" onSubmit={e => { e.preventDefault(); jumpPerson(); }}><Input aria-label="Jump to person" placeholder="Find a person" value={query} onChange={e => setQuery(e.target.value)} className="w-44" /><Button type="submit" size="icon" variant="outline" aria-label="Find person" title="Find person"><Search className="size-4" /></Button></form>
    </div>
    <EditToolbar enabled={editMode} setEnabled={setEditMode} allowed={viewing.canAct&&hasPermission(currentRole(),'edit bookings')} undo={()=>setCursor(c=>Math.max(0,c-1))} redo={()=>setCursor(c=>Math.min(history.length-1,c+1))} canUndo={cursor>0} canRedo={cursor<history.length-1} selected={multi.size} bulk={bulk}/>
    <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>Showing {formatNumber(people.length)} of {formatNumber(viewing.basePeople.length)} people</span><span>{commencingLabel(start, true)} – {commencingLabel(end, true)}</span></div>
    {!valid ? <p role="alert" className="text-sm text-destructive">Choose an end date on or after the start, within two years.</p> : !people.length ? <p className="py-10 text-center text-muted-foreground">Nobody matches these filters.</p> : <DndContext sensors={sensors} onDragEnd={dragEnd}>{boardView==='client'?<ClientScheduling onShift={(_,edits)=>{stageBatch(edits);setEditMode(true);}} targetEngagement={targetEngagement} people={people} drafts={drafts} start={start} end={end} anchor={anchor} dayWidth={dayWidth} zoom={zoom} editMode={editMode} actIds={viewing.actIds} selected={multi} onSelect={selectClient} onContext={(b,a)=>contextAction(b.person.id,b.bar,a)} onKeyboard={(b,d)=>stage(editBar(b.person.id,b.bar,shiftSnapshot(currentSnapshot(b.person.id,b.bar),d*(zoom==='day'?1:7)),'Keyboard move'))} onCandidate={addCandidate}/>:<div ref={scroll} className="timeline-scroll relative isolate timeline-viewport overflow-auto rounded-md border border-border bg-background" aria-label="Practitioner timeline" tabIndex={0}>
      <div className="timeline-header sticky top-0 z-30 grid h-16 border-b border-border bg-background" style={{ width: `calc(var(--timeline-left) + ${width}px)` }}>
        <div className="timeline-left sticky left-0 z-40 grid items-center border-r border-border bg-background px-3 text-xs font-semibold"><span>Name / FTE</span><span>Level</span><span>Util. %</span></div>
        <div className="relative overflow-hidden">{headers.filter(h => h.offset + h.days >= minDay && h.offset <= maxDay).map(h => <div key={h.key} className="absolute top-0 h-9 overflow-hidden border-r border-border px-1 pt-2 text-center text-xs font-medium" style={{ left: h.offset * dayWidth, width: h.days * dayWidth }} title={weekTooltip(0, new Date(`${h.date}T00:00:00Z`))}>{zoom === 'month' ? formatDate(h.date, { month: 'short', year: 'numeric', timeZone: 'UTC' }) : commencingLabel(h.key)}</div>)}{zoom === 'day' && visibleDays.map(d => <span key={d.key} className="absolute bottom-0 h-6 border-r border-border text-center text-[11px] text-muted-foreground" style={{ left: d.start, width: dayWidth }}>{formatDate(dateAfter(start, d.index), { day: 'numeric', timeZone: 'UTC' })}</span>)}</div>
      </div>
      <div className="relative" style={{ height: vertical.getTotalSize(), width: `calc(var(--timeline-left) + ${width}px)` }}>
        {vertical.getVirtualItems().map(item => { const row = rows[item.index]; if (!row) return null; const person = row.person; return <div key={item.key} className="timeline-row absolute grid w-full border-b border-border" style={{ top: item.start - 64, height: item.size }}>
          {!person ? <><div className="sticky left-0 z-20 border-r border-border bg-secondary"><Button variant="ghost" className="h-full w-full justify-start rounded-none px-3 text-xs" onClick={() => setCollapsed(current => { const next = new Set(current); if (next.has(row.group)) next.delete(row.group); else next.add(row.group); return next; })} aria-expanded={!collapsed.has(row.group)}>{collapsed.has(row.group) ? <ChevronRight className="size-3" /> : <ChevronDown className="size-3" />}<span className="truncate">{row.group}</span><span className="ml-auto tabular-nums">{row.count}</span></Button></div><div className="bg-secondary/50" /></> : <><div className={cn('timeline-left sticky left-0 z-20 grid items-center gap-2 border-r border-border bg-background px-3', query && person.p.name.toLowerCase().includes(query.toLowerCase()) && 'bg-accent')}><div className={cn("min-w-0",compact&&"flex items-center gap-1")}><p className="truncate text-xs font-medium" title={person.p.name}>{person.p.name}</p><WorkforceChips person={person.p} /></div><span className="text-[11px]">{person.p.levelBand}</span><span className="text-right text-xs tabular-nums">{formatNumber(person.util)}%</span></div>
          <BookingDropRow id={person.p.id} onPointerDown={e=>{if(!editMode||!viewing.actIds.has(person.p.id)||(e.target as HTMLElement).closest('button'))return;const day=Math.max(0,Math.min(count-1,Math.floor((e.clientX-e.currentTarget.getBoundingClientRect().left)/dayWidth)));emptyDrag.current={personId:person.p.id,day};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerUp={e=>{const d=emptyDrag.current;emptyDrag.current=null;if(!d||d.personId!==person.p.id)return;const day=Math.max(0,Math.min(count-1,Math.floor((e.clientX-e.currentTarget.getBoundingClientRect().left)/dayWidth)));setQuick({personId:d.personId,start:dateAfter(start,Math.min(d.day,day)),end:dateAfter(start,Math.max(d.day,day))});}}>{visibleDays.map(d => { const date = dateAfter(start, d.index); const over = bookedPercentOnDate(person.p, person.bars, date); return <div key={d.key} className={cn('absolute inset-y-0 border-r border-border/40', !isWorkingDate(person.p, date) && 'bg-muted',isPublicHoliday(person.p,date)&&'holiday-pattern')} style={{ left: d.start, width: dayWidth }}>{over > 100 && <span className="absolute inset-x-0 bottom-0 h-1 bg-destructive" title={`${date}: ${over}%`} />}</div>; })}
            {person.bars.filter(b => daysBetween(start, b.end) >= minDay && daysBetween(start, b.start) <= maxDay).map(b => { const left = Math.max(0, daysBetween(start, b.start)); const right = Math.min(count, daysBetween(start, b.end) + 1); return <EditableBooking key={b.id} bar={b} personId={person.p.id} enabled={editMode&&viewing.actIds.has(person.p.id)} selected={selected===b.id||multi.has(b.id)} label={`${kindLabel(b.kind)}: ${b.title}${b.percent===null?'':` · ${b.percent}%`}`} style={{left:left*dayWidth+2,width:Math.max(2,(right-left)*dayWidth-4),top:(compact?2:8)+b.lane*26}} onSelect={shift=>{setSelected(b.id);if(editMode){setMulti(current=>{const next=shift?new Set(current):new Set<string>();if(shift&&next.has(b.id))next.delete(b.id);else next.add(b.id);return next;});if(!shift)setDetails({person:person.p,bar:b,bars:person.bars,bookingSnapshot:currentSnapshot(person.p.id,b)});}else setDetails({person:person.p,bar:b,bars:person.bars,bookingSnapshot:currentSnapshot(person.p.id,b)});}} onContext={action=>contextAction(person.p.id,b,action)} onKeyboard={direction=>{const days=direction*(zoom==='day'?1:7);if(multi.has(b.id)&&multi.size>1)bulk('move',days);else stage(editBar(person.p.id,b,shiftSnapshot(currentSnapshot(person.p.id,b),days),'Keyboard move'));}}/>; })}
            {todayOffset >= 0 && todayOffset < count && <div className="pointer-events-none absolute inset-y-0 z-10 border-l-2 border-destructive" style={{ left: (todayOffset + .5) * dayWidth }} />}
          </BookingDropRow></>}
        </div>; })}
      </div>
      {todayOffset >= 0 && todayOffset < count && <span className="pointer-events-none absolute top-10 z-40 bg-destructive px-1 text-[10px] text-destructive-foreground" style={{ left: `calc(var(--timeline-left) + ${(todayOffset + .5) * dayWidth}px)` }}>Today</span>}
    </div>}</DndContext>}
    <BookingDetailsPanel selection={details} onClose={() => setDetails(null)} onStage={stage}/>
    <QuickBookingForm draft={quick} people={viewing.people.filter(p=>viewing.actIds.has(p.id))} close={()=>setQuick(null)} stage={stage}/>
    <PendingChangesTray edits={drafts} people={viewing.people} bars={new Map(people.map(r=>[r.p.id,r.bars]))} cancel={()=>{setHistory([[]]);setCursor(0);setMulti(new Set());setSaveError('');}} save={save} error={saveError}/>
  </section>;
}