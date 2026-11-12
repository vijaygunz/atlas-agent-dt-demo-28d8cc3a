/** Edits, replacements and releases of filled/started SEA roles. Booking changes reuse the Master Schedule plan (warnings, history, 24h undo); the role overlay is saved alongside and restored on undo. */
import { getSeaData } from './sea-seed';
import { getSeaOpportunities, saveSeaRole } from './sea-opportunities';
import { startOfWeek } from './calendar';
import { gridEditPlan, refreshGridDates, dateShift, type GridDraft } from './sea-grid-edit';
import { applySeaUpload, undoSeaUpload, seaImportBatches, type UploadPlan } from './sea-upload-apply';
import { getRegionProfile } from '@/config/regions';
import type { SeaBooking } from './sea-bookings';
import type { SeaRole } from './sea-role-types';
import { createLocalStore } from './local-store';

const monday=(d:string|Date)=>startOfWeek(new Date(d)).toISOString().slice(0,10);
const roleWeeks=(start:string,end:string)=>{const out:string[]=[];for(let w=monday(start);w<=monday(end);w=dateShift(w,1))out.push(w);return out;};

/** Bookings that carry this role: created by Assign, or the assigned person's lines on the role's engagement. */
export function seaRoleBookings(role:SeaRole):SeaBooking[]{
 const all=getSeaData().allocations,tagged=all.filter(b=>b.id.startsWith(`SEA-BK-ROLE-${role.id}-`));
 if(tagged.length)return tagged;
 return role.assignedPersonId?all.filter(b=>b.engagementId===role.engagementId&&b.practitionerId===role.assignedPersonId):[];
}
function newBooking(role:SeaRole,employeeId:string,asOf:Date):SeaBooking{
 const data=getSeaData(),e=data.engagements.find(x=>x.id===role.engagementId),p=data.practitioners.find(x=>x.employeeId===employeeId);if(!e||!p)throw Error('Person or engagement not found.');
 const status=role.bookingStatus??getSeaOpportunities().find(o=>o.id===role.opportunityId)?.winBand??'Sold';
 return {id:`SEA-BK-ROLE-${role.id}-${Date.now()}-${employeeId}`,region:'SEA',engagementCode:e.engagementCode??e.id,role:role.name,activityType:role.activityType??'Billable',bookingStatus:status,hoursByWeek:{},remarks:`Assigned from ${role.name}`,practitionerId:employeeId,engagementId:e.id,startWeek:0,endWeek:0,percent:role.hoursPerWeek/(p.contractedFte*getRegionProfile('SEA').standardWeekHours)*100,status:status==='Sold'?'confirmed':'soft-hold',hours:0,hoursPerWeek:role.hoursPerWeek,billRate:160,costRate:85,workstreamCode:e.workstreams?.[0]?.code??'',crossBorder:p.homeCountry!==e.country,chips:[]} as unknown as SeaBooking;
}
/** Rewrites weeks from `from` onward to the role's dates and hours; earlier weeks are left as they are. */
function reshape(b:SeaBooking,role:SeaRole,from:string,asOf:Date){
 const next=structuredClone(b);
 for(const w of Object.keys(next.hoursByWeek))if(w>=from)delete next.hoursByWeek[w];
 for(const d of Object.keys(next.hoursByDay??{}))if(d>=from)delete next.hoursByDay?.[d];
 for(const w of roleWeeks(role.start,role.end))if(w>=from)next.hoursByWeek[w]=role.hoursPerWeek;
 if(role.bookingStatus){next.bookingStatus=role.bookingStatus;(next as {status:string}).status=role.bookingStatus==='Sold'?'confirmed':'soft-hold';}
 if(role.activityType)next.activityType=role.activityType;
 return refreshGridDates(next,asOf);
}
export interface SeaRoleChange {kind:'edit'|'replace'|'release';before:SeaRole;after:SeaRole;drafts:GridDraft[];plan:UploadPlan}
function finish(kind:SeaRoleChange['kind'],before:SeaRole,after:SeaRole,drafts:GridDraft[],asOf:Date):SeaRoleChange{
 const changed=drafts.filter(d=>JSON.stringify(d.before)!==JSON.stringify(d.after));return {kind,before,after,drafts:changed,plan:gridEditPlan(changed,asOf)};
}
/** Edit hours, dates, status, activity, level, remarks or person. Changes apply from the current week; past weeks stay. */
export function planSeaRoleEdit(before:SeaRole,after:SeaRole,asOf=new Date()):SeaRoleChange{
 if(before.status==='ended')throw Error('Ended roles are read-only history.');
 if(after.assignedPersonId!==before.assignedPersonId&&after.assignedPersonId&&before.assignedPersonId)return planSeaRoleReplace(before,after.assignedPersonId,asOf,after);
 const from=monday(asOf),current=seaRoleBookings(before);
 if(!after.assignedPersonId)return finish('edit',before,after,[],asOf);
 const lines=current.length?current:[newBooking(after,after.assignedPersonId,asOf)];
 return finish('edit',before,after,lines.map(b=>({id:b.id,before:current.includes(b)?b:null,after:reshape(b,after,from,asOf)})),asOf);
}
/** Remaining weeks (from the current week) move to the new person; past weeks stay with the original person. */
export function planSeaRoleReplace(before:SeaRole,employeeId:string,asOf=new Date(),edited?:SeaRole):SeaRoleChange{
 if(before.status==='ended')throw Error('Ended roles are read-only history.');
 if(employeeId===before.assignedPersonId)throw Error('Choose a different person.');
 const from=monday(asOf),after={...(edited??before),assignedPersonId:employeeId,proposedPersonId:undefined},drafts:GridDraft[]=[];
 for(const b of seaRoleBookings(before)){const kept=structuredClone(b);for(const w of Object.keys(kept.hoursByWeek))if(w>=from)delete kept.hoursByWeek[w];for(const d of Object.keys(kept.hoursByDay??{}))if(d>=from)delete kept.hoursByDay?.[d];drafts.push({id:b.id,before:b,after:Object.keys(kept.hoursByWeek).length?refreshGridDates(kept,asOf):null});}
 const fresh=reshape(newBooking(after,employeeId,asOf),after,from,asOf);if(Object.keys(fresh.hoursByWeek).length)drafts.push({id:fresh.id,before:null,after:fresh});
 return finish('replace',before,after,drafts,asOf);
}
/** Ends the booking from `date` (that week onward is removed) and reopens the role from that date. */
export function planSeaRoleRelease(before:SeaRole,date:string,asOf=new Date()):SeaRoleChange{
 if(before.status==='ended')throw Error('Ended roles are read-only history.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Choose a release date.');
 if(date>before.end)throw Error('Release on or before the role ends.');
 const from=monday(date),drafts:GridDraft[]=[];
 for(const b of seaRoleBookings(before)){const kept=structuredClone(b);for(const w of Object.keys(kept.hoursByWeek))if(w>=from)delete kept.hoursByWeek[w];for(const d of Object.keys(kept.hoursByDay??{}))if(d>=date)delete kept.hoursByDay?.[d];drafts.push({id:b.id,before:b,after:Object.keys(kept.hoursByWeek).length?refreshGridDates(kept,asOf):null});}
 const after:SeaRole={...before,status:'open',assignedPersonId:undefined,proposedPersonId:undefined,start:date<before.start?before.start:date};
 return finish('release',before,after,drafts,asOf);
}
const roleUndo=createLocalStore<{id:string;before:SeaRole}>('atlas-sea-role-change-undo');
const labels={edit:'Role edited',replace:'Person replaced',release:'Role released'};
export function applySeaRoleChange(c:SeaRoleChange){
 const name=`${labels[c.kind]} · ${c.before.name}`;
 const batch=c.drafts.length?applySeaUpload(c.plan,name,0,'grid edit'):null;
 try{saveSeaRole(c.after);}catch(e){if(batch)undoSeaUpload(batch.id);throw e;}
 if(batch)roleUndo.set([...roleUndo.all().filter(x=>x.id!==batch.id),{id:batch.id,before:c.before}]);
 return batch;
}
/** Undoes the booking batch (24h, conflict-checked) and restores the role as it was. */
export function undoSeaRoleChange(batchId:string,now=Date.now()){
 const rec=roleUndo.all().find(x=>x.id===batchId);undoSeaUpload(batchId,now);
 if(rec){saveSeaRole(rec.before);roleUndo.set(roleUndo.all().filter(x=>x.id!==batchId));}
}
export const seaRoleChangeBatches=()=>seaImportBatches.all();
