import type { Allocation, Practitioner, WorkingDay } from './types';
import { getRegionProfile } from '@/config/regions';
import { startOfWeek } from './calendar';
import { workingDaysOn } from './workforce-patterns';
import { holidayOn } from './admin-calendar';
import { createLocalList } from './local-store';

export const SEA_ACTIVITIES = ['Billable','Firm initiative','Business development','Proposal support'] as const;
/** Retired SEA activity: also blocks stale browser settings and upload overlays. AP is untouched. */
export const isRemovedSeaActivity=(activity:string)=>/^training$/i.test(activity.trim());
export const SEA_BOOKING_STATUSES = ['Sold','High Win','Medium Win','Low Win'] as const;
export type SeaBookingStatus = typeof SEA_BOOKING_STATUSES[number];
export interface SeaBooking extends Allocation {
  region:'SEA'; engagementCode:string; role:string; activityType:string;
  bookingStatus:SeaBookingStatus; hoursByWeek:Record<string,number>;
  /** ISO dates. Daily entries take precedence over the weekly total for that week. */
  hoursByDay?:Record<string,number>; remarks:string;
}
/** Optional effective daily-hour profiles support half days without changing AP working patterns. */
type SeaDay=WorkingDay|'Sat'|'Sun';
export interface SeaHoursProfile {id:string;practitionerId:string;start:string;end:string;hours:Partial<Record<SeaDay,number>>}
export const SEA_LEAVE_TYPES=['Annual','Sick','PTO','Other'] as const;
export interface SeaDayLeave {id:string;employeeId:string;date:string;hours:number;type?:typeof SEA_LEAVE_TYPES[number];status?:'approved'|'pending'|'rejected'}
let leaveReader:(()=>SeaDayLeave[])|undefined;
export function registerSeaLeave(reader:()=>SeaDayLeave[]){leaveReader=reader;}
export const seaDayLeave=createLocalList<SeaDayLeave>('atlas-sea-day-leave');
type SeaDatedLeave=Practitioner&{seaLeaveByDay?:Record<string,number>};
export const seaHoursProfiles=createLocalList<SeaHoursProfile>('atlas-sea-hours-profiles');
const DAYS:SeaDay[]=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const round=(n:number)=>Math.round(n*1e8)/1e8;
export function seaWeekDates(week:number,from=new Date()) {
  const start=startOfWeek(from);start.setUTCDate(start.getUTCDate()+week*7);
  return DAYS.map((day,i)=>{const d=new Date(start);d.setUTCDate(d.getUTCDate()+i);return {day,date:d.toISOString().slice(0,10)};});
}
export function seaBookingWeekHours(a:Allocation,week:number,from=new Date()) {
  if(week<a.startWeek||week>a.endWeek)return 0;
  const b=a as Partial<SeaBooking>,dates=seaWeekDates(week,from);
  if(dates.some(({date})=>Object.prototype.hasOwnProperty.call(b.hoursByDay??{},date)))return round(dates.reduce((s,{date})=>s+(b.hoursByDay?.[date]??0),0));
  return b.hoursByWeek?b.hoursByWeek[dates[0]?.date??'']??0:a.hoursPerWeek??0;
}
/** Indexes approved leave by person; rebuilt only when either leave source array changes. */
const NO_LEAVE:SeaDayLeave[]=[];
let leaveIndex:{a:unknown;b:unknown;byPerson:Map<string,SeaDayLeave[]>}|null=null;
function approvedLeaveFor(id:string){
  const a=seaDayLeave.all(),read=leaveReader?.()??[],b=read.length?read:NO_LEAVE;
  if(!leaveIndex||leaveIndex.a!==a||leaveIndex.b!==b){const entries=new Map([...a,...b].map(l=>[l.id,l]));const byPerson=new Map<string,SeaDayLeave[]>();for(const l of entries.values())if((l.status??'approved')==='approved')byPerson.set(l.employeeId,[...(byPerson.get(l.employeeId)??[]),l]);leaveIndex={a,b,byPerson};}
  return leaveIndex.byPerson.get(id)??[];
}
export function seaCapacityDays(p:Practitioner,week:number,from=new Date(),profiles=seaHoursProfiles.all()) {
  const profile=getRegionProfile('SEA'),dates=seaWeekDates(week,from),dailyHours=profile.fullDayLeaveHours;
  const personLeave=approvedLeaveFor(p.id);
  const days=dates.map(({date,day})=>{
    const effective=profiles.find(r=>r.practitionerId===p.id&&r.start<=date&&r.end>=date);
    const holidayRecord=holidayOn(p.homeCountry||p.country,date),holiday=!!holidayRecord,holidayHours=holidayRecord?.hours??(holiday?8:0),employed=date>=p.startDate&&(!p.leavingDate||date<=p.leavingDate)&&(!p.contractEndDate||date<=p.contractEndDate)&&(p.status!=='left'||!!p.leavingDate);
    const patternHours=effective?effective.hours[day]??0:day!=='Sat'&&day!=='Sun'&&workingDaysOn(p,date).includes(day)?dailyHours:0;
    const capacityHours=employed?Math.max(0,patternHours-holidayHours):0;
    const dayLeave=personLeave.filter(l=>l.date===date).reduce((s,l)=>s+l.hours,0)+((p as SeaDatedLeave).seaLeaveByDay?.[date]??0);
    const approvedLeaveHours=p.onLeave.some(l=>l.startWeek<=week&&l.endWeek>=week)?8:Math.max(0,dayLeave);
    const leaveHours=Math.min(capacityHours,approvedLeaveHours);
    return {date,day,holiday,holidayHours,approvedLeaveHours,capacityHours,leaveHours,patternHours,availableHours:Math.max(0,capacityHours-leaveHours)};
  });
  return days;
}
let weekCapacityCache=new WeakMap<Practitioner,Map<string,ReturnType<typeof computeSeaWeeklyCapacity>>>();
export function seaWeeklyCapacity(p:Practitioner,week:number,bookings:readonly (Allocation|SeaBooking)[],from=new Date(),profiles=seaHoursProfiles.all()){
 const days=seaCapacityDays(p,week,from,profiles);const key=JSON.stringify([days,bookings.filter(b=>b.practitionerId===p.id).map(b=>[b.id,seaBookingWeekHours(b,week,from),(b as SeaBooking).hoursByDay,(b as SeaBooking).bookingStatus,(b as SeaBooking).activityType])]);
 const cache=weekCapacityCache.get(p)??new Map<string,ReturnType<typeof computeSeaWeeklyCapacity>>();weekCapacityCache.set(p,cache);const hit=cache.get(key);if(hit)return hit;const result=computeSeaWeeklyCapacity(p,week,bookings,from,profiles,days);if(cache.size>100)cache.clear();cache.set(key,result);return result;
}
function computeSeaWeeklyCapacity(p:Practitioner,week:number,bookings:readonly (Allocation|SeaBooking)[],from=new Date(),profiles=seaHoursProfiles.all(),days=seaCapacityDays(p,week,from,profiles)) {
  const dailyHours=getRegionProfile('SEA').fullDayLeaveHours;
  const lines=bookings.filter(a=>a.practitionerId===p.id).map(a=>{
    const daily=seaBookingDailyHours(a as SeaBooking,week,p,from,days);
    return {booking:a as SeaBooking,hours:round(daily.reduce((s,d)=>s+d.bookedHours,0)),daily,removedHours:round(daily.reduce((s,d)=>s+d.removedHours,0))};
  }).filter(l=>l.hours>0||l.removedHours>0);
  const capacityHours=round(days.reduce((s,d)=>s+d.capacityHours,0)),leaveHours=round(days.reduce((s,d)=>s+d.leaveHours,0));
  const bookedHours=round(lines.reduce((s,l)=>s+l.hours,0)),remainingHours=round(Math.max(0,capacityHours-leaveHours-bookedHours));
  const breakdown=Object.entries(lines.reduce<Record<string,number>>((acc,{booking,hours})=>{const type=(booking as Partial<SeaBooking>).activityType??'Billable';acc[type]=(acc[type]??0)+hours;return acc;},{})).map(([activityType,hours])=>({activityType,hours:round(hours)}));
  const status=SEA_BOOKING_STATUSES.find(s=>lines.some(l=>l.hours>0&&(l.booking as Partial<SeaBooking>).bookingStatus===s))??'No booking';
  const daily=days.map(day=>{const rows=lines.flatMap(l=>l.daily.filter(d=>d.date===day.date));return {...day,bookedHours:round(rows.reduce((s,d)=>s+d.bookedHours,0)),removedHours:round(rows.reduce((s,d)=>s+d.removedHours,0)),removalReason:rows.find(d=>d.removedHours>0)?.removalReason};});
  return {days:daily,lines,capacityHours,bookedHours,leaveHours,remainingHours,removedHours:round(lines.reduce((s,l)=>s+l.removedHours,0)),overallocatedHours:round(Math.max(0,bookedHours+leaveHours-capacityHours)),utilisationPct:capacityHours?bookedHours/capacityHours*100:0,bookedDays:bookedHours/dailyHours,freeDays:remainingHours/dailyHours,availabilityFte:remainingHours/getRegionProfile('SEA').standardWeekHours,bookingStatus:status,breakdown};
}

