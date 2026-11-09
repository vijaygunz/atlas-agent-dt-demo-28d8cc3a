import { engagements } from './seed';
import { getOpenRoles } from './em';
import { dateAfter, daysBetween, type TimelineBar } from './scheduling-timeline';
import { snapshot, savedBookingEdits, newEditId, type BookingEdit, type BookingSnapshot } from './scheduling-edits';
import { weekAt } from './calendar';
import type { Engagement, Grade, Practitioner } from './types';
import type { ResourceRequest } from './request';
import { getGlobalFilters } from './rm-global-filters';
import { getSkillGroups } from './skill-taxonomy';
import { importedTargets, importedRoles, pricingRoleLabel } from './pricing-demand';

export interface ClientBooking { person: Practitioner; bar: TimelineBar; snapshot: BookingSnapshot }
export interface ClientRole { id: string; engagement: Engagement; grade: Grade; skills: string[]; start: string; end: string; percent: number; bookings: ClientBooking[]; explicit: boolean; name?:string; weekly?:{date:string;hours:number}[] }
export interface StaffingGap { start: string; end: string }
export interface ClientEngagement { engagement: Engagement; roles: ClientRole[] }
export function staffingGaps(role: ClientRole, start=role.start, end=role.end): StaffingGap[] {
 const gaps:StaffingGap[]=[];let current:StaffingGap|undefined;
 for(let day=start>role.start?start:role.start;day<=end&&day<=role.end;day=dateAfter(day,1)){
  if(role.weekly&&!role.weekly.some(w=>w.hours>0&&w.date<=day&&dateAfter(w.date,6)>=day)){current=undefined;continue;}
  const staffed=role.bookings.some(b=>b.bar.start<=day&&b.bar.end>=day&&(b.bar.consumesCapacity||['soft','confirmed'].includes(b.bar.kind)));
  if(!staffed){if(current)current.end=day;else{current={start:day,end:day};gaps.push(current);}}else current=undefined;
 }
 return gaps;
}
/** Presentation over existing role plans and projected people bars; unlinked bookings stay explicitly unlinked. */
export function clientSchedule(people:readonly {p:Practitioner;bars:TimelineBar[]}[], edits:readonly BookingEdit[],start:string,end:string,anchor:Date):ClientEngagement[]{
 if(!people.length)return [];
 const countries=new Set(people.map(r=>r.p.country));const capabilities=new Set(people.map(r=>r.p.capability));
 const filters=getGlobalFilters();
 const bookings=people.flatMap(r=>r.bars.filter(b=>b.consumesCapacity||['confirmed','soft'].includes(b.kind)||b.pendingApproval).flatMap(bar=>{
  const pending=savedBookingEdits.all().find(e=>`pending-${e.id}`===bar.id);
  const s=edits.find(e=>e.after?.bar.id===bar.id)?.after??pending?.after??snapshot(r.p.id,bar);
  return s?.engagementId?[{person:r.p,bar,snapshot:s}]:[];
 }));
 const targets=[...engagements,...importedTargets().filter(e=>!engagements.some(s=>s.id===e.id))];
 return targets.filter(e=>countries.has(e.country)&&(!filters.engagementCode?.length||filters.engagementCode.includes(e.engagementCode??''))&&(!filters.opportunityCode?.length||filters.opportunityCode.includes(e.opportunityCode??''))&&(capabilities.has(e.capability)||bookings.some(b=>b.snapshot.engagementId===e.id))).flatMap(engagement=>{
  const own=bookings.filter(b=>b.snapshot.engagementId===engagement.id);
  const roles:ClientRole[]=getOpenRoles(engagement).map(r=>({id:r.id,engagement,grade:r.grade,skills:[r.skill],start:weekAt(r.startWeek,anchor).startDate,end:dateAfter(weekAt(r.endWeek,anchor).startDate,6),percent:r.percent,bookings:own.filter(b=>b.snapshot.roleId===r.id),explicit:true}));
  roles.push(...importedRoles(engagement.id,anchor).map(r=>({id:r.id,engagement,grade:r.grade,name:pricingRoleLabel(r.role,r.workstream),skills:r.skills,start:r.weekly[0]?.date??start,end:dateAfter(r.weekly[r.weekly.length-1]?.date??end,6),percent:r.percent,weekly:r.weekly,bookings:own.filter(b=>b.snapshot.roleId===r.id),explicit:true})));
  own.filter(b=>!roles.some(r=>r.id===b.snapshot.roleId)).forEach(b=>{roles.push({id:b.snapshot.roleId??`unlinked-${b.bar.id}`,engagement,grade:b.person.grade,...(b.bar.kind==='pursuit'?{name:'Bid support'}:{}),skills:[],start:b.bar.start,end:b.bar.end,percent:b.bar.percent??100,bookings:[b],explicit:false});});
  const visible=roles.filter(r=>r.start<=end&&r.end>=start&&(!filters.levelBand?.length||filters.levelBand.includes(r.grade))&&(!filters.skill?.length||!r.explicit||filters.skill.some(s=>r.skills.includes(s)))&&(!filters.skillGroup?.length||!r.explicit||getSkillGroups().some(g=>filters.skillGroup?.includes(g.id)&&g.skills.some(s=>r.skills.includes(s)))));return visible.length?[{engagement,roles:visible}]:[];
 }).sort((a,b)=>a.engagement.client.localeCompare(b.engagement.client)||a.engagement.name.localeCompare(b.engagement.name));
}
export function roleRequest(role:ClientRole,gap:StaffingGap,anchor:Date):ResourceRequest{
 const monday=weekAt(0,anchor).startDate;
 return {id:`client-${role.id}`,title:role.engagement.name,client:role.engagement.client,capability:role.engagement.capability,grade:role.grade,skills:role.skills,clearance:role.engagement.clientConstraints.clearance,onsiteDays:role.engagement.clientConstraints.onsiteDays,startWeek:Math.floor(daysBetween(monday,gap.start)/7),endWeek:Math.floor(daysBetween(monday,gap.end)/7),effortPct:role.percent,effortProfile:'Steady',requestedBy:'Resource Manager',createdAt:0,source:'Structured'};
}
export function candidateBooking(role:ClientRole,gap:StaffingGap,p:Practitioner):BookingEdit{
 const id=newEditId();return {id,before:null,after:{personId:p.id,engagementId:role.engagement.id,roleId:role.id,bar:{id:`booking-${id}`,kind:'soft',title:role.engagement.name,start:gap.start,end:gap.end,percent:role.percent,lane:0}},reason:'Candidate shortlisted for client role'};
}