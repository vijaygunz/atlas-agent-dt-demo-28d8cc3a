import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { getSeaData } from '@/data/sea-seed';
import { getSeaSettings } from '@/data/sea-settings';
import { SEA_LEVELS } from '@/data/sea-levels';
import { SEA_BOOKING_STATUSES, type SeaBookingStatus } from '@/data/sea-bookings';
import type { SeaRole } from '@/data/sea-role-types';
import { planSeaRoleEdit, planSeaRoleRelease, planSeaRoleReplace, applySeaRoleChange, undoSeaRoleChange } from '@/data/sea-role-change';

const who=(id?:string)=>{const p=id?getSeaData().practitioners.find(p=>p.employeeId===id):undefined;return p?`${p.name} · ${p.employeeId}`:'—';};

export function RoleChangePanel({role,mode,replaceWith,onClose}:{role:SeaRole;mode:'edit'|'release';replaceWith?:string|undefined;onClose:()=>void}){
 const [draft,setDraft]=useState<SeaRole>(()=>({...role,assignedPersonId:replaceWith??role.assignedPersonId,bookingStatus:role.bookingStatus??'Sold',activityType:role.activityType??'Billable'}));
 const [releaseDate,setReleaseDate]=useState(()=>new Date().toISOString().slice(0,10));
 const patch=(v:Partial<SeaRole>)=>setDraft(d=>({...d,...v}));
 const result=useMemo(()=>{try{return {change:mode==='release'?planSeaRoleRelease(role,releaseDate):replaceWith&&draft.assignedPersonId===replaceWith&&JSON.stringify({...draft,assignedPersonId:role.assignedPersonId})===JSON.stringify({...role,bookingStatus:draft.bookingStatus,activityType:draft.activityType})?planSeaRoleReplace(role,replaceWith):planSeaRoleEdit(role,draft)};}catch(e){return {error:e instanceof Error?e.message:'Check the role.'};}},[draft,releaseDate,mode,role,replaceWith]);
 const change='change' in result?result.change:null,issues=change?.plan.issues??[];
 const save=()=>{if(!change)return;try{const batch=applySeaRoleChange(change);toast.success(mode==='release'?'Role released and reopened':replaceWith?'Person replaced from this week':'Role and booking updated',batch?{action:{label:'Undo',onClick:()=>{try{undoSeaRoleChange(batch.id);toast.success('Change undone');}catch(e){toast.error(e instanceof Error?e.message:'Undo failed');}}}}:undefined);onClose();}catch(e){toast.error(e instanceof Error?e.message:'Save failed');}};
 const title=mode==='release'?'Release':replaceWith?'Replace person':'Edit role';
 return <Sheet open onOpenChange={o=>!o&&onClose()}><SheetContent className="w-full overflow-y-auto sm:max-w-lg">
  <SheetHeader><SheetTitle>{title}: {role.name}</SheetTitle><SheetDescription>{role.status} · {who(role.assignedPersonId)}. Changes apply from the current week; past weeks stay as booked. Undo is available for 24 hours.</SheetDescription></SheetHeader>
  <div className="mt-4 space-y-3 text-xs">
   {mode==='release'?<label className="block space-y-1">Release from<Input type="date" aria-label="Release from" value={releaseDate} min={role.start} max={role.end} onChange={e=>setReleaseDate(e.target.value)}/><span className="text-muted-foreground">The booking ends before this date's week and the role reopens from this date.</span></label>:<>
    <p className="space-y-1"><span className="block">Assigned person</span><span className="font-medium">{who(draft.assignedPersonId)}</span>{replaceWith&&<span className="block text-muted-foreground">Replacing {who(role.assignedPersonId)}, who keeps past weeks.</span>}</p>
    <div className="grid grid-cols-2 gap-3">
     <label className="space-y-1">Hours per week<Input type="number" min={0} step="0.5" aria-label="Hours per week" value={draft.hoursPerWeek} onChange={e=>patch({hoursPerWeek:Number(e.target.value)})}/></label>
     <label className="space-y-1">Level<Select value={draft.level} onValueChange={level=>patch({level})}><SelectTrigger aria-label="Level"><SelectValue/></SelectTrigger><SelectContent>{SEA_LEVELS.map(l=><SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent></Select></label>
     <label className="space-y-1">Start date<Input type="date" aria-label="Start date" value={draft.start} onChange={e=>patch({start:e.target.value})}/></label>
     <label className="space-y-1">End date<Input type="date" aria-label="End date" value={draft.end} onChange={e=>patch({end:e.target.value})}/></label>
     <label className="space-y-1">Booking status<Select value={draft.bookingStatus??"Sold"} onValueChange={v=>patch({bookingStatus:v as SeaBookingStatus})}><SelectTrigger aria-label="Booking status"><SelectValue/></SelectTrigger><SelectContent>{SEA_BOOKING_STATUSES.map(b=><SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent></Select></label>
     <label className="space-y-1">Activity type<Select value={draft.activityType??"Billable"} onValueChange={activityType=>patch({activityType})}><SelectTrigger aria-label="Activity type"><SelectValue/></SelectTrigger><SelectContent>{getSeaSettings().activityTypes.map(a=><SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent></Select></label>
    </div>
    <label className="block space-y-1">Remarks<Textarea aria-label="Remarks" value={draft.remarks} onChange={e=>patch({remarks:e.target.value})}/></label>
   </>}
   {'error' in result&&<p role="alert" className="rounded border border-destructive p-2 text-destructive">{result.error}</p>}
   {change&&<div role="status" className="rounded border border-border p-2"><p className="font-medium">{change.drafts.length} booking line{change.drafts.length===1?'':'s'} change{change.drafts.length===1?'s':''} in Master Schedule</p>{issues.length?<ul className="mt-1 list-disc space-y-0.5 pl-4">{issues.slice(0,8).map((i,n)=><li key={n} className={i.severity==='Error'?'text-destructive':'text-sea-over'}>{i.severity}: {i.fix}</li>)}{issues.length>8&&<li>{issues.length-8} more</li>}</ul>:<p className="text-muted-foreground">No warnings.</p>}</div>}
   <div className="flex gap-2"><Button size="sm" disabled={!change||issues.some(i=>i.severity==='Error')} onClick={save}>{mode==='release'?'Release':'Save changes'}</Button><Button size="sm" variant="outline" onClick={onClose}>Cancel</Button></div>
  </div>
 </SheetContent></Sheet>;
}
