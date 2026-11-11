import { useEffect, useMemo, useState } from 'react';
import { useSearch, useNavigate, Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertTriangle, ChevronDown, ChevronRight, Undo2 } from 'lucide-react';
import { seaScope } from '@/data/sea-workspace';
import { getSeaAlerts, type SeaAlert } from '@/data/sea-alerts';
import { seaImportBatches, undoSeaUpload } from '@/data/sea-upload-apply';
import { seaBookingEdits } from '@/data/sea-history-store';
import { seaImportedRoles, seaImportedBands } from '@/data/sea-import-store';
import { seaRoleEdits } from '@/data/sea-opportunities';
import { seaWeeklyCapacity, SEA_BOOKING_STATUSES } from '@/data/sea-bookings';
import { getSeaUtilisation } from '@/data/sea-history';
import { commencingLabel } from '@/data/calendar';
import { formatDate, formatNumber } from '@/locales/i18n';
import { getSeaAlertQueue, seaAlertStates, markSeaAlertsSeen, seaAlertAgeDays, seaAlertFixes, applySeaAlertFix, assignSeaAlert, snoozeSeaAlert, resolveSeaAlert, SEA_TEAMMATES, SEA_FIX_LABEL, type SeaAlertFix } from '@/data/sea-alert-queue';
import { SeaMassUpdate } from './mass-update';
import { SeaScheduleUpload } from './schedule-upload';

interface Drill { title:string; description:string; rows:{key:string;primary:string;secondary:string;employeeId?:string|undefined;engagementId?:string|undefined}[] }
const pct=(h:number,c:number)=>c?Math.round(h/c*1000)/10:0;

function Tile({label,value,secondary,onClick}:{label:string;value:string;secondary?:string;onClick:()=>void}){
 return <button type="button" onClick={onClick} className="min-w-0 rounded-md border border-border bg-card px-3 py-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
  <span className="block text-xs text-muted-foreground">{label}</span><span className="block text-xl font-semibold tabular-nums">{value}</span>{secondary&&<span className="block truncate text-xs text-muted-foreground">{secondary}</span>}
 </button>;
}

