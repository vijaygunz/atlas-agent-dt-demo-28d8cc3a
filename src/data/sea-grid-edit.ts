import { getSeaData } from './sea-seed';
import { SEA_BOOKING_STATUSES, seaBookingDailyHours, seaBookingWeekHours, validateSeaBooking, type SeaBooking, type SeaBookingStatus } from './sea-bookings';
import { getSeaSettings } from './sea-settings';
import { startOfWeek } from './calendar';
import { validateUploadSheet, uploadWeekLabel, type UploadSheet } from './sea-schedule-upload';
import type { UploadPlan } from './sea-upload-apply';

export interface GridDraft {id:string;before:SeaBooking|null;after:SeaBooking|null}
export interface EditCell {booking:SeaBooking;week:string;day?:number|undefined}
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function validGridHours(raw:string):number {
 if(!raw.trim())return 0;
 const n=Number(raw);if(!Number.isFinite(n)||n<0||!Number.isInteger(n*2))throw Error('Enter non-negative hours in 0.5 steps.');return n;
}
export function dateShift(date:string,weeks:number){return new Date(Date.parse(date)+weeks*604800000).toISOString().slice(0,10);}
export function refreshGridDates(b:SeaBooking,asOf=new Date()) {
 const dates=[...Object.keys(b.hoursByWeek),...Object.keys(b.hoursByDay??{}).map(d=>startOfWeek(new Date(d)).toISOString().slice(0,10))].sort();
 if(dates.length){b.startWeek=Math.round((Date.parse(dates[0]??'')-startOfWeek(asOf).getTime())/604800000);b.endWeek=Math.round((Date.parse(dates.at(-1)??'')-startOfWeek(asOf).getTime())/604800000);}return b;
}
export function stageGridCells(drafts:GridDraft[],cells:EditCell[],raw:string,asOf=new Date()):GridDraft[]{
 const hours=validGridHours(raw),next=new Map(drafts.map(d=>[d.id,structuredClone(d)]));
 for(const c of cells){const previous=next.get(c.booking.id),b=structuredClone(previous?.after??c.booking);
  if(previous&&previous.after===null)throw Error('This booking is removed. Undo its removal first.');
  if(c.day===undefined){b.hoursByWeek[c.week]=hours;for(const d of Object.keys(b.hoursByDay??{}))if(d>=c.week&&d<dateShift(c.week,1))delete b.hoursByDay?.[d];}
  else {const date=new Date(Date.parse(c.week)+c.day*86400000).toISOString().slice(0,10),p=getSeaData().practitioners.find(p=>p.employeeId===b.practitionerId);if(!p)throw Error('Person not found.');const offset=Math.round((Date.parse(c.week)-startOfWeek(asOf).getTime())/604800000),days=seaBookingDailyHours(b,offset,p,asOf);b.hoursByDay??={};for(const d of days)b.hoursByDay[d.date]=d.plannedHours;b.hoursByDay[date]=hours;b.hoursByWeek[c.week]=days.reduce((s,d)=>s+(b.hoursByDay?.[d.date]??0),0);}
  next.set(b.id,{id:b.id,before:previous?previous.before:structuredClone(c.booking),after:refreshGridDates(b,asOf)});
 }
 return [...next.values()].filter(d=>!equal(d.before,d.after));
}
export function parseGridPaste(text:string){const rows=text.replace(/\r/g,'').replace(/\n+$/,'').split('\n').map(r=>r.split('\t'));for(const row of rows)for(const raw of row)validGridHours(raw);return rows;}
export type GridAction='hours'|'status'|'activity'|'shift'|'split'|'remove'|'extend'|'end'|'engagement';
export function stageGridAction(drafts:GridDraft[],bookings:SeaBooking[],action:GridAction,value:string,weeks:string[],asOf=new Date()):GridDraft[]{
 if(action==='hours')return stageGridCells(drafts,bookings.flatMap(booking=>weeks.map(week=>({booking,week}))),value,asOf);
 const next=new Map(drafts.map(d=>[d.id,structuredClone(d)]));
 for(const original of bookings){const prior=next.get(original.id),b=structuredClone(prior?.after??original);if(prior?.after===null)continue;
  if(action==='remove'){next.set(b.id,{id:b.id,before:prior?prior.before:original,after:null});continue;}
  if(action==='status'){if(!(SEA_BOOKING_STATUSES as readonly string[]).includes(value))throw Error('Choose a booking status.');b.bookingStatus=value as SeaBookingStatus;b.status=value==='Sold'?'confirmed':'soft-hold';}
  if(action==='activity'){if(!getSeaSettings().activityTypes.includes(value))throw Error('Choose an activity type.');b.activityType=value;}
  if(action==='engagement'){const e=getSeaData().engagements.find(e=>e.id===value);if(!e)throw Error('Choose an engagement.');b.engagementId=e.id;b.engagementCode=e.engagementCode??'';}
  if(action==='shift'){const shift=Number(value);if(!Number.isInteger(shift)||Math.abs(shift)>520)throw Error('Enter a whole number of weeks, within 520.');b.hoursByWeek=Object.fromEntries(Object.entries(b.hoursByWeek).map(([d,h])=>[dateShift(d,shift),h]));if(b.hoursByDay)b.hoursByDay=Object.fromEntries(Object.entries(b.hoursByDay).map(([d,h])=>[dateShift(d,shift),h]));}
  if(['split','extend','end'].includes(action)){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw Error('Choose a valid date.');
   const monday=startOfWeek(new Date(value)).toISOString().slice(0,10),dates=Object.keys(b.hoursByWeek).sort(),first=dates[0],last=dates.at(-1);
   if(action==='split'){if(!first||!last||monday<=first||monday>last)throw Error('Split at a week inside the booking, after its start.');const tail=structuredClone(b);tail.id=crypto.randomUUID();tail.hoursByWeek=Object.fromEntries(Object.entries(b.hoursByWeek).filter(([d])=>d>=monday));tail.hoursByDay=Object.fromEntries(Object.entries(b.hoursByDay??{}).filter(([d])=>d>=monday));b.hoursByWeek=Object.fromEntries(Object.entries(b.hoursByWeek).filter(([d])=>d<monday));b.hoursByDay=Object.fromEntries(Object.entries(b.hoursByDay??{}).filter(([d])=>d<monday));next.set(tail.id,{id:tail.id,before:null,after:refreshGridDates(tail,asOf)});}
   if(action==='extend'){if(!last||monday<last||Date.parse(monday)-Date.parse(last)>520*604800000)throw Error('Extend to a later date within 520 weeks.');const offset=Math.round((Date.parse(last)-startOfWeek(asOf).getTime())/604800000),h=seaBookingWeekHours(b,offset,asOf);for(let d=dateShift(last,1);d<=monday;d=dateShift(d,1))b.hoursByWeek[d]=h;}
   if(action==='end'){if(first&&value<first)throw Error('End on or after the booking starts.');b.hoursByWeek=Object.fromEntries(Object.entries(b.hoursByWeek).filter(([d])=>d<=monday));b.hoursByDay=Object.fromEntries(Object.entries(b.hoursByDay??{}).filter(([d])=>d<=value));if(new Date(value).getUTCDay()!==0){const p=getSeaData().practitioners.find(p=>p.employeeId===b.practitionerId);if(p){const offset=Math.round((Date.parse(monday)-startOfWeek(asOf).getTime())/604800000),days=seaBookingDailyHours(b,offset,p,asOf);b.hoursByDay??={};for(const d of days)b.hoursByDay[d.date]=d.date<=value?d.plannedHours:0;b.hoursByWeek[monday]=days.reduce((s,d)=>s+(b.hoursByDay?.[d.date]??0),0);}}}
  }
  next.set(b.id,{id:b.id,before:prior?prior.before:original,after:refreshGridDates(b,asOf)});
 }
 return [...next.values()].filter(d=>!equal(d.before,d.after));
}
export function overlayGridBookings(bookings:SeaBooking[],drafts:GridDraft[]){const next=new Map(bookings.map(b=>[b.id,b]));for(const d of drafts)if(d.after)next.set(d.id,d.after);else next.delete(d.id);return [...next.values()];}
export function gridEditPlan(drafts:GridDraft[],asOf=new Date()):UploadPlan {
 const data=getSeaData(),ids=new Set(drafts.flatMap(d=>[d.before?.practitionerId,d.after?.practitionerId].filter((id):id is string=>!!id))),lines=overlayGridBookings(data.allocations,drafts).filter(b=>ids.has(b.practitionerId)),weeks=[...new Set(drafts.flatMap(d=>{
  const candidates=[...new Set([d.before,d.after].flatMap(b=>b?[...Object.keys(b.hoursByWeek),...Object.keys(b.hoursByDay??{}).map(d=>startOfWeek(new Date(d)).toISOString().slice(0,10))]:[]))];
  const metadata=d.before?.bookingStatus!==d.after?.bookingStatus||d.before?.activityType!==d.after?.activityType||d.before?.engagementId!==d.after?.engagementId;
  return candidates.filter(w=>metadata||d.before?.hoursByWeek[w]!==d.after?.hoursByWeek[w]||JSON.stringify(Object.entries(d.before?.hoursByDay??{}).filter(([date])=>date>=w&&date<dateShift(w,1)))!==JSON.stringify(Object.entries(d.after?.hoursByDay??{}).filter(([date])=>date>=w&&date<dateShift(w,1))));
 }))].sort();
 const headers=['Engagement Code','Employee ID','Activity Type','Booking Status',...weeks.map(uploadWeekLabel)],mapping=Object.fromEntries(headers.map(h=>[h,h])),sheet:UploadSheet={name:'Master Schedule',headers,rows:lines.map(b=>[b.engagementCode,b.practitionerId,b.activityType,b.bookingStatus,...weeks.map(date=>String(seaBookingWeekHours(b,Math.round((Date.parse(date)-startOfWeek(asOf).getTime())/604800000),asOf)))])};
 const issues=sheet.rows.length<=2000?validateUploadSheet(sheet,mapping,asOf,data).filter(i=>i.severity==='Warning'):[];
 for(const [index,d] of drafts.entries())if(d.after)try{validateSeaBooking(d.after,getSeaSettings().activityTypes);}catch(e){issues.push({severity:'Error',sheet:sheet.name,row:index+1,rowIndex:index,column:'Booking',columnIndex:0,value:d.after.role,fix:e instanceof Error?e.message:'Check booking.'});}
 return {kind:'schedule',changes:drafts,issues,rows:drafts.length,skipped:0,weeks,preview:[],bands:[],people:ids.size,added:0,removed:0,engagements:new Set(drafts.flatMap(d=>[d.before?.engagementId,d.after?.engagementId]).filter(Boolean)).size};
}
export function gridChangeCount(drafts:GridDraft[]){return drafts.reduce((sum,d)=>sum+Math.max(1,[...new Set([...Object.keys(d.before?.hoursByWeek??{}),...Object.keys(d.after?.hoursByWeek??{})])].filter(w=>d.before?.hoursByWeek[w]!==d.after?.hoursByWeek[w]).length),0);}