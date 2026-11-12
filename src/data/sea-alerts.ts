/** Read-only SEA rules over employee-keyed hourly records; never touches AP alerts. */
import { getRegionProfile } from '@/config/regions';
import { commencingLabel, weekAt, startOfWeek } from './calendar';
import { getSeaData, type SeaDataset } from './sea-seed';
import { getSeaOpportunities } from './sea-opportunities';
import { getSeaAlertRules } from './sea-settings';
import { seaBookingWeekHours, seaWeeklyCapacity, type SeaBooking } from './sea-bookings';
import type { SeaAlertRule, SeaAlertRuleId } from './sea-alert-rules';
import type { Practitioner } from './types';
import { seaBookingEdits, seaTransfers } from './sea-history-store';
import { seaSourceRows } from './sea-source-store';
import { seaRoleEdits } from './sea-opportunities';
import { seaImportedRoles, seaImportedBands } from './sea-import-store';
import { seaSettingsStore } from './sea-settings';
import { holidayStore } from './admin-calendar';

/** Region-wide alerts memoised per data snapshot and day; filtered callers reuse it so 180k capacity checks run once. */
let regionCache:{deps:unknown[];day:string;value:SeaAlert[];people:Map<string,Practitioner>}|null=null;


export interface SeaAlert {
 id:string;ruleId:SeaAlertRuleId;kind:string;severity:SeaAlertRule['severity'];text:string;action:string;
 week:number;weekCommencing:string;employeeId?:string;person?:string;engagementIds:string[];projectNames:string[];
 roleId?:string;date?:string;observed:number;threshold:number;estimated?:boolean;historyLimited?:boolean;
 /** Every affected week (and day, for day-level checks) merged into this one alert. */
 occurrences:{week:number;weekCommencing:string;date?:string}[];weeks:string[];
}
export function getSeaAlerts(filter:(p:Practitioner)=>boolean=()=>true,options:{asOf?:Date;data?:SeaDataset;rules?:SeaAlertRule[]}={}):SeaAlert[]{
 if(options.data||options.rules)return computeSeaAlerts(filter,options);
 const asOf=options.asOf??new Date(),day=asOf.toISOString().slice(0,10);
 const deps=[seaSourceRows.all(),seaBookingEdits.all(),seaTransfers.all(),seaRoleEdits.all(),seaImportedRoles.all(),seaImportedBands.all(),seaSettingsStore.all(),holidayStore.all()];
 if(!regionCache||regionCache.day!==day||deps.some((d,i)=>d!==regionCache!.deps[i])){
   const value=computeSeaAlerts(()=>true,{asOf});
   regionCache={deps,day,value,people:new Map(getSeaData().practitioners.map(p=>[p.employeeId,p]))};
 }
 const {value,people}=regionCache;
 return value.filter(a=>{if(!a.employeeId)return true;const p=people.get(a.employeeId);return !!p&&filter(p);});
}
/** Hours are compared at 0.01h so floating-point splits (e.g. 40.00000005h) never raise alerts. */
const EPS=0.01;
const exceeds=(value:number,limit:number)=>value-limit>EPS;
const r2=(n:number)=>Math.round(n*100)/100;
function computeSeaAlerts(filter:(p:Practitioner)=>boolean=()=>true,options:{asOf?:Date;data?:SeaDataset;rules?:SeaAlertRule[]}={}):SeaAlert[]{
 const asOf=options.asOf??new Date(),data=options.data??{...getSeaData(),opportunities:getSeaOpportunities()},rules=options.rules??getSeaAlertRules();
 const today=asOf.toISOString().slice(0,10),base=startOfWeek(asOf).getTime(),out:SeaAlert[]=[];
 const active=new Map(rules.filter(r=>r.enabled).map(r=>[r.id,r]));
 const projects=new Map(data.engagements.map(e=>[e.id,e.name]));
 const forecastWeeks=getRegionProfile('SEA').forecastWeeks;
 const emit=(ruleId:SeaAlertRuleId,key:string,week:number,observed:number,text:string,extra:Partial<SeaAlert>={})=>{
   const rule=active.get(ruleId);if(!rule)return;
   // Only the forecast window counts; overdue roles (past start, still open) are current by definition.
   if(week>=forecastWeeks)return;
   const ids=extra.engagementIds??[];
   out.push({id:`sea-alert-${ruleId}-${key}`,ruleId,kind:rule.name,severity:rule.severity,text,action:extra.employeeId?'Review bookings':'Review role',week,weekCommencing:weekAt(week,asOf).startDate,engagementIds:ids,projectNames:ids.map(id=>projects.get(id)??'Project not recorded'),observed:r2(observed),threshold:rule.threshold,occurrences:[],weeks:[],...extra});
 };
 for(const o of data.opportunities){
   const open=o.roles.filter(r=>r.status==='open'&&!r.assignedPersonId);
   const sold=open.filter(r=>(r.bookingStatus??o.winBand)==='Sold');
   const gap=active.get('sold-gap');
   if(gap&&sold.length>gap.threshold)for(const r of sold)emit('sold-gap',r.id,Math.floor((Date.parse(r.start)-base)/604800000),sold.length,`${o.client}: ${r.name} is unfilled on Sold work.`,{roleId:r.id,engagementIds:[r.engagementId]});
   for(const r of open){
     const week=Math.floor((Date.parse(r.start)-base)/604800000),days=Math.floor((Date.parse(today)-Date.parse(r.start))/86400000);
     const overdue=active.get('overdue-demand');if(overdue&&days>overdue.threshold)emit('overdue-demand',r.id,week,days,`${o.client}: ${r.name} is ${days} days overdue with nobody assigned.`,{roleId:r.id,engagementIds:[r.engagementId]});
     const imminent=active.get('high-win-start');if((r.bookingStatus??o.winBand)==='High Win'&&imminent&&days<=0&&-days<=imminent.threshold*7)emit('high-win-start',r.id,week,-days/7,`${o.client}: ${r.name} starts ${commencingLabel(r.start)} with nobody assigned.`,{roleId:r.id,engagementIds:[r.engagementId]});
   }
 }
 const byPerson=new Map<string,SeaBooking[]>();
 for(const b of data.allocations){const list=byPerson.get(b.practitionerId)??[];list.push(b);byPerson.set(b.practitionerId,list);}
 for(const p of data.practitioners.filter(filter)){
   if(p.startDate>today||(p.leavingDate&&p.leavingDate<today)||p.status==='left')continue;
   const bookings=byPerson.get(p.employeeId)??[],identity={employeeId:p.employeeId,person:p.name};
   const hours=(w:number)=>bookings.reduce((s,b)=>s+seaBookingWeekHours(b,w,asOf),0);
   const current=seaWeeklyCapacity(p,0,bookings,asOf);
   if(current.capacityHours-current.leaveHours>0&&current.bookedHours===0){
     const firm=active.get('bench-no-firm');
     if(firm&&!bookings.some(b=>b.bookingStatus==='Sold'&&Array.from({length:firm.threshold},(_,i)=>i+1).some(w=>seaBookingWeekHours(b,w,asOf)>0)))emit('bench-no-firm',p.employeeId,0,firm.threshold,`${p.name} is on bench with no firm booking in the next ${firm.threshold} weeks.`,identity);
     let age=0;const first=Math.max(-52,Math.floor((Date.parse(p.startDate)-base)/604800000));
     for(let w=-1;w>=first&&hours(w)===0;w--)age++;
     const extended=active.get('extended-bench');if(extended&&age>extended.threshold)emit('extended-bench',p.employeeId,0,age,`${p.name} has been unassigned for ${age} completed weeks.`,{...identity,historyLimited:age===-first});
   }
   for(let w=0;w<getRegionProfile('SEA').forecastWeeks;w++){
     const cap=w===0?current:seaWeeklyCapacity(p,w,bookings,asOf);if(!cap.lines.length)continue;
     const ids=[...new Set(cap.lines.map(l=>l.booking.engagementId))],extra={...identity,engagementIds:ids};
     const billable=cap.lines.filter(l=>l.booking.activityType==='Billable'),billableHours=billable.reduce((s,l)=>s+l.hours,0),over=active.get('overallocated');
     if(over&&exceeds(billableHours,over.threshold))emit('overallocated',`${p.employeeId}-${w}`,w,billableHours,`${p.name}: ${r2(billableHours)} Billable hours in ${commencingLabel(weekAt(w,asOf).startDate)}.`,{...extra,engagementIds:[...new Set(billable.map(l=>l.booking.engagementId))]});
     const soft=cap.lines.filter(l=>l.booking.bookingStatus!=='Sold').length,multi=active.get('multiple-soft');
     if(multi&&soft>multi.threshold)emit('multiple-soft',`${p.employeeId}-${w}`,w,soft,`${p.name} has ${soft} non-Sold bookings in the same week.`,extra);
     const overlap=active.get('overlap'),usable=cap.capacityHours-cap.leaveHours;
     if(overlap&&exceeds(cap.bookedHours-usable,overlap.threshold))emit('overlap',`${p.employeeId}-${w}-week`,w,cap.bookedHours-usable,`${p.name}: ${r2(cap.bookedHours)}h booked against ${r2(usable)}h available this week.`,extra);
     const patternTotal=cap.days.reduce((s,d)=>s+d.patternHours,0);
     for(const day of cap.days){
       let daily=0,estimated=false;const dailyIds:string[]=[];
       for(const line of cap.lines){
         const booking=line.booking,explicit=cap.days.some(d=>Object.prototype.hasOwnProperty.call(booking.hoursByDay??{},d.date));
         const h=line.daily.find(d=>d.date===day.date)?.bookedHours??0;
         daily+=h;if(h>0){dailyIds.push(booking.engagementId);estimated ||= !explicit;}
       }
       const details={...identity,engagementIds:[...new Set(dailyIds)],date:day.date,estimated};
       if(overlap&&exceeds(daily-day.availableHours,overlap.threshold))emit('overlap',`${p.employeeId}-${day.date}`,w,daily-day.availableHours,`${p.name}: ${r2(daily)}h booked against ${r2(day.availableHours)}h available on ${commencingLabel(day.date)}.`,details);
       const clash=active.get('leave-holiday'),clashHours=day.holidayHours>0&&day.holidayHours<8||day.approvedLeaveHours>0&&day.approvedLeaveHours<8?Math.max(0,daily-day.availableHours):0;
       if(clash&&exceeds(clashHours,clash.threshold))emit('leave-holiday',`${p.employeeId}-${day.date}`,w,clashHours,`${p.name}: booking clashes with ${day.holiday?'a public holiday':'leave'} on ${commencingLabel(day.date)}.`,details);
     }
   }
 }
 return mergeSeaAlerts(out);
}
/** One alert per rule × person/role × engagement set, listing every affected week; duplicates collapse. */
export function mergeSeaAlerts(raw:readonly SeaAlert[]):SeaAlert[]{
 const groups=new Map<string,SeaAlert>();
 for(const a of raw){
   // Day/week capacity checks merge per person across their concurrent engagements; others stay per engagement set.
   const perPerson=a.ruleId==='overlap'||a.ruleId==='leave-holiday';
   const subject=a.employeeId??a.roleId??a.id,engKey=perPerson?'':[...a.engagementIds].sort().join('+'),key=`${a.ruleId}|${subject}|${engKey}`;
   const occ={week:a.week,weekCommencing:a.weekCommencing,...(a.date?{date:a.date}:{})};
   const g=groups.get(key);
   if(!g){groups.set(key,{...a,id:`sea-alert-${a.ruleId}-${subject}${engKey?`-${engKey}`:''}`,occurrences:[occ],weeks:[a.weekCommencing]});continue;}
   if(!g.occurrences.some(o=>o.week===occ.week&&o.date===occ.date))g.occurrences.push(occ);
   if(!g.weeks.includes(a.weekCommencing))g.weeks.push(a.weekCommencing);
   for(const id of a.engagementIds)if(!g.engagementIds.includes(id)){g.engagementIds=[...g.engagementIds,id];g.projectNames=[...g.projectNames,a.projectNames[a.engagementIds.indexOf(id)]??'Project not recorded'];}
   if(a.week<g.week){g.week=a.week;g.weekCommencing=a.weekCommencing;}
   if(a.observed>g.observed){g.observed=a.observed;g.text=a.text;}
   if(!a.date)delete g.date;
 }
 for(const g of groups.values()){g.weeks.sort();g.occurrences.sort((x,y)=>x.week-y.week||(x.date??'').localeCompare(y.date??''));if(g.weeks.length>1)g.text=`${g.text} Affects ${g.weeks.length} weeks.`;}
 const rank={High:0,Medium:1,Low:2};return [...groups.values()].sort((a,b)=>rank[a.severity]-rank[b.severity]||a.week-b.week||a.id.localeCompare(b.id));
}