export function SeaAlertsDashboard(){
 const v=[seaImportBatches.useVersion(),seaBookingEdits.useVersion(),seaImportedRoles.useVersion(),seaImportedBands.useVersion(),seaRoleEdits.useVersion(),seaAlertStates.useVersion()];
 const {seaFilters={}}=useSearch({from:'/sea'}),navigate=useNavigate(),key=JSON.stringify(seaFilters);
 const scope=useMemo(()=>seaScope(seaFilters),[key,...v.slice(0,5)]);
 const alerts=useMemo(()=>{const ids=new Set(scope.people.map(p=>p.id));return getSeaAlerts(p=>ids.has(p.id));},[scope]);
 const queue=useMemo(()=>getSeaAlertQueue(undefined,Date.now(),alerts.filter(a=>!a.employeeId||scope.people.some(p=>p.id===a.employeeId))),[alerts,v[5]]);
 useEffect(()=>{markSeaAlertsSeen(alerts.map(a=>a.id));},[alerts]);
 const [drill,setDrill]=useState<Drill|null>(null);

 const stats=useMemo(()=>{
  const byPerson=new Map<string,typeof scope.bookings>();for(const b of scope.bookings){const l=byPerson.get(b.practitionerId)??[];l.push(b);byPerson.set(b.practitionerId,l);}
  const now=scope.people.map(p=>({p,c:seaWeeklyCapacity(p,0,byPerson.get(p.id)??[])}));
  const bench=now.filter(x=>x.c.capacityHours-x.c.leaveHours>0&&x.c.bookedHours===0);
  const upcoming=scope.people.filter(p=>!bench.some(b=>b.p.id===p.id)).map(p=>{for(let w=1;w<=6;w++){const c=seaWeeklyCapacity(p,w,byPerson.get(p.id)??[]);if(c.capacityHours-c.leaveHours>0&&c.bookedHours===0)return {p,w};}return null;}).filter((x):x is {p:typeof scope.people[number];w:number}=>!!x);
  const availFte=now.reduce((s,x)=>s+x.c.availabilityFte,0);
  const partTime=now.filter(x=>x.c.remainingHours>0&&x.c.bookedHours>0);
  const opps=scope.opportunities,open=opps.flatMap(o=>o.roles.filter(r=>r.status==='open'&&!r.assignedPersonId).map(r=>({o,r,band:r.bookingStatus??o.winBand})));
  const ytd=getSeaUtilisation('year to date'),fc=getSeaUtilisation('next 12 weeks'),inScope=(r:{country:string;level:string})=>(!seaFilters.country?.length||seaFilters.country.includes(r.country))&&(!seaFilters.level?.length||seaFilters.level.includes(r.level));
  const sum=(rows:typeof ytd)=>{const f=rows.filter(inScope);return {pct:pct(f.reduce((s,r)=>s+r.hours,0),f.reduce((s,r)=>s+r.capacityHours,0)),rows:f};};
  return {bench,upcoming,availFte,partTime,opps,open,ytd:sum(ytd),fc:sum(fc)};
 },[scope]);
 const over=alerts.filter(a=>a.ruleId==='overallocated'),overPeople=new Set(over.map(a=>a.employeeId));
 const toSchedule=(employeeId?:string,engagementId?:string)=>void navigate({to:'/sea/master-schedule',search:{seaFilters:{...(employeeId?{employee:[employeeId]}:{}),...(engagementId?{engagement:[engagementId]}:{})}}});
 const people=(list:{p:{id:string;name:string;homeCountry:string;levelBand:string}}[],extra:(i:number)=>string=()=>'')=>list.map((x,i)=>({key:x.p.id,primary:x.p.name,secondary:`${x.p.id} · ${x.p.homeCountry} · ${x.p.levelBand}${extra(i)}`,employeeId:x.p.id}));

 return <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
  <div className="min-w-0 space-y-4 xl:col-span-2">
   <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm text-muted-foreground">What to fix today across demand, supply and utilisation.</p><div className="flex flex-wrap gap-2"><SeaScheduleUpload/><SeaMassUpdate/></div></div>
   <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" data-testid="sea-stat-strip">
    {SEA_BOOKING_STATUSES.map(band=>{const projects=stats.opps.filter(o=>o.winBand===band),roles=stats.open.filter(x=>x.band===band);return <Tile key={band} label={`Demand · ${band}`} value={`${formatNumber(projects.length)} projects`} secondary={`${formatNumber(roles.length)} open roles`} onClick={()=>setDrill({title:`${band} open roles`,description:`${projects.length} projects, ${roles.length} open roles.`,rows:roles.map(x=>({key:x.r.id,primary:`${x.r.name} · ${x.o.client}`,secondary:`${x.r.level??''} · from ${commencingLabel(x.r.start)} · ${x.r.hoursPerWeek??''}h/wk`,engagementId:x.r.engagementId}))})}/>;})}
    <Tile label="Open roles on Sold work" value={formatNumber(stats.open.filter(x=>x.band==='Sold').length)} secondary="Needs staffing now" onClick={()=>setDrill({title:'Open roles on Sold work',description:'Unfilled roles on Sold projects.',rows:stats.open.filter(x=>x.band==='Sold').map(x=>({key:x.r.id,primary:`${x.r.name} · ${x.o.client}`,secondary:`from ${commencingLabel(x.r.start)}`,engagementId:x.r.engagementId}))})}/>
    <Tile label="On bench now" value={formatNumber(stats.bench.length)} secondary="No booked hours this week" onClick={()=>setDrill({title:'On bench now',description:'Available this week with no booked hours.',rows:people(stats.bench)})}/>
    <Tile label="Upcoming bench (6 weeks)" value={formatNumber(stats.upcoming.length)} secondary="Booked now, free later" onClick={()=>setDrill({title:'Upcoming bench',description:'Booked this week, with an empty week in the next six.',rows:people(stats.upcoming,i=>` · free from week ${stats.upcoming[i]?.w}`)})}/>
    <Tile label="Utilisation" value={`${formatNumber(stats.ytd.pct)}% YTD`} secondary={`${formatNumber(stats.fc.pct)}% next 12 weeks`} onClick={()=>setDrill({title:'Utilisation by country and level',description:'Actual year to date / forecast next 12 weeks.',rows:stats.ytd.rows.map(r=>{const f=stats.fc.rows.find(x=>x.country===r.country&&x.level===r.level);return {key:`${r.country}${r.level}`,primary:`${r.country} · ${r.level}`,secondary:`${formatNumber(r.utilisationPct||pct(r.hours,r.capacityHours))}% YTD · ${formatNumber(f?pct(f.hours,f.capacityHours):0)}% forecast`};})})}/>
    <Tile label="Available now" value={`${formatNumber(stats.availFte,{maximumFractionDigits:1})} FTE`} secondary={`${formatNumber(stats.partTime.length)} part-time available`} onClick={()=>setDrill({title:'Available part-time',description:'Partly booked this week with hours remaining.',rows:people(stats.partTime.map(x=>({p:x.p,c:x.c})),i=>` · ${stats.partTime[i]?.c.remainingHours}h free`)})}/>
    <Tile label="Overallocated" value={formatNumber(overPeople.size)} secondary="People over 40 billable hours" onClick={()=>setDrill({title:'Overallocated people',description:'Billable hours over the weekly threshold, by project and week.',rows:over.map(a=>({key:a.id,primary:`${a.person} · ${a.observed}h`,secondary:`${a.projectNames.join(', ')} · ${commencingLabel(a.weekCommencing)}`,employeeId:a.employeeId,engagementId:a.engagementIds[0]}))})}/>
   </div>
  </div>
  <div className="min-w-0 space-y-3" data-testid="sea-alert-queue">
   <h2 className="flex items-center gap-2 font-semibold"><AlertTriangle className="size-4 text-sea-over"/>Alert queue <Badge variant="secondary">{formatNumber(queue.reduce((s,g)=>s+g.alerts.length,0))}</Badge></h2>
   {queue.length?queue.map(g=><AlertGroup key={g.ruleId} group={g} toSchedule={toSchedule}/>):<p className="rounded-md border border-border p-4 text-sm text-muted-foreground">No open alerts for these filters.</p>}
  </div>
  <RecentActivity/>
  <Sheet open={!!drill} onOpenChange={o=>!o&&setDrill(null)}><SheetContent className="w-full overflow-y-auto sm:max-w-md"><SheetHeader><SheetTitle>{drill?.title}</SheetTitle><SheetDescription>{drill?.description}</SheetDescription></SheetHeader>
   <ul className="mt-4 divide-y divide-border">{drill?.rows.slice(0,300).map(r=><li key={r.key} className="flex items-center justify-between gap-2 py-2 text-sm"><div className="min-w-0"><p className="truncate font-medium">{r.primary}</p><p className="truncate text-xs text-muted-foreground">{r.secondary}</p></div>{(r.employeeId||r.engagementId)&&<Button size="sm" variant="outline" onClick={()=>{setDrill(null);toSchedule(r.employeeId,r.employeeId?undefined:r.engagementId);}}>Open</Button>}</li>)}{drill&&!drill.rows.length&&<li className="py-4 text-sm text-muted-foreground">Nothing in this group.</li>}</ul>
  </SheetContent></Sheet>
 </section>;
}

