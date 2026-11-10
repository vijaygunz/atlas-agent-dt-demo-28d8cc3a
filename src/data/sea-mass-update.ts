import { getSeaData } from './sea-seed';
import { getSeaOpportunities } from './sea-opportunities';
import { seaOffering, type SeaFilters } from './sea-workspace';
import { gridEditPlan, stageGridAction, stageGridCells, dateShift, type GridDraft, validGridHours } from './sea-grid-edit';
import { SEA_BOOKING_STATUSES, seaBookingWeekHours, type SeaBooking, type SeaBookingStatus } from './sea-bookings';
import { getSeaSettings } from './sea-settings';
import { applySeaUpload, type UploadPlan } from './sea-upload-apply';
import { auditEvents } from './seed';
import { getPersona } from './session';
import { startOfWeek, commencingLabel } from './calendar';
import type { SeaRole } from './sea-role-types';

export interface MassRule {kind:'schedule'|'roles';filters:SeaFilters;from:string;to:string}
export type MassAction='shift'|'hours'|'scale'|'status'|'activity'|'end'|'engagement';
export interface MassMatch {id:string;personId:string;person:string;before:SeaBooking|SeaRole;weeks:string[]}
const matches=(values:string[]|undefined,value:string)=>!values?.length||values.includes(value);
const isBooking=(r:SeaBooking|SeaRole):r is SeaBooking=>'hoursByWeek' in r;
export function matchMassRule(rule:MassRule):MassMatch[]{
 const d=getSeaData(),people=new Map(d.practitioners.map(p=>[p.id,p])),projects=new Map(d.engagements.map(e=>[e.id,e])),f=rule.filters;
 if(rule.from&&rule.to&&rule.from>rule.to)throw Error('Choose an end week on or after the start week.');
 const out:MassMatch[]=[];
 const add=(r:SeaBooking|SeaRole,band:string,offering:string)=>{
  const personId=isBooking(r)?r.practitionerId:r.assignedPersonId??r.proposedPersonId??'',p=people.get(personId),e=projects.get(r.engagementId);
  const weeks=isBooking(r)?[...new Set([...Object.keys(r.hoursByWeek),...Object.keys(r.hoursByDay??{}).map(d=>startOfWeek(new Date(d)).toISOString().slice(0,10))])].filter(w=>(!rule.from||w>=rule.from)&&(!rule.to||w<=rule.to)).sort():[];
  if(!matches(f.engagement,r.engagementId)||!matches(f.country,p?.homeCountry??e?.country??'')||!matches(f.level,p?.levelBand??(!isBooking(r)?r.level:''))||!matches(f.offering,p?.offeringId??offering)||!matches(f.employee,personId)||!matches(f.bookingStatus,band)||!matches(f.activityType,isBooking(r)?r.activityType:r.activityType??'Billable'))return;
  if(isBooking(r)?!weeks.length:(r.status==='ended'||(rule.from&&r.end<rule.from)||(rule.to&&r.start>dateShift(rule.to,1))))return;
  out.push({id:r.id,personId:personId||`role:${r.id}`,person:p?.name??`Unassigned · ${!isBooking(r)?r.name:r.role}`,before:r,weeks});
 };
 if(rule.kind==='schedule')for(const b of d.allocations)add(b,b.bookingStatus,'');
 else for(const o of getSeaOpportunities())for(const r of o.roles)add(r,r.bookingStatus??o.winBand,o.requiredRoles[0]?.offeringId??'');
 return out;
}
export function massRuleText(rule:MassRule,action:MassAction,value:string,excluded:string[]=[]){
 const d=getSeaData(),labels:Record<string,string>={engagement:'engagement',country:'country',level:'level',offering:'offering',employee:'person',bookingStatus:'booking status',activityType:'activity'};
 const conditions=Object.entries(rule.filters).filter(([,v])=>v?.length).map(([k,v])=>`${labels[k]} ${v?.map(id=>k==='engagement'?d.engagements.find(e=>e.id===id)?.engagementCode??id:k==='offering'?seaOffering(id):k==='employee'?d.practitioners.find(p=>p.id===id)?.name??id:id).join(' or ')}`);
 const actions:Record<MassAction,string>={shift:`shift by ${value} weeks`,hours:`set hours to ${value} h/week`,scale:`scale hours to ${value}%`,status:`change booking status to ${value}`,activity:`change activity to ${value}`,end:`end on ${value?new Date(value).toLocaleDateString('en-GB'):''}`,engagement:`move to ${d.engagements.find(e=>e.id===value)?.engagementCode??'another engagement'}`};
 return `For ${rule.kind==='schedule'?'bookings':'roles'}${conditions.length?' matching '+conditions.join(' and '):' across SEA'}${rule.from?' from '+commencingLabel(rule.from):''}${rule.to?' to '+commencingLabel(rule.to):''}, ${actions[action]}${excluded.length?`; exclude ${excluded.length} people / unassigned roles`:''}.`;
}
export function planMassUpdate(rule:MassRule,action:MassAction,value:string,excluded:string[]=[],asOf=new Date()):UploadPlan{
 const selected=matchMassRule(rule).filter(m=>!excluded.includes(m.personId));
 if(action==='scale'&&(!Number.isFinite(Number(value))||!value.trim()||Number(value)<0))throw Error('Enter a non-negative percentage.');
 if(action==='hours')validGridHours(value);
 if(action==='status'&&!(SEA_BOOKING_STATUSES as readonly string[]).includes(value))throw Error('Choose a booking status.');
 if(action==='activity'&&!getSeaSettings().activityTypes.includes(value))throw Error('Choose an activity type.');
 if(action==='shift'&&(!Number.isInteger(Number(value))||!value.trim()||Math.abs(Number(value))>520))throw Error('Enter a whole number of weeks, within 520.');
 const target=getSeaData().engagements.find(e=>e.id===value);
 if(action==='engagement'&&!target)throw Error('Choose an engagement.');
 if(action==='end'&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value))throw Error('Choose a valid end date.');
 if(rule.kind==='schedule'){
  let drafts:GridDraft[]=[];
  for(const m of selected){if(!isBooking(m.before))continue;const b=m.before;
   if(action==='scale')for(const week of m.weeks){const offset=Math.round((Date.parse(week)-startOfWeek(asOf).getTime())/604800000),hours=seaBookingWeekHours(b,offset,asOf)*Number(value)/100;drafts=stageGridCells(drafts,[{booking:b,week}],String(Math.round(hours*2)/2),asOf);}
   else drafts=stageGridAction(drafts,[b],action,value,m.weeks,asOf);
  }
  return gridEditPlan(drafts,asOf);
 }
 const plan:UploadPlan={kind:'roles',changes:[],issues:[],rows:0,skipped:0,weeks:[],preview:[],bands:[],people:new Set(selected.map(m=>m.personId)).size,added:0,removed:0,engagements:0};
 for(const m of selected){if(isBooking(m.before))continue;const before=m.before,after=structuredClone(before);
  if(action==='hours')after.hoursPerWeek=Number(value);
  if(action==='scale')after.hoursPerWeek=Math.round(before.hoursPerWeek*Number(value)/100*2)/2;
  if(action==='status')after.bookingStatus=value as SeaBookingStatus;
  if(action==='activity')after.activityType=value;
  if(action==='shift'){after.start=dateShift(before.start,Number(value));after.end=dateShift(before.end,Number(value));}
  if(action==='end'){if(value<before.start)throw Error('End on or after each role starts.');after.end=value;}
  if(action==='engagement'&&target){after.engagementId=target.id;after.opportunityId=target.opportunityCode??'';if(!getSeaOpportunities().some(o=>o.id===after.opportunityId))throw Error('The destination needs an opportunity for this role.');}
  if(JSON.stringify(before)!==JSON.stringify(after))plan.changes.push({id:before.id,before,after});
 }
 plan.rows=plan.changes.length;plan.engagements=new Set(plan.changes.flatMap(c=>[c.before?.engagementId,c.after?.engagementId])).size;return plan;
}
export function applyMassUpdate(plan:UploadPlan,ruleText:string,elapsed:number){
 if(!plan.changes.length)throw Error('No changes to apply.');
 const batch=applySeaUpload(plan,`Mass update · ${ruleText}`,elapsed,'mass update');
 auditEvents.push({id:crypto.randomUUID(),timestamp:new Date().toISOString(),agent:getPersona()?.name??'SEA Scheduler',action:'SEA Mass update',dataAccessed:[plan.kind==='schedule'?'sea.bookings':'sea.roles'],outcome:`${ruleText} ${plan.changes.length} lines applied; batch ${batch.id}.`,humanOverride:false});
 return batch;
}