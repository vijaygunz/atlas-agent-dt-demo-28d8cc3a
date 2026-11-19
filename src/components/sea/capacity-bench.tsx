import { seaSourceRows } from '@/data/sea-source-store';
import { useEffect, useMemo, useState } from 'react';
import { useSearch, useNavigate, Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Info, MoreHorizontal, X } from 'lucide-react';
import { seaScope } from '@/data/sea-workspace';
import { seaBookingEdits } from '@/data/sea-history-store';
import { seaImportBatches } from '@/data/sea-upload-apply';
import { seaRoleEdits } from '@/data/sea-opportunities';
import { seaDayLeave } from '@/data/sea-bookings';
import { seaSettingsStore } from '@/data/sea-settings';
import { commencingLabel, weekAt } from '@/data/calendar';
import { formatNumber } from '@/locales/i18n';
import { seaSupplyRows, supplyTotals, inTile, benchMatrix, benchAges, SUPPLY_DEFINITIONS, SEA_BENCH_OVER_WEEKS, PARTIAL_PCT, seaRemarks, seaRemarkHistory, saveSeaRemark, canEditSeaRemarks, seaRemarkEdits, REMARK_FIELDS, openRolesFor, proposeToRole, type SeaSupplyRow, type SupplyTile, type WeekStatus } from '@/data/sea-capacity-bench';
import { EmptyState, LoadingState, VirtualList, ExportMenu } from './standards';
import { cn } from '@/lib/utils';
import { SummarisePage } from './briefing-controls';

const TILES:SupplyTile[]=['available','part-time','bench','bench-over','upcoming','partial'];
const STATUS_CLASS:Record<WeekStatus,string>={Sold:'sea-status-sold','High Win':'sea-status-high','Medium/Low Win':'sea-status-medium','No booking':'bg-muted text-muted-foreground'};
let cache:{key:string;rows:SeaSupplyRow[]}|null=null;

