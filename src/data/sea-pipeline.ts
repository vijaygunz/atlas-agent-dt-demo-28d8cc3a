import { SEA_LEVELS, seaLevel } from './sea-levels';
/** SEA Pipeline & Role fill: engagement rows over SEA opportunities, Role Fill matchScore shown in hours, and one-click assignment. */
import { getRegionProfile } from '@/config/regions';
import { startOfWeek, weekAt } from './calendar';
import { matchScore } from './role-fill';
import { getSeaData, type SeaPractitioner } from './sea-seed';
import { getSeaOpportunities, saveSeaRole } from './sea-opportunities';
import { seaImportedBands } from './sea-import-store';
import { seaWeeklyCapacity, SEA_BOOKING_STATUSES, type SeaBooking, type SeaBookingStatus } from './sea-bookings';
import { refreshGridDates, gridEditPlan } from './sea-grid-edit';
import { applySeaUpload, undoSeaUpload } from './sea-upload-apply';
import { getPersona } from './session';
import { auditEvents } from './seed';
import type { SeaRole, SeaOpportunity } from './sea-role-types';
import type { OpenDemandRow } from './resource-manager';

const CURRENT:SeaRole['status'][]=['open','filled'];
export const isHistoryRole=(r:SeaRole,today=new Date().toISOString().slice(0,10))=>!CURRENT.includes(r.status)||r.end<today;
/** Weighted demand = open-role hours per week × role weeks × win-band probability. */
export function roleWeeks(r:Pick<SeaRole,'start'|'end'>){const s=startOfWeek(new Date(r.start)).getTime(),e=startOfWeek(new Date(r.end)).getTime();return Math.max(1,Math.round((e-s)/604800000)+1);}
export function seaEngagementRows(opps:SeaOpportunity[]&{probabilityPct?:number}[]){
 const eng=new Map(getSeaData().engagements.map(e=>[e.opportunityCode,e]));
 return opps.map(o=>{const e=eng.get(o.id),open=o.roles.filter(r=>r.status==='open'&&!r.assignedPersonId),p=(getRegionProfile('SEA').winBands[o.winBand]??0)/100;
  const starts=o.roles.map(r=>r.start).sort(),ends=o.roles.map(r=>r.end).sort();
  return {opportunity:o,engagementId:e?.id??o.roles[0]?.engagementId??'',code:e?.engagementCode??o.id,name:e?.name??o.name,client:o.client,winBand:o.winBand,start:e?.startDate??starts[0]??'',end:e?.endDate??ends.at(-1)??'',roles:o.roles.length,openRoles:open.length,weightedHours:Math.round(open.reduce((s,r)=>s+r.hoursPerWeek*roleWeeks(r),0)*p),soldGap:o.winBand==='Sold'&&open.length>0};});
}

export interface SeaCandidate {person:SeaPractitioner;score:number;freeHours:number;neededHours:number;weeks:number;levelMatch:boolean;skillsMatched:string[]}
/** Reuses Role Fill matchScore (skill set, skill coverage, grade) and replaces free days with free hours in the role's weeks. */
export function seaRoleCandidates(role:SeaRole,limit=20,asOf=new Date()):SeaCandidate[]{
 const data=getSeaData(),o=getSeaOpportunities().find(x=>x.id===role.opportunityId);if(!o)return [];
 const req=o.requiredRoles[0],grade=data.practitioners.find(p=>p.levelBand===role.level)?.grade??req?.grade;
 const demand={opportunity:o,skillSet:req?.skillSet??'',skills:req?.skills??[],grade} as unknown as OpenDemandRow;
 const base=startOfWeek(asOf).getTime(),from=Math.max(0,Math.round((startOfWeek(new Date(role.start)).getTime()-base)/604800000)),to=Math.min(getRegionProfile('SEA').forecastWeeks-1,Math.round((startOfWeek(new Date(role.end)).getTime()-base)/604800000));
 const today=asOf.toISOString().slice(0,10),pool=data.practitioners.filter(p=>p.status!=='left'&&!(p.leavingDate&&p.leavingDate<today)).map(p=>({p,score:matchScore(p,demand)+(p.levelBand===role.level?5:0)})).filter(x=>x.score>=60).sort((a,b)=>b.score-a.score).slice(0,120);
 const by=new Map<string,SeaBooking[]>();for(const b of data.allocations){const l=by.get(b.practitionerId);if(l)l.push(b);else by.set(b.practitionerId,[b]);}
 const weeks=Math.max(0,to-from+1),needed=role.hoursPerWeek*weeks;
 return pool.map(({p,score})=>{let free=0;for(let w=from;w<=to;w++)free+=seaWeeklyCapacity(p,w,by.get(p.employeeId)??[],asOf).remainingHours;
  return {person:p,score:Math.min(100,score),freeHours:Math.round(free*10)/10,neededHours:needed,weeks,levelMatch:p.levelBand===role.level,skillsMatched:(req?.skills??[]).filter(s=>p.skills.includes(s))};})
  .sort((a,b)=>Number(b.freeHours>=b.neededHours)-Number(a.freeHours>=a.neededHours)||b.score-a.score||b.freeHours-a.freeHours).slice(0,limit);
}

