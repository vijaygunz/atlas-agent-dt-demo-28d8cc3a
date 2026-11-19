import { seaSourceRows } from '@/data/sea-source-store';
import { useEffect, useMemo, useState } from 'react';
import { SummarisePage } from './briefing-controls';
import { SEA_COUNTRIES } from '@/config/regions';
import { useSearch, Link } from '@tanstack/react-router';
import { toast } from 'sonner';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { seaScope, seaOffering } from '@/data/sea-workspace';
import { seaImportedRoles, seaImportedBands } from '@/data/sea-import-store';
import { seaRoleEdits, recruitmentEnabled, saveSeaRole, visibleSeaRole } from '@/data/sea-opportunities';
import { seaSettingsStore } from '@/data/sea-settings';
import { seaBookingEdits } from '@/data/sea-history-store';
import { seaImportBatches } from '@/data/sea-upload-apply';
import { getSeaData } from '@/data/sea-seed';
import { SEA_BOOKING_STATUSES, type SeaBookingStatus } from '@/data/sea-bookings';
import type { SeaRole } from '@/data/sea-role-types';
import { seaEngagementRows, seaAssignCandidates, seaNearbyLevels, assignSeaRole, type SeaAssignCandidate, setSeaWinBand, isHistoryRole, rolesFlaggedForHiring } from '@/data/sea-pipeline';
import { formatDate, formatNumber } from '@/locales/i18n';
import { EmptyState, StatusChip, ExportMenu } from './standards';
import { RoleEditor } from './role-pipeline';
import { RoleChangePanel } from './role-change-panel';
import { SeaScheduleUpload } from './schedule-upload';
import { cn } from '@/lib/utils';

const d=(s:string)=>s?formatDate(s,{day:'numeric',month:'short',year:'2-digit'}):'—';

