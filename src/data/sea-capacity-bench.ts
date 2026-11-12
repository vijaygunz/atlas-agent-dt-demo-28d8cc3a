import { seaLevelOrder } from './sea-levels';
/** SEA Capacity & Bench: hour-based supply selectors over shared SEA weekly capacity; remarks overlay with history. */
import { getRegionProfile } from '@/config/regions';
import { benchAgeBand, BENCH_AGE_BANDS } from './definitions';
import { weekAt } from './calendar';
import { createLocalList } from './local-store';
import { getPersona } from './session';
import { auditEvents } from './seed';
import { getSeaData, type SeaPractitioner } from './sea-seed';
import { seaBookingWeekHours, seaWeeklyCapacity, type SeaBooking } from './sea-bookings';
import { getSeaOpportunities, saveSeaRole, canViewSeaField } from './sea-opportunities';
import type { SeaPractitionerRemarks } from './sea-role-types';

export type WeekStatus='Sold'|'High Win'|'Medium/Low Win'|'No booking';
export interface SeaSupplyRow {
 person:SeaPractitioner; usableHours:number; bookedHours:number; freeHours:number; allocationPct:number;
 onBench:boolean; benchAge:number; benchBand:string; historyLimited:boolean;
 upcomingWeek:number|null; currentEnd:string|null;
 next:{date:string;status:string;engagement:string}|null;
 weeks:{status:WeekStatus;freeHours:number;bookedHours:number;usableHours:number}[];
}
const project=(id:string)=>getSeaData().engagements.find(e=>e.id===id)?.name??'Project not recorded';
export const SEA_BENCH_OVER_WEEKS=()=>getRegionProfile('SEA').benchAlertWeeks;
export const PARTIAL_PCT=()=>getRegionProfile('SEA').partialAvailabilityPct;

export function seaSupplyRows(people:readonly SeaPractitioner[],bookings:readonly SeaBooking[],asOf=new Date()):SeaSupplyRow[]{
 const by=new Map<string,SeaBooking[]>();for(const b of bookings){const l=by.get(b.practitionerId)??[];l.push(b);by.set(b.practitionerId,l);}
 const today=asOf.toISOString().slice(0,10),base=Date.parse(weekAt(0,asOf).startDate),horizon=getRegionProfile('SEA').forecastWeeks;
 return people.filter(p=>p.startDate<=today&&!(p.leavingDate&&p.leavingDate<today)&&p.status!=='left').map(p=>{
  const list=by.get(p.employeeId)??[],weeks=[];let upcoming:number|null=null;
  for(let w=0;w<horizon;w++){const c=seaWeeklyCapacity(p,w,list,asOf),usable=c.capacityHours-c.leaveHours;
   const s=c.bookingStatus==='Sold'||c.bookingStatus==='High Win'?c.bookingStatus:c.bookingStatus==='No booking'?'No booking':'Medium/Low Win';
   weeks.push({status:s as WeekStatus,freeHours:c.remainingHours,bookedHours:c.bookedHours,usableHours:usable});}
  const now=weeks[0]!,onBench=now.usableHours>0&&now.bookedHours===0;
  if(!onBench)for(let w=1;w<=getRegionProfile('SEA').upcomingBenchWeeks;w++){const x=weeks[w];if(x&&x.usableHours>0&&x.bookedHours===0){upcoming=w;break;}}
  let age=0;const first=Math.max(-52,Math.floor((Date.parse(p.startDate)-base)/604800000));
  if(onBench)for(let w=-1;w>=first&&list.every(b=>seaBookingWeekHours(b,w,asOf)===0);w--)age++;
  // Current bookings end: last dated week of any booking with hours this week.
  const active=list.filter(b=>seaBookingWeekHours(b,0,asOf)>0),ends=active.flatMap(b=>Object.entries(b.hoursByWeek).filter(([,h])=>h>0).map(([d])=>d)).sort();
  const currentEnd=ends.length?new Date(Date.parse(ends.at(-1)!)+4*86400000).toISOString().slice(0,10):null;
  let next:SeaSupplyRow['next']=null;
  for(const b of list){const d=Object.entries(b.hoursByWeek).filter(([d,h])=>h>0&&d>weekAt(0,asOf).startDate).map(([d])=>d).sort()[0];if(d&&(!next||d<next.date))next={date:d,status:b.bookingStatus,engagement:project(b.engagementId)};}
  const allocationPct=now.usableHours?Math.round(now.bookedHours/now.usableHours*1000)/10:0;
  return {person:p,usableHours:now.usableHours,bookedHours:now.bookedHours,freeHours:now.freeHours,allocationPct,onBench,benchAge:age,benchBand:onBench?benchAgeBand(Math.max(1,age)):'Not available',historyLimited:onBench&&age===-first,upcomingWeek:upcoming,currentEnd,next,weeks};
 });
}