export function SeaCapacityBench(){
 const v=[seaSourceRows.useVersion(),seaBookingEdits.useVersion(),seaImportBatches.useVersion(),seaDayLeave.useVersion(),seaSettingsStore.useVersion(),seaRoleEdits.useVersion()].join('.');
 seaRemarkEdits.useVersion();
 const {seaFilters={}}=useSearch({from:'/sea'}),navigate=useNavigate(),key=JSON.stringify(seaFilters)+v;
 const [ready,setReady]=useState(false);useEffect(()=>{const t=setTimeout(()=>setReady(true),30);return()=>clearTimeout(t);},[]);
 const rows=useMemo(()=>{if(!ready)return null;if(cache?.key!==key){const s=seaScope(seaFilters);cache={key,rows:seaSupplyRows(s.people as never,s.bookings as never)};}return cache.rows;},[key,ready]);
 const [tile,setTile]=useState<SupplyTile|null>(null),[tab,setTab]=useState('current'),[selected,setSelected]=useState<string|null>(null),[cell,setCell]=useState<{level:string;country:string}|null>(null);
 if(!rows)return <LoadingState/>;
 const totals=supplyTotals(rows),list=tile?rows.filter(r=>inTile(r,tile)):rows,person=rows.find(r=>r.person.id===selected)??null;
 const toSchedule=(id:string)=>void navigate({to:'/sea/master-schedule',search:{seaFilters:{employee:[id]}}});
 const actions=(r:SeaSupplyRow)=><DropdownMenu><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="size-7" aria-label={`Actions for ${r.person.name}`}><MoreHorizontal className="size-4"/></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={()=>toSchedule(r.person.id)}>Open in Master Schedule</DropdownMenuItem><DropdownMenuItem onSelect={()=>setSelected(r.person.id)}>Propose to an open role</DropdownMenuItem><DropdownMenuItem onSelect={()=>setSelected(r.person.id)}>Add remark</DropdownMenuItem></DropdownMenuContent></DropdownMenu>;
 const name=(r:SeaSupplyRow)=><Button asChild variant="link" className="h-auto min-w-0 justify-start truncate p-0 text-xs"><Link to="/sea/people/$id" params={{id:r.person.id}}>{r.person.name} <span className="font-normal text-muted-foreground">{r.person.id}</span></Link></Button>;
 const grid=(cols:string,head:string[],items:SeaSupplyRow[],cells:(r:SeaSupplyRow)=>React.ReactNode,label:string,min='min-w-[860px]')=>!items.length?<EmptyState message="No people match this view. Clear the tile filter or change the filters above."/>:<div className="overflow-x-auto"><div className={min}><div className="grid h-9 items-center gap-2 border-y border-border px-2 text-xs font-medium" style={{gridTemplateColumns:cols}}>{head.map(h=><span key={h}>{h}</span>)}</div><VirtualList items={items} label={label} renderRow={r=><div className="grid h-9 items-center gap-2 px-2 text-xs" style={{gridTemplateColumns:cols}}>{cells(r)}</div>}/></div></div>;
 const benchRows=list.filter(r=>r.onBench).sort((a,b)=>b.benchAge-a.benchAge),upcoming=list.filter(r=>r.upcomingWeek!==null).sort((a,b)=>(a.upcomingWeek??0)-(b.upcomingWeek??0)),partial=list.filter(r=>inTile(r,'partial')).sort((a,b)=>a.allocationPct-b.allocationPct);
 const matrix=benchMatrix(list),cellPeople=cell?list.filter(r=>r.onBench&&r.person.levelBand===cell.level&&r.person.homeCountry===cell.country):[];
 const over=SEA_BENCH_OVER_WEEKS();
 return <section className="space-y-4">
  <SummarisePage page="/sea/capacity-bench" filters={seaFilters} lines={[`${rows.length} people in the selected scope.`,`${totals.available} FTE available now; ${totals['part-time']} people available part-time.`,`${totals.bench} people on bench; ${totals['bench-over']} on extended bench.`,`${totals.upcoming} people approaching bench; ${totals.partial} with partial availability.`,`${tab} view${tile?` · ${SUPPLY_DEFINITIONS[tile].label}`:''}: ${(tab==='current'?benchRows:tab==='upcoming'?upcoming:tab==='partial'?partial:list).length} people shown.`]}/>
  <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6" data-testid="sea-supply-tiles">{TILES.map(t=>{const d=SUPPLY_DEFINITIONS[t],value=totals[t];return <button key={t} type="button" aria-pressed={tile===t} onClick={()=>{setTile(tile===t?null:t);setTab(t==='upcoming'?'upcoming':t==='partial'||t==='part-time'?'partial':t==='available'?'partial':'current');}} className={cn('min-w-0 rounded-md border bg-card px-3 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',tile===t?'border-primary ring-1 ring-primary':'border-border')}>
   <span className="block text-xs text-muted-foreground">{d.label}</span><span className="block text-xl font-semibold tabular-nums">{formatNumber(value,{maximumFractionDigits:1})}<span className="ml-1 text-xs font-normal">{t==='available'?'FTE':'people'}</span></span><span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{d.definition}</span></button>;})}</div>
  {tile&&<div className="flex items-center gap-2 text-xs"><Badge variant="secondary">Filtered: {SUPPLY_DEFINITIONS[tile].label} · {formatNumber(list.length)} people</Badge><Button size="sm" variant="ghost" onClick={()=>setTile(null)}><X className="size-3.5"/>Clear</Button></div>}
  <div className="flex justify-end"><ExportMenu rows={tab==='current'?benchRows:tab==='upcoming'?upcoming:tab==='partial'?partial:list} filename={`atlas-sea-capacity-${tab}`} columns={[{label:'Name',value:r=>r.person.name},{label:'Employee ID',value:r=>r.person.employeeId},{label:'Level',value:r=>r.person.levelBand},{label:'Country',value:r=>r.person.homeCountry},{label:'Bench age weeks',value:r=>r.benchAge},{label:'Booked hours',value:r=>r.bookedHours},{label:'Free hours',value:r=>r.freeHours},...Array.from({length:12},(_,i)=>({label:commencingLabel(weekAt(i).startDate),value:(r:SeaSupplyRow)=>r.weeks[i]?.freeHours??0}))]}/></div>
  <Tabs value={tab} onValueChange={setTab}>
   <TabsList className="flex h-auto flex-wrap justify-start"><TabsTrigger value="current">Current bench</TabsTrigger><TabsTrigger value="upcoming">Upcoming bench</TabsTrigger><TabsTrigger value="status">Booking status</TabsTrigger><TabsTrigger value="matrix">Bench % by level and country</TabsTrigger><TabsTrigger value="partial">Partial availability</TabsTrigger></TabsList>
   <TabsContent value="current" className="space-y-3">
    <div className="h-40 max-w-xl"><ResponsiveContainer><BarChart data={benchAges(list)}><XAxis dataKey="band" fontSize={11}/><YAxis allowDecimals={false} fontSize={11} width={32}/><Tooltip/><Bar dataKey="heads" name="People on bench" fill="var(--color-primary)"/></BarChart></ResponsiveContainer></div>
    {grid('minmax(180px,1.4fr) 90px 60px 90px minmax(200px,1.5fr) minmax(160px,1.2fr) minmax(180px,1fr) 32px',['Person','Bench age','Level','Country',"What's next",'Skills','Remarks',''],benchRows,r=>{const rem=seaRemarks(r.person.id);return <>{name(r)}<span className={cn('tabular-nums',r.benchAge>over&&'font-semibold text-sea-over')}>{r.benchAge} wk{r.historyLimited?'+':''}{r.benchAge>over&&<Badge variant="destructive" className="ml-1 px-1 py-0 text-[10px]">&gt;{over}w</Badge>}</span><span>{r.person.levelBand}</span><span className="truncate">{r.person.homeCountry}</span><span className="truncate">{r.next?`${r.next.status} · ${commencingLabel(r.next.date)} · ${r.next.engagement}`:'No booking ahead'}</span><span className="truncate">{r.person.skills.slice(0,3).join(', ')}</span><span className="truncate text-muted-foreground">{rem?(rem.preferences||rem.feedback||rem.conflicts||'—'):'Restricted'}</span>{actions(r)}</>;},'Current bench')}
   </TabsContent>
   <TabsContent value="upcoming">{grid('minmax(180px,1.4fr) 60px 90px 120px 130px 90px 32px',['Person','Level','Country','Available from','Current bookings end','Booked now',''],upcoming,r=><>{name(r)}<span>{r.person.levelBand}</span><span className="truncate">{r.person.homeCountry}</span><span>{commencingLabel(weekAt(r.upcomingWeek??0).startDate)}</span><span>{r.currentEnd?commencingLabel(r.currentEnd).replace(/^w\/c /,''):'—'}</span><span className="tabular-nums">{formatNumber(r.bookedHours)} h</span>{actions(r)}</>,'Upcoming bench')}</TabsContent>
   <TabsContent value="status" className="space-y-2">
    <div className="flex flex-wrap gap-2 text-xs">{(Object.keys(STATUS_CLASS) as WeekStatus[]).map(s=><span key={s} className={cn('rounded border px-2 py-0.5',STATUS_CLASS[s])}>{s}</span>)}</div>
    {grid(`minmax(180px,1.4fr) repeat(${list[0]?.weeks.length??12},minmax(64px,1fr)) 32px`,['Person',...(list[0]?.weeks??[]).map((_,i)=>commencingLabel(weekAt(i).startDate)),''],list,r=><>{name(r)}{r.weeks.map((w,i)=><span key={i} title={`${w.status} · ${formatNumber(w.bookedHours)} h booked, ${formatNumber(w.freeHours)} h free`} className={cn('truncate rounded border px-1 py-0.5 text-center text-[10px]',STATUS_CLASS[w.status])}>{w.status==='No booking'?'—':w.status.replace(' Win','')}</span>)}{actions(r)}</>,'Booking status by week','min-w-[1100px]')}
   </TabsContent>
   <TabsContent value="matrix" className="space-y-3">
    <p className="text-xs text-muted-foreground">Bench % = people on bench now ÷ total people in the cell × 100. Click a cell to list its bench.</p>
    <ExportMenu rows={matrix.cells} filename="atlas-sea-bench-matrix" columns={[{label:'Level',value:r=>r.level},{label:'Country',value:r=>r.country},{label:'People',value:r=>r.heads},{label:'On bench',value:r=>r.bench},{label:'Bench %',value:r=>r.pct}]}/><div className="overflow-x-auto"><table className="text-xs"><thead><tr><th className="p-2 text-left">Level</th>{matrix.countries.map(c=><th key={c} className="p-2 text-center">{c}</th>)}</tr></thead><tbody>{matrix.levels.map(l=><tr key={l}><th className="p-2 text-left">{l}</th>{matrix.countries.map(c=>{const x=matrix.cells.find(m=>m.level===l&&m.country===c)!;return <td key={c} className="p-0.5"><button type="button" disabled={!x.heads} onClick={()=>setCell({level:l,country:c})} className="h-10 w-20 rounded tabular-nums disabled:opacity-40" style={{background:`color-mix(in oklab, var(--color-destructive) ${Math.min(24,x.pct/2)}%, var(--color-card))`}} aria-label={`${l} ${c}: ${x.pct}% bench, ${x.bench} of ${x.heads}`}>{x.heads?`${formatNumber(x.pct)}%`:'—'}<span className="block text-[10px] text-muted-foreground">{x.bench}/{x.heads}</span></button></td>;})}</tr>)}</tbody></table></div>
    {cell&&<div className="space-y-2"><h3 className="text-sm font-semibold">{cell.level} · {cell.country}: {cellPeople.length} on bench <Button size="sm" variant="ghost" onClick={()=>setCell(null)}><X className="size-3.5"/></Button></h3><ul className="divide-y divide-border rounded border border-border text-xs">{cellPeople.map(r=><li key={r.person.id} className="flex items-center justify-between p-2">{name(r)}<span>{r.benchAge} wk</span>{actions(r)}</li>)}{!cellPeople.length&&<li className="p-2 text-muted-foreground">Nobody on bench here.</li>}</ul></div>}
   </TabsContent>
   <TabsContent value="partial" className="space-y-2">
    <p className="flex items-start gap-1.5 rounded border border-border bg-muted/40 p-2 text-xs"><Info className="mt-0.5 size-3.5 shrink-0"/>People booked at {PARTIAL_PCT()}% or less of usable hours this week. In FTE reporting their free hours count toward Available Now (FTE) as free hours ÷ 40 — e.g. 16 h free = 0.4 FTE — while each person counts once in Available part-time (headcount). People on bench are not included here.</p>
    {grid(`minmax(180px,1.4fr) 60px 90px 90px 80px repeat(6,minmax(56px,1fr)) 32px`,['Person','Level','Country','Allocated','FTE free',...[0,1,2,3,4,5].map(i=>commencingLabel(weekAt(i).startDate)),''],partial,r=><>{name(r)}<span>{r.person.levelBand}</span><span className="truncate">{r.person.homeCountry}</span><span className="tabular-nums">{formatNumber(r.allocationPct)}%</span><span className="tabular-nums">{formatNumber(r.freeHours/40,{maximumFractionDigits:2})}</span>{r.weeks.slice(0,6).map((w,i)=><span key={i} className="tabular-nums">{formatNumber(w.freeHours)} h</span>)}{actions(r)}</>,'Partial availability','min-w-[1000px]')}
   </TabsContent>
  </Tabs>
  <PersonPanel row={person} onClose={()=>setSelected(null)} toSchedule={toSchedule}/>
 </section>;
}

