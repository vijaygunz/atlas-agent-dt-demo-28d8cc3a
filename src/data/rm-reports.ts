import { allocations } from './seed';
import { getRegionProfile } from '@/config/regions';
import { weeklyAvailability,DEFINITIONS } from './definitions';
import { weekAt } from './calendar';
import { countablePeople } from './workforce-settings';
import { POD_LEADER } from './rm-dashboard-metrics';
import { getDefinedDemand,type DefinedDemandRow } from './open-demand';
import { registerProvenance } from './provenance';
import type { Allocation,Practitioner } from './types';

export function workforceWeek(people:readonly Practitioner[],week:number,bookings:readonly Allocation[]=allocations,from=new Date()){
 const availableIds=new Set(countablePeople(people,'availability').map(p=>p.id));
 const benchIds=new Set(countablePeople(people,'bench').map(p=>p.id));
 let headcount=0,onLeave=0,availabilityFte=0,capacityFte=0,bench=0,benchFte=0;
 const rows=people.map(p=>{
  const a=weeklyAvailability(p,week,bookings,from);
  if(a.workingDays>0){
   headcount++;if(a.state==='On leave')onLeave++;
   if(availableIds.has(p.id)){availabilityFte+=a.availabilityFte;capacityFte+=a.workingDays/5;}
   if(benchIds.has(p.id)&&a.counted){bench++;benchFte+=a.availabilityFte;}
  }
  return {p,...a};
 });
 return {headcount,onLeave,availabilityFte,capacityFte,availabilityPct:capacityFte?availabilityFte/capacityFte*100:0,bench,benchFte,rows};
}
export function workforceTrend(people:readonly Practitioner[],bookings:readonly Allocation[]=allocations,from=new Date()){
 const ids=new Set(people.map(p=>p.id));const selected=bookings.filter(a=>ids.has(a.practitionerId));
 // Keep this view's people fixed across time; workforce lifecycle changes capacity week by week.
 const horizon=getRegionProfile().forecastWeeks;
 return Array.from({length:horizon*2},(_,i)=>{const week=i-horizon,w=weekAt(week,from);
  const {rows,...metrics}=workforceWeek(people,week,selected,from);
  return {...metrics,week,label:w.label,date:w.weekCommencing,period:week<0?'Reconstructed':'Planned'};
 });
}
export function locationLevelMatrix(people:readonly Practitioner[],bookings:readonly Allocation[]=allocations,from=new Date()){
 const rows=workforceWeek(people,0,bookings,from).rows;
 const levels=[...new Set(people.map(p=>p.levelBand))].sort((a,b)=>['Graduate','Analyst','Consultant','Senior Consultant','Manager','Senior Manager','Director','Partner'].indexOf(a)-['Graduate','Analyst','Consultant','Senior Consultant','Manager','Senior Manager','Director','Partner'].indexOf(b));
 const locations=[...new Set(people.map(p=>`${p.country} · ${p.city||'Location missing'}`))].sort();
 const eligible=new Set(countablePeople(people,'availability').map(p=>p.id));
 const cells=locations.flatMap(location=>levels.map(level=>{const members=rows.filter(r=>`${r.p.country} · ${r.p.city||'Location missing'}`===location&&r.p.levelBand===level).map(r=>({...r,availabilityFte:eligible.has(r.p.id)?r.availabilityFte:0}));return {key:`${location}|${level}`,location,level,people:members,fte:members.reduce((s,r)=>s+r.availabilityFte,0)};}));
 return {locations,levels,cells,max:Math.max(0,...cells.map(c=>c.fte))};
}
export function partnerPods(people:readonly Practitioner[],demands:readonly DefinedDemandRow[]=getDefinedDemand(people,'portfolio'),bookings:readonly Allocation[]=allocations,from=new Date()){
 const pods=[...new Set(people.map(p=>p.pod??'No pod assigned'))].sort();
 return pods.map(pod=>{
  const members=people.filter(p=>(p.pod??'No pod assigned')===pod);
  const leader=POD_LEADER.pods.includes(pod)?POD_LEADER.name:'Pod leader not assigned';
  const stats=workforceWeek(members,0,bookings,from);
  const roles=demands.filter(d=>members.some(p=>p.country===d.opportunity.country&&p.offeringId===d.offeringId));
  return {pod,leader,people:members,stats,roles,rolesToStaff:roles.reduce((s,r)=>s+r.count,0)};
 });
}
export function weeklyNarrative(current:ReturnType<typeof workforceWeek>,next:ReturnType<typeof workforceWeek>,roleCount:number){
 const f=(n:number)=>n.toLocaleString('en-SG',{maximumFractionDigits:1});
 if(!current.rows.length)return 'No people match the current Viewing selection and filters.';
 const delta=next.availabilityFte-current.availabilityFte;
 return `${current.headcount} people have working-day capacity this week; ${current.onLeave} are on leave. Available capacity is ${f(current.availabilityFte)} FTE (${f(current.availabilityPct)}% of working-day capacity), with ${current.bench} people on the bench. ${roleCount} unfilled roles are in scope over the next 13 weeks. Next week’s availability ${Math.abs(delta)<0.05?'remains steady':delta>0?`rises by ${f(delta)} FTE`:`falls by ${f(-delta)} FTE`} to ${f(next.availabilityFte)} FTE.`;
}
registerProvenance('rm.reportTrend',{label:'Weekly workforce trend',sourceEntities:['Practitioner.workingDays','Employment dates','Allocation','LeavePeriod'],filtersApplied:['Current Viewing selection and global filters held constant','Last 13 reconstructed and next 13 planned weeks','Contractor availability preference'],method:'Headcount = people with at least one employed working day in the week. On leave = shared On leave state. '+DEFINITIONS.availabilityFte.method+' Availability % = availability FTE / employed working-day capacity FTE × 100, including leave in the denominator. History is reconstructed, not observed feed snapshots.'});
registerProvenance('rm.locationLevel',{label:'Location x Level availability',sourceEntities:['Practitioner.country','Practitioner.city','Practitioner.levelBand','Allocation','LeavePeriod'],filtersApplied:['Current week','Current Viewing selection and global filters','Contractor availability preference'],method:DEFINITIONS.availabilityFte.method+' Group by country/city and level band. Heat intensity is relative to the largest FTE cell in the current view. People drilldowns include all scoped cell members; excluded contractors contribute zero.'});
registerProvenance('rm.partnerPods',{label:'Pod availability and roles',sourceEntities:['Practitioner.pod','Pod leader assignment','Allocation','Opportunity.requiredRoles'],filtersApplied:['Current Viewing selection and global filters','Current week availability and bench','13-week unfilled portfolio demand'],method:DEFINITIONS.availabilityFte.method+' '+DEFINITIONS.bench.method+' Roles to staff = unfilled role counts in the pod’s countries and offerings, not assigned demand. A role can appear in multiple pods able to source it; pod counts must not be summed. Unassigned leaders remain explicit.'});