/** Explicit daily entries win. Weekly-only hours distribute over contracted days before leave/holidays,
 * so a holiday clash is not hidden by allocating those hours only to the remaining days. */
export function seaBookingDailyHours(b:SeaBooking,week:number,p:Practitioner,from=new Date(),days=seaCapacityDays(p,week,from)){
  const explicit=days.some(d=>Object.prototype.hasOwnProperty.call(b.hoursByDay??{},d.date));
  const patternTotal=days.reduce((s,d)=>s+d.patternHours,0),weekly=seaBookingWeekHours(b,week,from);
  return days.map(d=>{
    const plannedHours=week<b.startWeek||week>b.endWeek?0:explicit?b.hoursByDay?.[d.date]??0:patternTotal?weekly*d.patternHours/patternTotal:0;
    const removalReason=d.holidayHours>=8?'public holiday':d.approvedLeaveHours>=8?'leave':undefined;
    const removedHours=removalReason?plannedHours:0;
    return {...d,plannedHours,bookedHours:round(plannedHours-removedHours),removedHours:round(removedHours),removalReason,estimated:!explicit};
  });
}
export function validateSeaBooking(b:SeaBooking,activities:readonly string[]=SEA_ACTIVITIES) {
  if(!b.engagementCode.trim()||!b.role.trim())throw Error('Booking needs an engagement code and role.');
  if(isRemovedSeaActivity(b.activityType)||!activities.includes(b.activityType))throw Error('Choose an activity type configured in SEA Admin.');
  if(!SEA_BOOKING_STATUSES.includes(b.bookingStatus))throw Error('Choose Sold, High Win, Medium Win or Low Win.');
  if(b.endWeek<b.startWeek)throw Error('Booking end must be on or after its start.');
  for(const [date,hours] of Object.entries({...b.hoursByWeek,...b.hoursByDay})) {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!Number.isFinite(hours)||hours<0)throw Error(`Check hours and date on ${date}: use a valid date and non-negative hours.`);
  }
  if(Object.keys(b.hoursByWeek).some(d=>new Date(d).getUTCDay()!==1))throw Error('Weekly hours must use week-commencing Monday dates.');
}