function PersonPanel({row,onClose,toSchedule}:{row:SeaSupplyRow|null;onClose:()=>void;toSchedule:(id:string)=>void}){
 seaRemarkEdits.useVersion();const roleVersion=seaRoleEdits.useVersion();
 const id=row?.person.id??'',rem=row?seaRemarks(id):undefined,editable=canEditSeaRemarks(),[soldOnly,setSoldOnly]=useState(false),[draft,setDraft]=useState<Record<string,string>>({});
 useEffect(()=>setDraft({}),[id]);
 const roles=useMemo(()=>row?openRolesFor(row.person):[],[id,roleVersion]);
 const run=(f:()=>void,msg:string)=>{try{f();toast.success(msg);}catch(e){toast.error(e instanceof Error?e.message:'Action failed');}};
 return <Sheet open={!!row} onOpenChange={o=>!o&&onClose()}><SheetContent className="w-full overflow-y-auto sm:max-w-md">{row&&<>
  <SheetHeader><SheetTitle>{row.person.name}</SheetTitle><SheetDescription>{row.person.id} · {row.person.levelBand} · {row.person.homeCountry} · {formatNumber(row.freeHours)} h free this week</SheetDescription></SheetHeader>
  <div className="mt-4 space-y-5 text-sm">
   <Button variant="outline" size="sm" onClick={()=>toSchedule(id)}>Open in Master Schedule</Button>
   <section className="space-y-2"><h3 className="font-semibold">Remarks</h3>{!rem?<p className="text-xs text-muted-foreground">Restricted</p>:REMARK_FIELDS.map(f=><label key={f.key} className="block space-y-1 text-xs"><span className="font-medium">{f.label}</span>{editable?<><Textarea rows={2} value={draft[f.key]??rem[f.key]} onChange={e=>setDraft({...draft,[f.key]:e.target.value})}/>{draft[f.key]!==undefined&&draft[f.key]!==rem[f.key]&&<Button size="sm" onClick={()=>run(()=>{saveSeaRemark(id,f.key,draft[f.key]??'');setDraft(({[f.key]:_,...rest})=>rest);},'Remark saved')}>Save {f.label.toLowerCase()}</Button>}</>:<p className="text-muted-foreground">{rem[f.key]||'—'}</p>}</label>)}
    {rem&&!editable&&<p className="text-xs text-muted-foreground">Only the Scheduler and SEA RM Lead can edit remarks.</p>}
    {seaRemarkHistory(id).length>0&&<details className="text-xs"><summary className="cursor-pointer font-medium">Remark history ({seaRemarkHistory(id).length})</summary><ul className="mt-1 space-y-1">{seaRemarkHistory(id).map(h=><li key={h.id} className="border-l-2 border-border pl-2"><span className="font-medium">{h.field}</span> · {h.user} · {new Date(h.time).toLocaleString()}<br/><span className="text-muted-foreground line-through">{h.before||'—'}</span> → {h.after||'—'}</li>)}</ul></details>}
   </section>
   <section className="space-y-2"><h3 className="font-semibold">Propose to an open role</h3><Button variant="outline" size="sm" aria-pressed={soldOnly} onClick={()=>setSoldOnly(!soldOnly)}>Sold projects</Button><ul className="divide-y divide-border rounded border border-border text-xs">{roles.filter(x=>!soldOnly||x.winBand==='Sold').map(x=><li key={x.role.id} className="flex items-center justify-between gap-2 p-2"><div className="min-w-0"><p className="truncate font-medium">{x.role.name} · {x.client}</p><p className="text-muted-foreground">{x.role.level} · {x.winBand} · from {commencingLabel(x.role.start)} · {x.role.hoursPerWeek} h/wk</p></div>{x.role.proposedPersonId===id?<Badge variant="secondary">Proposed</Badge>:<Button size="sm" variant="outline" onClick={()=>run(()=>proposeToRole(x.role.id,id),`${row.person.name} proposed`)}>Propose</Button>}</li>)}{!roles.length&&<li className="p-2 text-muted-foreground">No open roles.</li>}</ul></section>
  </div></>}
 </SheetContent></Sheet>;
}
