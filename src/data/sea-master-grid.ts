import { normaliseMasterLevelOrder } from './sea-levels';
import { getSeaSettings } from './sea-settings';
import { createLocalList } from './local-store';
import { seaWeeklyCapacity,type SeaBooking } from './sea-bookings';
import { seaChangeHistory,type SeaChange } from './sea-history-store';
import { weekAt,startOfWeek } from './calendar';
import type { SeaPractitioner } from './sea-seed';
import type { SeaRole } from './sea-role-types';
import type { SeaFilters } from './sea-workspace';
export type GridGrouping='none'|'engagement'|'country'|'level';
export interface GridSort {column:string;direction:'asc'|'desc'}
export interface GridView {id:string;user:string;name:string;group:GridGrouping;zoom:'week'|'day';week:string;history:boolean;filters:SeaFilters}
export const seaGridViews=createLocalList<GridView>('atlas-sea-master-grid-views');
export type GridRow={key:string;kind:'group';label:string}|{key:string;kind:'person'|'booking'|'ended';person:SeaPractitioner;bookings:SeaBooking[];booking?:SeaBooking;role?:SeaRole;group:string};
export function gridWeeks(history:boolean,asOf=new Date()){return Array.from({length:history?20:12},(_,i)=>weekAt(i-(history?8:0),asOf));}
export function gridRows(people:SeaPractitioner[],bookings:SeaBooking[],roles:SeaRole[],group:GridGrouping,expanded:Set<string>,history:boolean,engagementNames:Map<string,string>,sort?:GridSort):GridRow[]{
 const order=normaliseMasterLevelOrder(getSeaSettings().masterScheduleLevelOrder),rank=(level:string)=>{const i=order.indexOf(level);return i<0?order.length:i;};
 const byPerson=new Map<string,SeaBooking[]>();for(const b of bookings){if(!history&&b.endWeek<0)continue;const list=byPerson.get(b.practitionerId)??[];list.push(b);byPerson.set(b.practitionerId,list);}
 const buckets=new Map<string,{person:SeaPractitioner;bookings:SeaBooking[]}[]>();
 for(const person of people){const lines=byPerson.get(person.employeeId)??[],groups=group==='engagement'?[...new Set(lines.map(b=>b.engagementId))]:[group==='country'?person.homeCountry:group==='level'?person.levelBand:''];if(!groups.length)groups.push('Unassigned');for(const g of groups){const list=buckets.get(g)??[];list.push({person,bookings:group==='engagement'?lines.filter(b=>b.engagementId===g):lines});buckets.set(g,list);}}
 const result:GridRow[]=[];
 for(const [g,list] of [...buckets].sort(([a],[b])=>group==='level'?rank(a)-rank(b):a.localeCompare(b))){
  const values=new Map<string,string|number>();
  const value=(row:typeof list[number]):string|number=>{const cached=values.get(row.person.id);if(cached!==undefined)return cached;const p=row.person;let result:string|number;
   if(sort?.column==='name')result=p.name;else if(sort?.column==='employeeId')result=p.employeeId;else if(sort?.column==='country')result=p.homeCountry;else if(sort?.column==='level')result=rank(p.levelBand);else if(sort?.column==='hours')result=p.contractedFte*40;
   else {const [,date,day]=sort?.column.split(':')??[],columns=sort?.column.startsWith('week:')&&date?[{date,day:day?Number(day):undefined}]:gridWeeks(history).map(w=>({date:w.startDate,day:undefined}));result=columns.reduce((n,c)=>{const cell=gridCell(p,row.bookings,c.date,c.day);return n+(sort?.column==='remaining'?cell.remaining:cell.booked);},0);}
   values.set(p.id,result);return result;};
  list.sort((a,b)=>{if(sort){const av=value(a),bv=value(b),comparison=typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv));return comparison*(sort.direction==='asc'?1:-1)||a.person.name.localeCompare(b.person.name);}return rank(a.person.levelBand)-rank(b.person.levelBand)||a.person.name.localeCompare(b.person.name);});
  if(group!=='none')result.push({key:`group:${g}`,kind:'group',label:group==='engagement'?engagementNames.get(g)??g:g});for(const {person,bookings:lines} of list){const key=`${g}:${person.employeeId}`;result.push({key,kind:'person',person,bookings:lines,group:g});if(expanded.has(key)){for(const b of lines)result.push({key:`${key}:${b.id}`,kind:'booking',person,bookings:[b],booking:b,group:g});if(history)for(const r of roles.filter(r=>r.status==='ended'&&r.assignedPersonId===person.employeeId&&(group!=='engagement'||r.engagementId===g)))result.push({key:`${key}:ended:${r.id}`,kind:'ended',person,bookings:[],role:r,group:g});}}
 }
 return result;
}
export function gridCell(person:SeaPractitioner,bookings:SeaBooking[],week:string,day?:number,asOf=new Date()){
 const offset=Math.round((Date.parse(week)-startOfWeek(asOf).getTime())/604800000),h=seaWeeklyCapacity(person,offset,bookings,asOf),d=day===undefined?undefined:h.days[day];
 const billable=day===undefined?h.breakdown.filter(b=>b.activityType==='Billable').reduce((s,b)=>s+b.hours,0):h.lines.filter(l=>l.booking.activityType==='Billable').reduce((s,l)=>s+(l.daily[day]?.bookedHours??0),0);
 const booked=d?.bookedHours??h.bookedHours,capacity=d?.availableHours??Math.max(0,h.capacityHours-h.leaveHours),removed=d?.removedHours??h.removedHours;
 const relevantDays=d?[d]:h.days,holiday=relevantDays.some(d=>d.holidayHours>0),leave=relevantDays.some(d=>d.approvedLeaveHours>0);
 return {booked,capacity,remaining:Math.max(0,capacity-booked),billable,nonBillable:booked-billable,removed,holiday,leave,status:h.bookingStatus,percent:capacity?booked/capacity*100:booked?Infinity:0,day:d};
}
export function gridHistory(employeeId:string,bookingId:string|undefined,week:string,day?:number):SeaChange[]{const date=day===undefined?undefined:new Date(Date.parse(week)+day*86400000).toISOString().slice(0,10);return seaChangeHistory.all().filter(c=>c.kind==='booking'&&c.employeeId===employeeId&&(!bookingId||c.recordId===bookingId)&&[c.previousValue,c.newValue].some(v=>{const b=v as SeaBooking|null;return b&&(date?Object.hasOwn(b.hoursByDay??{},date)||Object.hasOwn(b.hoursByWeek,week):Object.hasOwn(b.hoursByWeek,week)||Object.keys(b.hoursByDay??{}).some(d=>d>=week&&d<new Date(Date.parse(week)+604800000).toISOString().slice(0,10)));})).sort((a,b)=>b.time.localeCompare(a.time));}