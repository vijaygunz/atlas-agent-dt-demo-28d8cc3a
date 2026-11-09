import { startOfWeek } from './calendar';
import { createLocalList } from './local-store';
import type { Allocation, Practitioner, WorkingDay } from './types';
import { isPublicHoliday, getHolidays, holidayCountry } from './admin-calendar';
import { getBookingDates } from './booking-dates';
import { workingDaysOn } from './workforce-patterns';
import { getRegionProfile } from '@/config/regions';
import { seaWeeklyCapacity, type SeaBooking } from './sea-bookings';

export const DEFINITIONS = {
 freeDays: {label:'Free days',definition:'Own working days, excluding home-country public holidays, minus booked days minus leave, per person per week.',method:'Booked days = own working days × capped allocation % / 100. Leave is counted only on the person’s working days; free days cannot be negative. Weekly leave records mean all of that person’s working days are on leave.'},
 availability: {label:'Availability',definition:'Fully available or Available; Limited capacity is not counted as availability.',method:'On leave takes precedence at 3+ leave days. Fully available = all working days free; Available = 3+ free days; Limited capacity = positive free days below 3 (including fractional days); Booked = 0 free days. A fully free part-time person is Fully available even with only 2 working days.'},
 availabilityFte: {label:'Availability FTE',definition:'Eligible free days divided by 5; part-time people contribute their real capacity.',method:'Sum free days / 5 for Fully available and Available people only. Limited capacity and leave are excluded. Free capacity FTE, when explicitly labelled, includes limited capacity.'},
 freeDays4: {label:'Average free days per person next 4 weeks',definition:'Total free days across the next four weeks divided by active headcount, not divided by four.',method:'Includes limited free days. Default RAG: green ≤3 days, amber >3 and ≤6, red >6. RM Lead may edit the thresholds.'},
 openDemand: {label:'Open demand',definition:'Probability-weighted FTE of unfilled roles on sold work and pipeline.',method:'Unfilled count × role allocation % / 100 × probability % / 100. Sold work has 100% probability. Proposals, escalations and soft-holds do not fill roles. Tile/bar = average weekly FTE over the dated 13-week window; table = weighted FTE while each role is live. Zero-overlap roles are excluded.'},
 demandScope: {label:'Demand scope',definition:'My offering, My portfolio, or roles explicitly open to any offering.',method:'Offering and portfolio scope are derived from people in the selected book after global filters. Open to any offering includes only flagged roles in those countries. All scopes retain global country, grade and skill refinements. Book matches require an in-country person at 60%+ skill/grade match, counted availability and enough free FTE at role start; counts are planning indicators, not assignment or compliance approval.'},
 bench: {label:'Bench',definition:'People with counted availability in the current week; FTE is eligible free days divided by five.',method:'Uses Fully available and Available states. Consecutive weeks run backwards from this week until a booked, limited-capacity, leave or not-started week. Includes the current week. History is reconstructed from recorded allocations, leave and employment dates, not observed historical snapshots. Streaks reaching the 13-week history boundary are shown as a lower bound (14+ weeks), never inferred back to employment start. Soft-bookings consume capacity; proposals and pursuit holds do not.'},
 benchSegments: {label:'Bench work ahead',definition:'Confirmed work, tentative work or no work in sight in the next six weeks.',method:'Work coming: a confirmed assignment starts in weeks 0–5, or is already in progress. Proposed only: a live soft-booking, bench-agent proposal or pursuit hold overlaps weeks 0–5 without confirmed work. Otherwise No work in sight. The no-bookings toggle excludes any confirmed or soft booking planned from this week onward, regardless of the six-week window. Unrated proposals have no asserted probability.'},
} as const;
export type AvailabilityState = 'Fully available' | 'Available' | 'Limited capacity' | 'Booked' | 'On leave';
export const AVAILABILITY_STYLES: Record<AvailabilityState,string> = {'Fully available':'bg-availability','Available':'bg-availability','Limited capacity':'bg-muted-foreground/40','Booked':'bg-primary','On leave':'bg-muted'};
export const AVAILABILITY_FILL = 'var(--availability)';
export function availabilityState(workingDays:number,freeDays:number,leaveDays:number):AvailabilityState {
 if(leaveDays>=3)return 'On leave';
 if(workingDays>0&&Math.abs(freeDays-workingDays)<0.00001)return 'Fully available';
 if(freeDays>=3)return 'Available';
 return freeDays>0?'Limited capacity':'Booked';
}
export function weeklyAvailability(p:Practitioner,week:number,bookings:readonly (Allocation|SeaBooking)[],from?:Date) {
 if(p.region==='SEA'&&p.id.startsWith('SEA-')) {
  const h=seaWeeklyCapacity(p,week,bookings,from),dayHours=getRegionProfile('SEA').fullDayLeaveHours;
  const workingDays=h.capacityHours/dayHours,leaveDays=h.leaveHours/dayHours,state=availabilityState(workingDays,h.freeDays,leaveDays),counted=state==='Fully available'||state==='Available';
  const country=holidayCountry(p.homeCountry||p.country),first=h.days[0]?.date??'',last=h.days.at(-1)?.date??'';
  const holidays=getHolidays().filter(d=>d.country===country&&d.date>=first&&d.date<=last);
  return {holidays,workingDays,bookedDays:h.bookedDays,leaveDays,freeDays:h.freeDays,state,counted,freeCapacityFte:h.availabilityFte,availabilityFte:counted?h.availabilityFte:0};
 }
 const start=startOfWeek(from??new Date());start.setUTCDate(start.getUTCDate()+week*7);const monday=start.toISOString().slice(0,10);
 const days:WorkingDay[]=['Mon','Tue','Wed','Thu','Fri'];
 const workingDays=days.filter(day=>{const d=new Date(monday);d.setUTCDate(d.getUTCDate()+days.indexOf(day));const date=d.toISOString().slice(0,10);return workingDaysOn(p,date).includes(day)&&!isPublicHoliday(p,date)&&date>=p.startDate&&(!p.leavingDate||date<=p.leavingDate)&&(!p.contractEndDate||date<=p.contractEndDate)&&(p.status!=='left'||!!p.leavingDate);}).length;
 const own=bookings.filter(a=>a.practitionerId===p.id&&a.startWeek<=week&&a.endWeek>=week);
 const precise=own.map(a=>({a,dates:getBookingDates(a.id)}));
 const bookedDays=precise.some(a=>a.dates)?days.reduce((sum,day)=>{const d=new Date(monday);d.setUTCDate(d.getUTCDate()+days.indexOf(day));const date=d.toISOString().slice(0,10);if(!workingDaysOn(p,date).includes(day)||isPublicHoliday(p,date)||date<p.startDate||(p.leavingDate&&date>p.leavingDate)||(p.contractEndDate&&date>p.contractEndDate)||(p.status==='left'&&!p.leavingDate))return sum;return sum+Math.min(100,Math.max(0,precise.filter(({dates})=>!dates||(dates.start<=date&&dates.end>=date)).reduce((s,{a})=>s+a.percent,0)))/100;},0):workingDays*Math.min(100,Math.max(0,own.reduce((s,a)=>s+a.percent,0)))/100;
 const leaveDays=p.onLeave.some(l=>l.startWeek<=week&&l.endWeek>=week)?workingDays:0;
 const freeDays=Math.max(0,workingDays-bookedDays-leaveDays);
 const state=availabilityState(workingDays,freeDays,leaveDays);
 const counted=state==='Fully available'||state==='Available';
 const country=holidayCountry(p.homeCountry||p.country);const holidays=getHolidays().filter(h=>h.country===country&&h.date>=monday&&h.date<=new Date(start.getTime()+6*86400000).toISOString().slice(0,10));
 return {holidays,workingDays,bookedDays,leaveDays,freeDays,state,counted,freeCapacityFte:freeDays/5,availabilityFte:counted?freeDays/5:0};
}
export const BENCH_AGE_BANDS = ['1–2 weeks','3–4 weeks','5–8 weeks','9+ weeks'] as const;
export function benchAgeBand(age:number){return age<=0?'Not available':age<=2?BENCH_AGE_BANDS[0]:age<=4?BENCH_AGE_BANDS[1]:age<=8?BENCH_AGE_BANDS[2]:BENCH_AGE_BANDS[3];}
export function availabilityStreak(p:Practitioner,bookings:readonly Allocation[],from:Date=new Date()) {
 const monday=startOfWeek(from);const earliest=startOfWeek(new Date(p.startDate));
 const employmentWeeks=Math.max(0,Math.floor((monday.getTime()-earliest.getTime())/(7*86400000))+1);
 const historyBoundary=getRegionProfile().forecastWeeks+1;
 const maximum=Math.min(historyBoundary,employmentWeeks);
 if(maximum===0)return {ageWeeks:0,since:null,band:benchAgeBand(0),historyLimited:false};
 const own=bookings.filter(a=>a.practitionerId===p.id);let ageWeeks=maximum;
 // Holidays can change availability between booking boundaries.
 const candidates=new Set([0,-maximum+1]);
 const country=holidayCountry(p.homeCountry||p.country);
 getHolidays().filter(h=>h.country===country).forEach(h=>{const week=Math.floor((startOfWeek(new Date(h.date)).getTime()-monday.getTime())/(7*86400000));if(week<=0&&week>-maximum)candidates.add(week);});
 [...own,...p.onLeave].forEach(a=>{[a.startWeek,a.startWeek-1,a.endWeek,a.endWeek+1].forEach(w=>{if(w<=0&&w>-maximum)candidates.add(w);});});
 for(const week of [...candidates].sort((a,b)=>b-a)){const a=weeklyAvailability(p,week,own,from);if(!a.counted||a.workingDays===0){ageWeeks=-week;break;}}
 const since=new Date(monday);since.setUTCDate(since.getUTCDate()-(ageWeeks-1)*7);
 return {ageWeeks,since:ageWeeks?since.toISOString().slice(0,10):null,band:benchAgeBand(ageWeeks),historyLimited:ageWeeks===historyBoundary&&employmentWeeks>historyBoundary};
}
export const ragSettings=createLocalList<{id:string;green:number;amber:number}>('atlas-availability-rag');
export function getRagThresholds(){return ragSettings.all().find(s=>s.id==='default')??{id:'default',green:3,amber:6};}
export function saveRagThresholds(green:number,amber:number){if(!Number.isFinite(green)||!Number.isFinite(amber)||green<0||amber<green)throw Error('Amber must be at least green; both must be non-negative.');ragSettings.set([{id:'default',green,amber}]);}
export function freeDaysRag(value:number,thresholds=getRagThresholds()) {return value<=thresholds.green?'green':value<=thresholds.amber?'amber':'red';}
export function averageFreeDays4(people:readonly Practitioner[],bookings:readonly Allocation[],date:string){const active=people.filter(p=>p.status!=='left'&&p.startDate<=date&&(!p.leavingDate||p.leavingDate>=date)&&(!p.contractEndDate||p.contractEndDate>=date));return active.length?active.reduce((sum,p)=>sum+[0,1,2,3].reduce((s,w)=>s+weeklyAvailability(p,w,bookings,new Date(date)).freeDays,0),0)/active.length:0;}
export function weightedRoleFte(count:number,percent:number,probability:number){return Math.max(0,count)*Math.min(100,Math.max(0,percent))/100*Math.min(100,Math.max(0,probability))/100;}
export function averageDemandFte(rows:readonly {weightedFte:number;startWeek:number;endWeek:number}[],horizon=getRegionProfile().forecastWeeks){return rows.reduce((s,r)=>s+r.weightedFte*Math.max(0,Math.min(horizon-1,r.endWeek)-Math.max(0,r.startWeek)+1),0)/horizon;}