export type SupplyTile='available'|'part-time'|'bench'|'bench-over'|'upcoming'|'partial';
export const SUPPLY_DEFINITIONS:Record<SupplyTile,{label:string;definition:string}>={
 available:{label:'Available Now (FTE)',definition:'Sum of everyone’s free hours this week ÷ 40 h standard week. A capacity measure: two people with 20 h free each count as 1.0 FTE.'},
 'part-time':{label:'Available part-time (headcount)',definition:'Number of people who are partly booked this week and still have free hours. A head count: each person counts once, however many hours they have free.'},
 bench:{label:'On bench now',definition:'People with usable hours this week and no booked hours of any activity or status.'},
 'bench-over':{label:'Bench over 4 weeks',definition:'On bench now and unbooked for more than the SEA bench alert threshold of completed weeks.'},
 upcoming:{label:'Upcoming bench (6 weeks)',definition:'Booked this week, with a week of no bookings within the next six weeks.'},
 partial:{label:'Allocated at 80% or less',definition:'Booked this week at 80% or less of usable hours (contracted hours minus leave and holidays). Excludes people on bench.'},
};
export function inTile(r:SeaSupplyRow,t:SupplyTile){
 switch(t){case 'available':return r.freeHours>0;case 'part-time':return r.bookedHours>0&&r.freeHours>0;case 'bench':return r.onBench;case 'bench-over':return r.onBench&&r.benchAge>SEA_BENCH_OVER_WEEKS();case 'upcoming':return r.upcomingWeek!==null;case 'partial':return r.bookedHours>0&&r.allocationPct<=PARTIAL_PCT();}
}
export function supplyTotals(rows:readonly SeaSupplyRow[]){
 const std=getRegionProfile('SEA').standardWeekHours,count=(t:SupplyTile)=>rows.filter(r=>inTile(r,t)).length;
 return {available:Math.round(rows.reduce((s,r)=>s+r.freeHours,0)/std*10)/10,'part-time':count('part-time'),bench:count('bench'),'bench-over':count('bench-over'),upcoming:count('upcoming'),partial:count('partial')} as Record<SupplyTile,number>;
}
export function benchMatrix(rows:readonly SeaSupplyRow[]){
 const levels=[...new Set(rows.map(r=>r.person.levelBand))].sort(seaLevelOrder),countries=[...new Set(rows.map(r=>r.person.homeCountry))].sort();
 const cells=levels.flatMap(level=>countries.map(country=>{const heads=rows.filter(r=>r.person.levelBand===level&&r.person.homeCountry===country),bench=heads.filter(r=>r.onBench);return {level,country,heads:heads.length,bench:bench.length,pct:heads.length?Math.round(bench.length/heads.length*1000)/10:0,people:bench.map(r=>r.person.id)};}));
 return {levels,countries,cells};
}
export function benchAges(rows:readonly SeaSupplyRow[]){return BENCH_AGE_BANDS.map(band=>({band,heads:rows.filter(r=>r.onBench&&r.benchBand===band).length}));}

// Remarks: editable by Scheduler and SEA RM Lead only; every save keeps a history entry.
export interface SeaRemarkEdit {id:string;employeeId:string;field:keyof SeaPractitionerRemarks;before:string;after:string;user:string;time:string}
export const seaRemarkEdits=createLocalList<SeaRemarkEdit>('atlas-sea-remark-edits');
export const REMARK_FIELDS:{key:keyof SeaPractitionerRemarks;label:string}[]=[{key:'preferences',label:'Preferences'},{key:'feedback',label:'Feedback'},{key:'conflicts',label:'Conflicts'}];
export function canEditSeaRemarks(profileId=getPersona()?.profileId){return profileId==='sea-scheduler'||profileId==='sea-rm-lead';}
export function seaRemarks(employeeId:string):SeaPractitionerRemarks|undefined{
 if(!canViewSeaField('Practitioner remarks'))return;
 const base=getSeaData().practitioners.find(p=>p.employeeId===employeeId)?.seaRemarks;if(!base)return;
 const out={...base};for(const e of seaRemarkEdits.all())if(e.employeeId===employeeId)out[e.field]=e.after;return out;
}
export function saveSeaRemark(employeeId:string,field:keyof SeaPractitionerRemarks,value:string,now=new Date()){
 if(!canEditSeaRemarks())throw Error('Only the Scheduler and SEA RM Lead can edit remarks.');
 const current=seaRemarks(employeeId);if(!current)throw Error('Person not found.');
 const after=value.trim();if(after.length>500)throw Error('Keep remarks under 500 characters.');if(after===current[field])return;
 const user=getPersona()?.name??'SEA Scheduler';
 seaRemarkEdits.set([...seaRemarkEdits.all(),{id:crypto.randomUUID(),employeeId,field,before:current[field],after,user,time:now.toISOString()}]);
 auditEvents.push({id:crypto.randomUUID(),timestamp:now.toISOString(),agent:user,action:'SEA remark updated',dataAccessed:['sea.practitioner-remarks'],outcome:`${field} remark updated for ${employeeId}.`,humanOverride:false});
}
export function seaRemarkHistory(employeeId:string){return canViewSeaField('Practitioner remarks')?seaRemarkEdits.all().filter(e=>e.employeeId===employeeId).slice().reverse():[];}

/** Open SEA roles a person could be proposed to: matching level first, then earliest start. */
export function openRolesFor(person:SeaPractitioner){
 return getSeaOpportunities().flatMap(o=>o.roles.filter(r=>r.status==='open'&&!r.assignedPersonId).map(r=>({role:r,client:o.client,winBand:r.bookingStatus??o.winBand}))).sort((a,b)=>Number(b.winBand==='Sold')-Number(a.winBand==='Sold')||Number(b.role.level===person.levelBand)-Number(a.role.level===person.levelBand)||a.role.start.localeCompare(b.role.start)).slice(0,25);
}
export function proposeToRole(roleId:string,employeeId:string){
 const role=getSeaOpportunities().flatMap(o=>o.roles).find(r=>r.id===roleId);if(!role)throw Error('Role not found.');
 if(role.status!=='open'||role.assignedPersonId)throw Error('This role is no longer open.');
 saveSeaRole({...role,proposedPersonId:employeeId});
}