export interface SeaAssignOptions {query?:string|undefined;country?:string|undefined;levels?:string[]|undefined;enoughOnly?:boolean|undefined;limit?:number|undefined}
export interface SeaAssignCandidate extends SeaCandidate {levelGap:number;reasons:string[]}
/** Levels within one step of the role's level, in SEA order. */
export function seaNearbyLevels(level:string){const i=SEA_LEVELS.findIndex(l=>l===seaLevel(level));return i<0?[level]:SEA_LEVELS.slice(Math.max(0,i-1),i+2) as string[];}
/** Assign panel search across every active SEA person. Rank: level distance, then skills, then free hours. Search hits keep poor fits, with reasons. */
export function seaAssignCandidates(role:SeaRole,opts:SeaAssignOptions={},asOf=new Date()):SeaAssignCandidate[]{
 const data=getSeaData(),o=getSeaOpportunities().find(x=>x.id===role.opportunityId),req=o?.requiredRoles[0],skills=req?.skills??[];
 const q=(opts.query??'').trim().toLowerCase(),levels=opts.levels?.length?new Set(opts.levels):null,ri=SEA_LEVELS.findIndex(l=>l===seaLevel(role.level));
 const today=asOf.toISOString().slice(0,10);
 const pool=data.practitioners.filter(p=>p.status!=='left'&&!(p.leavingDate&&p.leavingDate<today)&&(!opts.country||p.homeCountry===opts.country)&&(q?(p.name.toLowerCase().includes(q)||p.employeeId.toLowerCase().includes(q)):!levels||levels.has(p.levelBand)))
  .map(p=>{const pi=SEA_LEVELS.findIndex(l=>l===seaLevel(p.levelBand)),matched=skills.filter(s=>p.skills.includes(s));return {p,gap:ri<0||pi<0?9:Math.abs(pi-ri),matched,skillPct:skills.length?Math.round(matched.length/skills.length*100):100};})
  .sort((a,b)=>a.gap-b.gap||b.skillPct-a.skillPct||a.p.name.localeCompare(b.p.name));
 const base=startOfWeek(asOf).getTime(),from=Math.max(0,Math.round((startOfWeek(new Date(role.start)).getTime()-base)/604800000)),to=Math.min(getRegionProfile('SEA').forecastWeeks-1,Math.round((startOfWeek(new Date(role.end)).getTime()-base)/604800000));
 const weeks=Math.max(0,to-from+1),needed=role.hoursPerWeek*weeks,limit=opts.limit??50;
 const ids=new Set(pool.slice(0,opts.enoughOnly?400:limit*3).map(x=>x.p.employeeId)),by=new Map<string,SeaBooking[]>();
 for(const b of data.allocations)if(ids.has(b.practitionerId)){const l=by.get(b.practitionerId);if(l)l.push(b);else by.set(b.practitionerId,[b]);}
 const out:SeaAssignCandidate[]=[];
 for(const x of pool){if(!ids.has(x.p.employeeId))break;let free=0;for(let w=from;w<=to;w++)free+=seaWeeklyCapacity(x.p,w,by.get(x.p.employeeId)??[],asOf).remainingHours;free=Math.round(free*10)/10;
  if(opts.enoughOnly&&free<needed)continue;const reasons:string[]=[];
  if(x.gap>0)reasons.push(`Level differs: ${x.p.levelBand} for ${/^[AEIOU]/.test(role.level)?'an':'a'} ${role.level} role (match −${Math.min(100,x.gap*25)}%)`);
  if(free<needed)reasons.push(`Only ${free} h free of ${needed} h needed`);
  if(skills.length&&x.skillPct<50)reasons.push(`Skills: ${x.matched.length} of ${skills.length} required`);
  const match=Math.max(0,Math.round(x.skillPct*(1-Math.min(1,x.gap*0.25))));
  out.push({person:x.p,score:match,freeHours:free,neededHours:needed,weeks,levelMatch:x.gap===0,skillsMatched:x.matched,levelGap:x.gap,reasons});}
 return out.sort((a,b)=>a.levelGap-b.levelGap||b.score-a.score||b.freeHours-a.freeHours).slice(0,limit);
}

