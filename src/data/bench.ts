import { availabilityStreak, BENCH_AGE_BANDS, weeklyAvailability } from './definitions';
import { getRegionProfile } from '@/config/regions';
import { weekAt } from './calendar';
import { allocations, engagements, opportunities, practitioners } from './seed';
import { getBenchProposal } from './matching';
import { getEndorsementFor } from './store';
import { pursuitHoldsFor } from './pursuit-holds';
import { pursuits } from './pursuits';
import { workforceOfferings } from './workforce-org';
import type { BenchEntry } from './selectors';
import type { Allocation, Practitioner } from './types';
import { countablePeople } from './workforce-settings';

export type BenchSegment='No work in sight'|'Work coming'|'Proposed only';
export interface WorkAhead {id:string;kind:'Confirmed'|'Soft-booked'|'Bench proposal'|'Pursuit hold';title:string;startWeek:number;endWeek:number;date:string;probability:number|null}
export const overlapsSixWeeks=(w:Pick<WorkAhead,'startWeek'|'endWeek'>)=>w.endWeek>=0&&w.startWeek<getRegionProfile().upcomingBenchWeeks;
export function benchSegment(work:readonly WorkAhead[]):BenchSegment {
 const soon=work.filter(overlapsSixWeeks);
 return soon.some(w=>w.kind==='Confirmed')?'Work coming':soon.length?'Proposed only':'No work in sight';
}
export function hasBookingsPlanned(work:readonly WorkAhead[]) {return work.some(w=>['Confirmed','Soft-booked'].includes(w.kind)&&w.endWeek>=0);}
export function getWorkAhead(entry:BenchEntry,index=0,from=new Date()):WorkAhead[] {
 const id=entry.practitioner.id;
 const out:WorkAhead[]=allocations.filter(a=>a.practitionerId===id&&a.endWeek>=0&&(!a.holdExpiresAt||Date.parse(a.holdExpiresAt)>from.getTime())).map(a=>({id:a.id,kind:a.status==='confirmed'?'Confirmed':'Soft-booked',title:engagements.find(e=>e.id===a.engagementId)?.name??a.engagementId,startWeek:a.startWeek,endWeek:a.endWeek,date:weekAt(a.startWeek,from).startDate,probability:a.status==='confirmed'?100:null}));
 // Reuse the existing agent's options, never generate cross-country recommendations.
 if(practitioners.some(p=>p.id===id&&p.country==='Singapore')&&!getEndorsementFor(id)) {
  getBenchProposal(entry,index).options.forEach(o=>{const opp=o.kind==='Opportunity'?opportunities.find(p=>`opp-${p.id}`===o.id):undefined;const start=opp?.expectedStartWeek??0;out.push({id:o.id,kind:'Bench proposal',title:o.title,startWeek:start,endWeek:start+(opp?.durationWeeks??(o.kind==='Learning'?2:3))-1,date:weekAt(start,from).startDate,probability:opp?.probabilityPct??null});});
 }
 pursuitHoldsFor(id).forEach(h=>out.push({id:`pursuit-${h.pursuitId}`,kind:'Pursuit hold',title:pursuits.find(p=>p.id===h.pursuitId)?.name??h.pursuitId,startWeek:h.start,endWeek:h.end,date:weekAt(h.start,from).startDate,probability:h.probability}));
 return out.sort((a,b)=>a.startWeek-b.startWeek||a.kind.localeCompare(b.kind));
}
export function getBenchRows(people:readonly Practitioner[],from=new Date()) {
 return countablePeople(people,'bench').flatMap((p,index)=>{const own=allocations.filter(a=>a.practitionerId===p.id);const a=weeklyAvailability(p,0,own,from);if(!a.counted||a.workingDays===0)return [];
 const entry:BenchEntry={practitioner:p,unallocatedDays:Math.round([0,1,2].reduce((s,w)=>s+weeklyAvailability(p,w,own,from).freeDays,0)*10)/10,averageAllocationPct:Math.round([0,1,2].reduce((s,w)=>s+weeklyAvailability(p,w,own,from).bookedDays/Math.max(1,weeklyAvailability(p,w,own,from).workingDays)*100,0)/3),nextAllocationWeek:null};
 const work=getWorkAhead(entry,index,from);return [{...entry,...availabilityStreak(p,own,from),fte:a.availabilityFte,work,segment:benchSegment(work),bookingsPlanned:hasBookingsPlanned(work),offeringName:workforceOfferings.find(o=>o.id===p.offeringId)?.name??p.offering}];
 }).sort((a,b)=>b.ageWeeks-a.ageWeeks||a.practitioner.name.localeCompare(b.practitioner.name));
}
export function benchAgeChart(rows:readonly {band:string}[]) {return BENCH_AGE_BANDS.map(band=>({band,heads:rows.filter(r=>r.band===band).length}));}
export function getBenchTrend(people:readonly Practitioner[],from=new Date(),bookings:readonly Allocation[]=allocations) {
 people=countablePeople(people,'bench');
 const byPerson=new Map<string,Allocation[]>();bookings.forEach(a=>byPerson.set(a.practitionerId,[...(byPerson.get(a.practitionerId)??[]),a]));
 const horizon=getRegionProfile().forecastWeeks;
 return Array.from({length:horizon*2},(_,i)=>{const week=i-horizon;let heads=0,fte=0;people.forEach(p=>{const a=weeklyAvailability(p,week,byPerson.get(p.id)??[],from);if(a.counted&&a.workingDays>0){heads++;fte+=a.availabilityFte;}});const w=weekAt(week,from);return {week,date:w.startDate,label:w.label,heads,fte:Math.round(fte*10)/10,period:week<0?'Reconstructed history':'Planned'};});
}