function AlertGroup({group,toSchedule}:{group:ReturnType<typeof getSeaAlertQueue>[number];toSchedule:(e?:string,g?:string)=>void}){
 const [open,setOpen]=useState(group.severity==='High'),[limit,setLimit]=useState(10);
 return <section className="rounded-md border border-border bg-card" data-rule={group.ruleId}>
  <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<ChevronDown className="size-4"/>:<ChevronRight className="size-4"/>}<span className="flex-1">{group.name}</span><Badge variant={group.severity==='High'?'destructive':'secondary'}>{group.severity}</Badge><Badge variant="outline">{formatNumber(group.alerts.length)}</Badge></button>
  {open&&<div className="space-y-2 border-t border-border p-2">{group.alerts.slice(0,limit).map(a=><AlertCard key={a.id} alert={a} toSchedule={toSchedule}/>)}{group.alerts.length>limit&&<Button variant="ghost" size="sm" onClick={()=>setLimit(limit+20)}>Show {Math.min(20,group.alerts.length-limit)} more</Button>}</div>}
 </section>;
}

function AlertCard({alert:a,toSchedule}:{alert:SeaAlert;toSchedule:(e?:string,g?:string)=>void}){
 const state=seaAlertStates.all().find(s=>s.id===a.id),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),age=seaAlertAgeDays(a);
 const run=(f:()=>void,msg:string)=>{try{f();toast.success(msg);}catch(e){toast.error(e instanceof Error?e.message:'Action failed');}};
 const fix=(k:SeaAlertFix)=>{setBusy(true);run(()=>{applySeaAlertFix(a,k);},`${SEA_FIX_LABEL[k]} saved — undo from Recent activity`);setBusy(false);};
 return <article className="rounded border border-border p-3 text-sm" data-testid="sea-exception-card" data-alert-id={a.id}>
  <p className="text-xs font-medium text-muted-foreground">{a.person??'Open role'}{a.projectNames.length?` · ${a.projectNames.join(', ')}`:''} · {a.date?commencingLabel(a.date):commencingLabel(a.weekCommencing)}</p>
  <p className="mt-1">{a.text}</p>
  <p className="mt-1 text-xs text-muted-foreground">Age {age} day{age===1?'':'s'}{state?.assignee?` · Assigned to ${state.assignee}`:''}</p>
  <div className="mt-2 flex flex-wrap gap-1.5">
   {seaAlertFixes(a).map(k=><Button key={k} size="sm" disabled={busy} onClick={()=>fix(k)}>{SEA_FIX_LABEL[k]}</Button>)}
   {a.roleId&&<Button size="sm" variant="outline" asChild><Link to="/talent-search" search={{q:a.text.split(': ')[1]?.split(' is ')[0]?.split(' starts ')[0]??''}}>Open Talent Search</Link></Button>}
   {(a.employeeId||a.engagementIds[0])&&<Button size="sm" variant="outline" onClick={()=>toSchedule(a.employeeId,a.employeeId?undefined:a.engagementIds[0])}>Open in Master Schedule</Button>}
   <DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" variant="ghost">Assign</Button></DropdownMenuTrigger><DropdownMenuContent>{SEA_TEAMMATES.map(n=><DropdownMenuItem key={n} onSelect={()=>run(()=>assignSeaAlert(a,n),`Assigned to ${n}`)}>{n}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
   <DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" variant="ghost">Snooze</Button></DropdownMenuTrigger><DropdownMenuContent>{[1,3,7].map(d=><DropdownMenuItem key={d} onSelect={()=>run(()=>snoozeSeaAlert(a,d),`Snoozed for ${d} day${d>1?'s':''}`)}>{d} day{d>1?'s':''}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
   <Popover><PopoverTrigger asChild><Button size="sm" variant="ghost">Resolve</Button></PopoverTrigger><PopoverContent className="w-72 space-y-2"><label className="text-xs font-medium" htmlFor={`r-${a.id}`}>Reason</label><Input id={`r-${a.id}`} value={reason} onChange={e=>setReason(e.target.value)} placeholder="e.g. Agreed with engagement lead"/><Button size="sm" onClick={()=>run(()=>resolveSeaAlert(a,reason),'Alert resolved')}>Resolve alert</Button></PopoverContent></Popover>
  </div>
 </article>;
}

