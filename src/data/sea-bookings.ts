import type { Allocation, Practitioner, WorkingDay } from './types';
import { getRegionProfile } from '@/config/regions';
import { startOfWeek } from './calendar';
import { workingDaysOn } from './workforce-patterns';
import { isPublicHoliday } from './admin-calendar';
import { createLocalList } from './local-store';

export const SEA_ACTIVITIES = ['Billable','Training','Firm initiative','Business development','Proposal support'] as const;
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
export function seaWeeklyCapacity(p:Practitioner,week:number,bookings:readonly (Allocation|SeaBooking)[],from=new Date(),profiles=seaHoursProfiles.all()) {
  const profile=getRegionProfile('SEA'),dates=seaWeekDates(week,from),dailyHours=profile.fullDayLeaveHours;
  const days=dates.map(({date,day})=>{
    const effective=profiles.find(r=>r.practitionerId===p.id&&r.start<=date&&r.end>=date);
    const holiday=isPublicHoliday(p,date),employed=date>=p.startDate&&(!p.leavingDate||date<=p.leavingDate)&&(!p.contractEndDate||date<=p.contractEndDate)&&(p.status!=='left'||!!p.leavingDate);
    const patternHours=effective?effective.hours[day]??0:day!=='Sat'&&day!=='Sun'&&workingDaysOn(p,date).includes(day)?dailyHours:0;
    const capacityHours=employed&&!holiday?patternHours:0;
    const leaveHours=p.onLeave.some(l=>l.startWeek<=week&&l.endWeek>=week)?capacityHours:0;
    return {date,day,holiday,capacityHours,leaveHours};
  });
  const lines=bookings.filter(a=>a.practitionerId===p.id).map(a=>({booking:a as SeaBooking,hours:seaBookingWeekHours(a,week,from)})).filter(l=>l.hours>0);
  const capacityHours=round(days.reduce((s,d)=>s+d.capacityHours,0)),leaveHours=round(days.reduce((s,d)=>s+d.leaveHours,0));
  const bookedHours=round(lines.reduce((s,l)=>s+l.hours,0)),remainingHours=round(Math.max(0,capacityHours-leaveHours-bookedHours));
  const breakdown=Object.entries(lines.reduce<Record<string,number>>((acc,{booking,hours})=>{const type=(booking as Partial<SeaBooking>).activityType??'Billable';acc[type]=(acc[type]??0)+hours;return acc;},{})).map(([activityType,hours])=>({activityType,hours:round(hours)}));
  const status=SEA_BOOKING_STATUSES.find(s=>lines.some(l=>(l.booking as Partial<SeaBooking>).bookingStatus===s))??(lines.length?'Sold':'No booking');
  return {days,lines,capacityHours,bookedHours,leaveHours,remainingHours,overallocatedHours:round(Math.max(0,bookedHours+leaveHours-capacityHours)),utilisationPct:capacityHours?bookedHours/capacityHours*100:0,bookedDays:bookedHours/dailyHours,freeDays:remainingHours/dailyHours,availabilityFte:remainingHours/profile.standardWeekHours,bookingStatus:status,breakdown};
}
export function validateSeaBooking(b:SeaBooking,activities:readonly string[]=SEA_ACTIVITIES) {
  if(!b.engagementCode.trim()||!b.role.trim())throw Error('Booking needs an engagement code and role.');
  if(!activities.includes(b.activityType))throw Error('Choose an activity type configured in SEA Admin.');
  if(!SEA_BOOKING_STATUSES.includes(b.bookingStatus))throw Error('Choose Sold, High Win, Medium Win or Low Win.');
  if(b.endWeek<b.startWeek)throw Error('Booking end must be on or after its start.');
  for(const [date,hours] of Object.entries({...b.hoursByWeek,...b.hoursByDay})) {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!Number.isFinite(hours)||hours<0)throw Error(`Check hours and date on ${date}: use a valid date and non-negative hours.`);
  }
  if(Object.keys(b.hoursByWeek).some(d=>new Date(d).getUTCDay()!==1))throw Error('Weekly hours must use week-commencing Monday dates.');
}