export function SeaPipeline(){
 const v=[seaSourceRows.useVersion(),seaSettingsStore.useVersion(),seaRoleEdits.useVersion(),seaImportedRoles.useVersion(),seaImportedBands.useVersion(),seaBookingEdits.useVersion(),seaImportBatches.useVersion()].join('.');
 const {seaFilters={}}=useSearch({from:'/sea'}),key=JSON.stringify(seaFilters);
 const scope=useMemo(()=>seaScope(seaFilters),[key,v]);
 const [bands,setBands]=useState<SeaBookingStatus[]>([]),[history,setHistory]=useState(false),[open,setOpen]=useState<Set<string>>(new Set()),[picked,setPicked]=useState<Set<string>>(new Set()),[bulkBand,setBulkBand]=useState<SeaBookingStatus>('Sold'),[assign,setAssign]=useState<SeaRole|null>(null),[edit,setEdit]=useState<SeaRole|null>(null),[change,setChange]=useState<{role:SeaRole;mode:'edit'|'release';replaceWith?:string}|null>(null),[replace,setReplace]=useState<SeaRole|null>(null);
 const all=useMemo(()=>seaEngagementRows(scope.opportunities as never),[scope]);
 const rows=all.filter(r=>!bands.length||bands.includes(r.winBand)).sort((a,b)=>Number(b.soldGap)-Number(a.soldGap)||a.start.localeCompare(b.start));
 const people=useMemo(()=>new Map(getSeaData().practitioners.map(p=>[p.employeeId,p])),[v]);
 const recruitment=recruitmentEnabled();
 const toggle=(set:Set<string>,id:string)=>{const n=new Set(set);if(n.has(id))n.delete(id);else n.add(id);return n;};
 const run=(f:()=>void,msg:string)=>{try{f();toast.success(msg);}catch(e){toast.error(e instanceof Error?e.message:'Action failed');}};
 const person=(id?:string)=>{const p=id?people.get(id):undefined;return p?<Link to="/sea/people/$id" params={{id:p.id}} className="text-primary hover:underline">{p.name} · {p.levelBand} · {seaOffering(p.offeringId)} · {p.homeCountry}</Link>:'';};
 const cols='28px 24px minmax(110px,0.8fr) minmax(200px,1.6fr) 110px 80px 80px 60px 70px 110px';
 return <section className="space-y-4">
  <SummarisePage page="/sea/pipeline" filters={seaFilters} lines={[`${rows.length} projects shown${bands.length?` · ${bands.join(', ')}`:' · all win bands'}.`,`${rows.reduce((s,r)=>s+r.openRoles,0)} open roles across these projects.`,`${rows.filter(r=>r.winBand==='Sold').reduce((s,r)=>s+r.openRoles,0)} open roles on Sold projects.`,`${rows.reduce((s,r)=>s+r.roles,0)} total roles; history ${history?'included':'hidden'}.`,`${Math.round(rows.reduce((s,r)=>s+r.weightedHours,0)*10)/10} h probability-weighted demand.`]}/>
  <div className="grid grid-cols-2 gap-2 lg:grid-cols-5" data-testid="sea-pipeline-bands">{SEA_BOOKING_STATUSES.map(b=>{const r=all.filter(x=>x.winBand===b),openRoles=r.reduce((s,x)=>s+x.openRoles,0);return <button key={b} type="button" aria-pressed={bands.includes(b)} onClick={()=>setBands(bands.includes(b)?bands.filter(x=>x!==b):[...bands,b])} className={cn('rounded-md border bg-card px-3 py-2 text-left hover:bg-accent',bands.includes(b)?'border-primary ring-1 ring-primary':'border-border')}><span className="block text-xs text-muted-foreground">{b}</span><span className="block text-xl font-semibold tabular-nums">{formatNumber(r.length)} <span className="text-xs font-normal">projects</span></span><span className="text-xs">{formatNumber(openRoles)} open roles</span></button>;})}
   <div className="rounded-md border-2 border-sea-over bg-card px-3 py-2"><span className="block text-xs font-medium">Open roles on Sold projects</span><span className="block text-xl font-semibold tabular-nums">{formatNumber(all.filter(r=>r.winBand==='Sold').reduce((s,r)=>s+r.openRoles,0))}</span>{recruitment&&<span className="text-xs">{formatNumber(rolesFlaggedForHiring(scope.opportunities as never))} roles flagged for hiring</span>}</div></div>
  <div className="flex flex-wrap items-center gap-2">
   <span className="text-xs text-muted-foreground">Win band:</span>{SEA_BOOKING_STATUSES.map(b=><button key={b} type="button" onClick={()=>setBands(bands.includes(b)?bands.filter(x=>x!==b):[...bands,b])} aria-pressed={bands.includes(b)} className={cn('rounded-full',!bands.includes(b)&&bands.length>0&&'opacity-50')}><StatusChip status={b}/></button>)}{bands.length>0&&<Button size="sm" variant="ghost" onClick={()=>setBands([])}>Clear</Button>}
   <label className="ml-auto flex items-center gap-2 text-xs"><Switch checked={history} onCheckedChange={setHistory} aria-label="Show history"/>Show history</label><SeaScheduleUpload kind="roles"/><ExportMenu rows={rows.flatMap(r=>r.opportunity.roles.filter(role=>history||!isHistoryRole(role)).map(role=>({r,role})))} filename="atlas-sea-pipeline" columns={[{label:'Code',value:x=>x.r.code},{label:'Project',value:x=>x.r.name},{label:'Win band',value:x=>x.r.winBand},{label:'Role',value:x=>x.role.name},{label:'Level',value:x=>x.role.level},{label:'Status',value:x=>x.role.status},{label:'Start',value:x=>d(x.role.start)},{label:'End',value:x=>d(x.role.end)},{label:'Hours per week',value:x=>x.role.hoursPerWeek}]}/>
  </div>
  {picked.size>0&&<div role="region" aria-label="Change win band" className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-md border border-border bg-card p-2 text-sm shadow"><span>{picked.size} engagement{picked.size>1?'s':''} selected</span><Select value={bulkBand} onValueChange={x=>setBulkBand(x as SeaBookingStatus)}><SelectTrigger className="w-36" aria-label="New win band"><SelectValue/></SelectTrigger><SelectContent>{SEA_BOOKING_STATUSES.map(b=><SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent></Select><Button size="sm" onClick={()=>run(()=>{setSeaWinBand([...picked],bulkBand);setPicked(new Set());},`Win band set to ${bulkBand}`)}>Change win band</Button><Button size="sm" variant="ghost" onClick={()=>setPicked(new Set())}>Cancel</Button></div>}
  {!rows.length?<EmptyState message="No engagements match these filters."/>:<div className="overflow-x-auto"><div className="min-w-[1000px]">
   <div className="grid h-9 items-center gap-2 border-y border-border px-2 text-xs font-medium" style={{gridTemplateColumns:cols}}><Checkbox aria-label="Select all engagements" checked={picked.size===rows.length} onCheckedChange={c=>setPicked(c?new Set(rows.map(r=>r.opportunity.id)):new Set())}/><span/><span>Code</span><span>Engagement</span><span>Win band</span><span>Start</span><span>End</span><span className="text-right">Roles</span><span className="text-right">Open</span><span className="text-right" title="Open-role hours × weeks × win-band probability">Weighted demand</span></div>
   {rows.map(r=>{const expanded=open.has(r.opportunity.id),roles=r.opportunity.roles.filter(x=>history||!isHistoryRole(x));return <div key={r.opportunity.id} className={cn('border-b border-border',r.soldGap&&'border-l-2 border-l-sea-over')} data-engagement={r.code}>
    <div className="grid h-10 items-center gap-2 px-2 text-xs" style={{gridTemplateColumns:cols}}><Checkbox aria-label={`Select ${r.code}`} checked={picked.has(r.opportunity.id)} onCheckedChange={()=>setPicked(toggle(picked,r.opportunity.id))}/><button type="button" aria-label={`${expanded?'Collapse':'Expand'} ${r.code}`} aria-expanded={expanded} onClick={()=>setOpen(toggle(open,r.opportunity.id))}>{expanded?<ChevronDown className="size-4"/>:<ChevronRight className="size-4"/>}</button><span className="font-mono">{r.code}</span><span className="truncate"><span className="font-medium">{r.name}</span> <span className="text-muted-foreground">{r.client}</span></span><StatusChip status={r.winBand}/><span>{d(r.start)}</span><span>{d(r.end)}</span><span className="text-right tabular-nums">{r.roles}</span><span className={cn('text-right tabular-nums',r.soldGap&&'font-semibold text-sea-over')}>{r.openRoles}</span><span className="text-right tabular-nums">{formatNumber(r.weightedHours)} h</span></div>
    {expanded&&<div className="space-y-1 bg-muted/30 p-2">{!roles.length&&<p className="p-2 text-xs text-muted-foreground">No current roles. Turn on Show history to see past roles.</p>}{roles.map(role=>{const safe=visibleSeaRole(role),isOpen=role.status==='open'&&!role.assignedPersonId;return <div key={role.id} className="grid items-center gap-2 rounded border border-border bg-card p-2 text-xs md:grid-cols-[minmax(140px,1fr)_60px_60px_130px_80px_minmax(160px,1.3fr)_90px_minmax(140px,1fr)_auto]" data-role={role.id}>
     <span className="font-medium">{role.name}</span><span>{role.level}</span><span className="tabular-nums">{role.hoursPerWeek} h/wk</span><span>{d(role.start)} – {d(role.end)}</span><Badge variant={isOpen?'destructive':'secondary'} className="w-fit">{role.status}</Badge>
     <span className="truncate">{role.assignedPersonId?person(role.assignedPersonId):role.proposedPersonId?<span className="text-muted-foreground">Proposed: {person(role.proposedPersonId)}</span>:'—'}</span><span>{safe.fulfilmentChannel??'—'}{recruitment&&role.recruitmentStatus?<span className="block text-muted-foreground">{role.recruitmentStatus}</span>:null}</span>
     <Input aria-label={`Remarks for ${role.name}`} defaultValue={role.remarks} className="h-7 text-xs" onBlur={e=>{if(e.target.value!==role.remarks)run(()=>saveSeaRole({...role,remarks:e.target.value}),'Remarks saved');}}/>
     <span className="flex flex-wrap gap-1">{isOpen&&<Button size="sm" className="h-7" onClick={()=>setAssign(role)}>Assign</Button>}{role.status==='ended'?<Button size="sm" variant="ghost" className="h-7" onClick={()=>setEdit(role)}>View</Button>:<Button size="sm" variant="outline" className="h-7" onClick={()=>isOpen?setEdit(role):setChange({role,mode:'edit'})}>Edit</Button>}{!isOpen&&role.status!=='ended'&&role.assignedPersonId&&<><Button size="sm" variant="outline" className="h-7" onClick={()=>setReplace(role)}>Replace person</Button><Button size="sm" variant="outline" className="h-7" onClick={()=>setChange({role,mode:'release'})}>Release</Button></>}</span></div>;})}</div>}
   </div>;})}
  </div></div>}
  <AssignPanel role={assign} onClose={()=>setAssign(null)} onDone={()=>setAssign(null)}/>
  <AssignPanel role={replace} onClose={()=>setReplace(null)} onDone={()=>setReplace(null)} onPick={c=>{const r=replace;setReplace(null);if(r)setChange({role:r,mode:'edit',replaceWith:c.person.employeeId});}}/>
  {change&&<RoleChangePanel key={change.role.id+change.mode+(change.replaceWith??'')} role={change.role} mode={change.mode} replaceWith={change.replaceWith} onClose={()=>setChange(null)}/>}
  {edit&&<RoleEditor key={edit.id} role={edit} onClose={()=>setEdit(null)}/>}
 </section>;
}

function AssignPanel({role,onClose,onDone,onPick}:{role:SeaRole|null;onClose:()=>void;onDone:()=>void;onPick?:(c:SeaAssignCandidate)=>void}){
 return <Sheet open={!!role} onOpenChange={o=>!o&&onClose()}><SheetContent className="w-full overflow-y-auto sm:max-w-lg" onOpenAutoFocus={e=>{e.preventDefault();document.getElementById('sea-assign-search')?.focus();}}>{role&&<AssignBody key={role.id} role={role} onDone={onDone} onPick={onPick}/>}</SheetContent></Sheet>;
}

function AssignBody({role,onDone,onPick}:{role:SeaRole;onDone:()=>void;onPick?:((c:SeaAssignCandidate)=>void)|undefined}){
 const [query,setQuery]=useState(''),[country,setCountry]=useState('all'),[levelMode,setLevelMode]=useState<'near'|'all'>('near'),[enough,setEnough]=useState(false),[active,setActive]=useState(0),[confirm,setConfirm]=useState<SeaAssignCandidate|null>(null),[busy,setBusy]=useState(false);
 const near=useMemo(()=>seaNearbyLevels(role.level),[role.level]);
 const candidates=useMemo(()=>seaAssignCandidates(role,{query,country:country==='all'?undefined:country,levels:levelMode==='near'?near:undefined,enoughOnly:enough}),[role,query,country,levelMode,enough,near]);
 const idx=Math.min(active,Math.max(0,candidates.length-1));
 const assign=(c:SeaAssignCandidate)=>{if(onPick){onPick(c);return;}setBusy(true);try{assignSeaRole(role.id,c.person.employeeId);toast.success(`${c.person.name} booked — undo from Dashboard & Alerts or Data`);onDone();}catch(e){toast.error(e instanceof Error?e.message:'Assign failed');}setBusy(false);setConfirm(null);};
 const onKey=(e:React.KeyboardEvent)=>{if(confirm)return;if(e.key==='ArrowDown'){e.preventDefault();setActive(Math.min(idx+1,candidates.length-1));}else if(e.key==='ArrowUp'){e.preventDefault();setActive(Math.max(idx-1,0));}else if(e.key==='Enter'&&candidates[idx]){e.preventDefault();setConfirm(candidates[idx]!);}};
 useEffect(()=>{document.getElementById(`sea-cand-${idx}`)?.scrollIntoView({block:'nearest'});},[idx]);
 return <>
  <SheetHeader><SheetTitle>{onPick?'Replace person':'Assign'}: {role.name}</SheetTitle><SheetDescription>{role.level} · {role.hoursPerWeek} h/wk · {d(role.start)} – {d(role.end)}. Ranked by level, then skills, then free hours in the role's weeks.</SheetDescription></SheetHeader>
  <div className="mt-3 space-y-2" onKeyDown={onKey}>
   <Input id="sea-assign-search" value={query} onChange={e=>{setQuery(e.target.value);setActive(0);}} placeholder="Search by name or employee ID" aria-label="Search by name or employee ID" role="combobox" aria-expanded aria-controls="sea-assign-list" aria-activedescendant={candidates.length?`sea-cand-${idx}`:undefined}/>
   <div className="flex flex-wrap items-center gap-2 text-xs">
    <Select value={country} onValueChange={v=>{setCountry(v);setActive(0);}}><SelectTrigger className="h-8 w-36" aria-label="Country"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All countries</SelectItem>{SEA_COUNTRIES.map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
    <Select value={levelMode} onValueChange={v=>{setLevelMode(v as 'near'|'all');setActive(0);}}><SelectTrigger className="h-8 w-48" aria-label="Level"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="near">{near.join(', ')}</SelectItem><SelectItem value="all">All levels</SelectItem></SelectContent></Select>
    <label className="flex items-center gap-1.5"><Switch checked={enough} onCheckedChange={v=>{setEnough(v);setActive(0);}} aria-label="Enough free hours only"/>Enough free hours only</label>
   </div>
   {query&&<p className="text-xs text-muted-foreground">Searching all SEA people{country!=='all'?` in ${country}`:''}; the level filter is ignored while searching.</p>}
   {confirm&&<div role="alertdialog" aria-label="Confirm assignment" className="rounded border border-primary bg-muted p-2 text-xs"><p>Assign <b>{confirm.person.name}</b> ({confirm.person.employeeId}) to {role.name}?{confirm.reasons.length?` Note: ${confirm.reasons.join('; ')}.`:''}</p><div className="mt-2 flex gap-2"><Button size="sm" autoFocus disabled={busy} onClick={()=>assign(confirm)}>{onPick?'Choose this person':'Confirm assign'}</Button><Button size="sm" variant="outline" onClick={()=>{setConfirm(null);document.getElementById('sea-assign-search')?.focus();}}>Cancel</Button></div></div>}
   <ul id="sea-assign-list" role="listbox" className="divide-y divide-border rounded border border-border text-xs" aria-label="Candidates">{candidates.map((c,n)=>{const ready=c.freeHours>=c.neededHours;return <li key={c.person.id} id={`sea-cand-${n}`} role="option" aria-selected={n===idx} onMouseEnter={()=>setActive(n)} className={cn('flex items-start justify-between gap-2 p-2',n===idx&&'bg-accent')}><div className="min-w-0"><p className="font-medium"><Link to="/sea/people/$id" params={{id:c.person.id}} className="text-primary hover:underline">{c.person.name}</Link> <span className="font-normal text-muted-foreground">{c.person.employeeId}</span></p><p className="text-muted-foreground">{c.person.levelBand}{c.levelMatch?' (level match)':''} · {c.person.homeCountry} · {seaOffering(c.person.offeringId)}</p><p>Match {c.score}% (skills and level) · {c.skillsMatched.slice(0,3).join(', ')||'—'}</p><p className={ready?'':'text-sea-over'}>{formatNumber(c.freeHours)} h free of {formatNumber(c.neededHours)} h needed over {c.weeks} wk</p>{c.reasons.length>0&&<p className="mt-0.5 text-sea-over">{c.reasons.join(' · ')}</p>}</div>
   <Button size="sm" tabIndex={-1} disabled={busy} variant={ready&&!c.reasons.length?'default':'outline'} onClick={()=>{setActive(n);setConfirm(c);}}>Assign</Button></li>;})}{!candidates.length&&<li className="p-3 text-muted-foreground">{query?`No SEA person matches "${query}".`:'No candidates match these filters.'}</li>}</ul>
   <p className="text-[11px] text-muted-foreground">↑ ↓ to move · Enter to assign (asks to confirm)</p>
  </div>
 </>;
}