function RecentActivity(){
 seaImportBatches.useVersion();
 const batches=[...seaImportBatches.all()].sort((a,b)=>b.time-a.time).slice(0,12),now=Date.now();
 return <aside className="min-w-0 space-y-2 xl:col-start-2 xl:row-start-2" aria-label="Recent team activity">
  <h2 className="font-semibold">Recent activity</h2>
  {batches.length?<ul className="divide-y divide-border rounded-md border border-border bg-card">{batches.map(b=><li key={b.id} className="space-y-1 p-3 text-xs">
   <p className="font-medium">{b.name}</p><p className="text-muted-foreground">{b.source??'upload batch'} · {b.user} · {formatDate(new Date(b.time).toISOString(),{dateStyle:'medium',timeStyle:'short'})}</p><p className="text-muted-foreground">{b.plan.changes.length} line{b.plan.changes.length===1?'':'s'} changed</p>
   {b.undone?<p className="text-muted-foreground">Undone</p>:now-b.time<86400000?<Button size="sm" variant="outline" onClick={()=>{try{undoSeaUpload(b.id);toast.success('Undone');}catch(e){toast.error(e instanceof Error?e.message:'Undo failed');}}}><Undo2 className="size-3.5"/>Undo</Button>:<p className="text-muted-foreground">Undo window closed</p>}
  </li>)}</ul>:<p className="rounded-md border border-border p-3 text-xs text-muted-foreground">No uploads, mass updates or saves yet.</p>}
 </aside>;
}