/** Creates the booking (shared upload batch: history, alerts, 24h undo) then marks the role filled. */
export function assignSeaRole(roleId:string,employeeId:string,asOf=new Date()){
 const o=getSeaOpportunities().find(x=>x.roles.some(r=>r.id===roleId)),role=o?.roles.find(r=>r.id===roleId);
 if(!o||!role)throw Error('Role not found.');if(role.status!=='open'||role.assignedPersonId)throw Error('This role is already filled.');
 const data=getSeaData(),p=data.practitioners.find(x=>x.employeeId===employeeId),e=data.engagements.find(x=>x.id===role.engagementId);if(!p||!e)throw Error('Person or engagement not found.');
 const hoursByWeek:Record<string,number>={};for(let d=startOfWeek(new Date(role.start));d.getTime()<=startOfWeek(new Date(role.end)).getTime();d=new Date(d.getTime()+604800000))hoursByWeek[d.toISOString().slice(0,10)]=role.hoursPerWeek;
 const status:SeaBookingStatus=role.bookingStatus??o.winBand,weeks=Object.keys(hoursByWeek).length;
 const booking=refreshGridDates({id:`SEA-BK-ROLE-${role.id}-${Date.now()}`,region:'SEA',engagementCode:e.engagementCode??e.id,role:role.name,activityType:role.activityType??'Billable',bookingStatus:status,hoursByWeek,remarks:`Assigned from ${role.name}`,practitionerId:p.employeeId,engagementId:e.id,startWeek:0,endWeek:0,percent:role.hoursPerWeek/(p.contractedFte*getRegionProfile('SEA').standardWeekHours)*100,status:status==='Sold'?'confirmed':'soft-hold',hours:role.hoursPerWeek*weeks,hoursPerWeek:role.hoursPerWeek,billRate:160,costRate:85,workstreamCode:e.workstreams?.[0]?.code??'',crossBorder:p.homeCountry!==e.country,chips:[]} as unknown as SeaBooking,asOf);
 const batch=applySeaUpload(gridEditPlan([{id:booking.id,before:null,after:booking}],asOf),`Role fill · ${role.name} · ${p.name}`,0,'grid edit');
 try{saveSeaRole({...role,status:'filled',assignedPersonId:p.employeeId,proposedPersonId:undefined});}catch(err){undoSeaUpload(batch.id);throw err;}
 auditEvents.push({id:crypto.randomUUID(),timestamp:new Date().toISOString(),agent:getPersona()?.name??'SEA Scheduler',action:'SEA role assigned',dataAccessed:['sea.roles','sea.bookings'],outcome:`${p.name} assigned to ${role.name} (${e.engagementCode}); booking ${booking.id}, batch ${batch.id}.`,humanOverride:false});
 return {booking,batch};
}

export function setSeaWinBand(opportunityIds:string[],band:SeaBookingStatus){
 if(!SEA_BOOKING_STATUSES.includes(band))throw Error('Choose a win band.');if(!opportunityIds.length)throw Error('Select at least one engagement.');
 const p=getPersona();if(!['sea-scheduler','sea-rm-lead','sea-admin'].includes(p?.profileId??''))throw Error('Only the SEA central team can change win bands.');
 const ids=new Set(opportunityIds);seaImportedBands.set([...seaImportedBands.all().filter(b=>!ids.has(b.id)),...opportunityIds.map(id=>({id,value:band}))]);
 auditEvents.push({id:crypto.randomUUID(),timestamp:new Date().toISOString(),agent:p?.name??'SEA Scheduler',action:'SEA win band changed',dataAccessed:['sea.opportunities'],outcome:`${opportunityIds.length} engagement(s) set to ${band}: ${opportunityIds.slice(0,10).join(', ')}${opportunityIds.length>10?'…':''}.`,humanOverride:false});
}
export function rolesFlaggedForHiring(opps:SeaOpportunity[]){return opps.flatMap(o=>o.roles).filter(r=>r.status==='open'&&(r.fulfilmentChannel==='Recruitment'||!!r.recruitmentStatus)).length;}
export { weekAt };
