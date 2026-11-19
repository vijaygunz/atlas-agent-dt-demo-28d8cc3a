import { seaLevel } from './sea-levels';
/** SEA-only browser-local history. No AP arrays or hosted records are changed. */
import { createLocalList } from './local-store';
import { generateSeaData, getSeaData, type SeaDataset, type SeaPractitioner } from './sea-seed';
import { seaBookingWeekHours, seaWeeklyCapacity, validateSeaBooking, type SeaBooking } from './sea-bookings';
import { startOfWeek, weekAt } from './calendar';
import { getPersona } from './session';
import { seaBookingEdits, seaChangeHistory, seaTransfers, recordSeaChange, type SeaChangeSource, type SeaTransfer } from './sea-history-store';
import { getSeaSettings } from './sea-settings';
import { seaSourceRows } from './sea-source-store';

export interface SeaTimesheetActual { employeeId:string; engagementCode:string; week:string; actualHours:number }
export interface SeaForecastSnapshot {
  id:string; capturedWeek:string; capturedAt:string; employeeId:string; engagementCode:string;
  week:string; forecastHours:number; capacityHours:number; country:string; level:string;
}
export interface SeaHistorySeed { actuals:SeaTimesheetActual[]; snapshots:SeaForecastSnapshot[]; transfers:SeaTransfer[]; asOf:string }
export const seaActualEdits=createLocalList<SeaTimesheetActual>('atlas-sea-actuals');
export const seaForecastSnapshots=createLocalList<SeaForecastSnapshot>('atlas-sea-forecast-snapshots');
export const seaHistoryBaseline=createLocalList<{id:string;asOf:string}>('atlas-sea-history-baseline');
const dateOnly=(d:Date)=>d.toISOString().slice(0,10);
const round=(n:number)=>Math.round(n*100)/100;
const hash=(text:string)=>{let n=2166136261;for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};
function requireEditor(){const user=getPersona();if(!user?.profileId||!['sea-scheduler','sea-rm-lead','sea-admin'].includes(user.profileId))throw Error('A SEA scheduling persona is required.');return user;}
function validDate(s:string){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&dateOnly(new Date(s))===s;}
function byPerson(data:SeaDataset){const map=new Map<string,SeaBooking[]>();for(const b of data.allocations){const list=map.get(b.practitionerId)??[];list.push(b);map.set(b.practitionerId,list);}return map;}

/** Generate once, separately from the fast roster seed. Historical snapshots never read later booking edits. */
export function generateSeaHistory(data:SeaDataset,asOf=new Date()):SeaHistorySeed {
  const snapshots:SeaForecastSnapshot[]=[],actuals:SeaTimesheetActual[]=[],bookings=byPerson(data),people=new Map(data.practitioners.map(p=>[p.employeeId,p]));
  const personWeeks:{key:string;total:number;rows:SeaForecastSnapshot[]}[]=[];
  for(let offset=-26;offset<=0;offset++){
    const week=weekAt(offset,asOf).startDate;
    for(const p of data.practitioners){
      const lines=bookings.get(p.employeeId)??[],capacity=seaWeeklyCapacity(p,offset,[],asOf);
      const totals=new Map<string,number>();
      for(const b of lines){const hours=seaBookingWeekHours(b,offset,asOf);if(hours)totals.set(b.engagementCode,(totals.get(b.engagementCode)??0)+hours);}
      // A zero row keeps bench capacity in denominators; it is not a fabricated engagement.
      if(!totals.size)totals.set('',0);
      const rows=[...totals].map(([engagementCode,forecastHours]):SeaForecastSnapshot=>({id:`${week}:${p.employeeId}:${engagementCode}:${week}`,capturedWeek:week,capturedAt:`${week}T00:00:00Z`,employeeId:p.employeeId,engagementCode,week,forecastHours,capacityHours:capacity.capacityHours,country:p.homeCountry,level:p.levelBand}));
      snapshots.push(...rows);
      personWeeks.push({key:`${p.employeeId}:${week}`,total:rows.reduce((s,r)=>s+r.forecastHours,0),rows});
    }
  }
  const completed=personWeeks.filter(pw=>pw.rows[0]?.week!==weekAt(0,asOf).startDate);
  const selected=new Set(completed.filter(pw=>pw.total>=4).sort((a,b)=>hash(a.key)-hash(b.key)).slice(0,Math.round(completed.length*0.08)).map(pw=>pw.key));
  for(const pw of personWeeks){
    const current=pw.rows[0]?.week===weekAt(0,asOf).startDate;
    const deficit=selected.has(pw.key)?Math.min(pw.total,4+hash(pw.key)%5):0;
    const p=people.get(pw.rows[0]?.employeeId??'');
    const capacity=p&&current?seaWeeklyCapacity(p,0,[],asOf):undefined;
    const elapsed=capacity?.days.filter(d=>d.date<=dateOnly(asOf)).reduce((s,d)=>s+d.capacityHours,0)??0;
    const fraction=current?(capacity?.capacityHours?elapsed/capacity.capacityHours:0):1;
    for(const r of pw.rows)actuals.push({employeeId:r.employeeId,engagementCode:r.engagementCode,week:r.week,actualHours:round((pw.total?r.forecastHours*(pw.total-deficit)/pw.total:0)*fraction)});
  }
  const p=data.practitioners.find(p=>p.employeeId==='SEA-100003');
  const transfers:SeaTransfer[]=p?[{id:'sea-transfer-example',employeeId:p.employeeId,fromEntity:p.entity,toEntity:p.entity,fromOffice:p.office,toOffice:'Singapore · East office',fromCountry:p.homeCountry,toCountry:p.homeCountry,date:weekAt(-8,asOf).startDate}]:[];
  return {actuals,snapshots,transfers,asOf:dateOnly(asOf)};
}
let history:SeaHistorySeed|undefined;
export function getSeaHistory(){
  if(!history){
    const baseline=seaHistoryBaseline.all()[0]??{id:'baseline',asOf:new Date().toISOString()};
    if(!seaHistoryBaseline.all().length)seaHistoryBaseline.set([baseline]);
    // Reconstruct from the pristine anchored seed, never from edited live bookings on reload.
    history=generateSeaHistory(generateSeaData(new Date(baseline.asOf)),new Date(baseline.asOf));
    if(!seaTransfers.all().some(t=>t.id==='sea-transfer-example'))seaTransfers.set([...history.transfers,...seaTransfers.all()]);
  }
  return history;
}
export function getSeaActuals(){const merged=new Map(getSeaHistory().actuals.map(r=>[`${r.employeeId}:${r.engagementCode}:${r.week}`,r]));for(const r of seaActualEdits.all())merged.set(`${r.employeeId}:${r.engagementCode}:${r.week}`,r);for(const row of seaSourceRows.all().filter(r=>r.source==='actuals')){const v=row.values,r={employeeId:v['Employee ID']??'',engagementCode:v['Engagement Code']??'',week:v['Week']??'',actualHours:Number(v['Actual Hours'])};merged.set(`${r.employeeId}:${r.engagementCode}:${r.week}`,r);}return [...merged.values()];}
export function getSeaForecastSnapshots(){return [...getSeaHistory().snapshots,...seaForecastSnapshots.all().map(r=>({...r,level:seaLevel(r.level)}))];}
export function saveSeaActuals(rows:SeaTimesheetActual[]){
  requireEditor();const d=getSeaData();const ids=new Set(d.practitioners.map(p=>p.employeeId)),codes=new Set(d.engagements.map(e=>e.engagementCode));
  for(const r of rows)if(!ids.has(r.employeeId)||!codes.has(r.engagementCode)||!validDate(r.week)||new Date(r.week).getUTCDay()!==1||!Number.isFinite(r.actualHours)||r.actualHours<0)throw Error('Check employee, engagement, Monday week and non-negative actual hours.');
  const merged=new Map(seaActualEdits.all().map(r=>[`${r.employeeId}:${r.engagementCode}:${r.week}`,r]));for(const r of rows)merged.set(`${r.employeeId}:${r.engagementCode}:${r.week}`,structuredClone(r));seaActualEdits.set([...merged.values()]);
}

/** Explicit weekly capture: immutable and idempotent. No simulated background job. */
export function captureSeaForecast(asOf=new Date()){
  requireEditor();const capturedWeek=dateOnly(startOfWeek(asOf)),data=getSeaData(),groups=byPerson(data),existing=new Set(getSeaForecastSnapshots().map(r=>r.id));const next:SeaForecastSnapshot[]=[];
  for(let offset=0;offset<12;offset++)for(const p of data.practitioners){
    const week=weekAt(offset,asOf).startDate,capacityHours=seaWeeklyCapacity(p,offset,[],asOf).capacityHours,totals=new Map<string,number>();
    for(const line of seaWeeklyCapacity(p,offset,groups.get(p.employeeId)??[],asOf).lines){if(line.hours)totals.set(line.booking.engagementCode,(totals.get(line.booking.engagementCode)??0)+line.hours);}if(!totals.size)totals.set('',0);
    for(const [engagementCode,forecastHours] of totals){const id=`${capturedWeek}:${p.employeeId}:${engagementCode}:${week}`;if(!existing.has(id))next.push({id,capturedWeek,capturedAt:asOf.toISOString(),employeeId:p.employeeId,engagementCode,week,forecastHours,capacityHours,country:p.homeCountry,level:p.levelBand});}
  }
  seaForecastSnapshots.set([...seaForecastSnapshots.all(),...next]);return next;
}
export function saveSeaBookingBatch(changes:{id:string;value:SeaBooking|null}[],source:SeaChangeSource='grid edit'){
  getSeaHistory();
  const user=requireEditor(),data=getSeaData(),ids=new Set(data.practitioners.map(p=>p.employeeId)),codes=new Map(data.engagements.map(e=>[e.id,e.engagementCode]));
  if(new Set(changes.map(c=>c.id)).size!==changes.length)throw Error('Each booking can occur only once in a batch.');
  for(const c of changes){if(c.value){validateSeaBooking(c.value,getSeaSettings().activityTypes);if(c.value.id!==c.id||!ids.has(c.value.practitionerId)||codes.get(c.value.engagementId)!==c.value.engagementCode)throw Error('Use the canonical SEA employee ID and linked engagement code.');}else if(!data.allocations.some(b=>b.id===c.id))throw Error('Booking not found.');}
  const edits=new Map(seaBookingEdits.all().map(e=>[e.id,e]));
  for(const c of changes){const previous=data.allocations.find(b=>b.id===c.id)??null;recordSeaChange('booking',previous,c.value,user.name,source);edits.set(c.id,structuredClone(c));}
  seaBookingEdits.set([...edits.values()]);getSeaData();
}
export function transferSeaEmployee(next:Omit<SeaTransfer,'id'|'fromEntity'|'fromOffice'|'fromCountry'>){
  getSeaHistory();
  requireEditor();const p=getSeaData().practitioners.find(p=>p.employeeId===next.employeeId);if(!p)throw Error('Employee not found.');
  if(!validDate(next.date)||!next.toEntity.trim()||!next.toOffice.trim()||!getSeaData().practitioners.some(p=>p.homeCountry===next.toCountry))throw Error('Choose a valid transfer date, entity, office and SEA country.');
  const prior=[...seaTransfers.all()].filter(t=>t.employeeId===p.employeeId).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
  if(prior&&next.date<prior.date)throw Error('Transfers must be added in date order.');
  const row:SeaTransfer={...next,id:crypto.randomUUID(),fromEntity:prior?.toEntity??p.entity,fromOffice:prior?.toOffice??p.office,fromCountry:prior?.toCountry??p.homeCountry};
  seaTransfers.set([...seaTransfers.all(),row]);getSeaData();return row;
}
export function seaEmployeeHistory(employeeId:string){getSeaHistory();return {profile:getSeaData().practitioners.find(p=>p.employeeId===employeeId),bookings:getSeaData().allocations.filter(b=>b.practitionerId===employeeId),actuals:getSeaActuals().filter(r=>r.employeeId===employeeId),forecasts:getSeaForecastSnapshots().filter(r=>r.employeeId===employeeId),changes:seaChangeHistory.all().filter(r=>r.employeeId===employeeId||r.kind==='booking'&&((r.previousValue as SeaBooking|null)?.practitionerId===employeeId||(r.newValue as SeaBooking|null)?.practitionerId===employeeId)||r.kind==='role'&&[(r.previousValue as import('./sea-role-types').SeaRole|null)?.assignedPersonId,(r.newValue as import('./sea-role-types').SeaRole|null)?.assignedPersonId].includes(employeeId)),transfers:seaTransfers.all().filter(r=>r.employeeId===employeeId)};}

export function seaForecastVsActual(capturedWeek?:string){
  const actuals=new Map(getSeaActuals().map(r=>[`${r.employeeId}:${r.engagementCode}:${r.week}`,r.actualHours]));
  return getSeaForecastSnapshots().filter(r=>!capturedWeek||r.capturedWeek===capturedWeek).map(r=>{const actualHours=actuals.get(`${r.employeeId}:${r.engagementCode}:${r.week}`);return {...r,actualHours,varianceHours:actualHours===undefined?undefined:actualHours-r.forecastHours};});
}
export type SeaUtilisationPeriod='year to date'|'period to date'|'week to date'|'next 12 weeks';
export interface SeaUtilisation { country:string;level:string;hours:number;capacityHours:number;utilisationPct:number;employeeCount:number;from:string;to:string }
/** PTD defaults to the calendar month. YTD is calendar year; incomplete coverage is explicit. */
export function getSeaUtilisation(period:SeaUtilisationPeriod,asOf=new Date(),periodStart?:string){
  const to=dateOnly(asOf),from=period==='year to date'?`${asOf.getUTCFullYear()}-01-01`:period==='period to date'?periodStart??`${to.slice(0,7)}-01`:dateOnly(startOfWeek(asOf));
  if(!validDate(from)||from>to)throw Error('Choose a valid period start on or before today.');
  const data=getSeaData(),groups=byPerson(data),actuals=getSeaActuals(),frozen=getSeaHistory().snapshots,people=new Map(data.practitioners.map(p=>[p.employeeId,p]));
  const rows=new Map<string,SeaUtilisation&{employees:Set<string>}>();
  const add=(employeeId:string,country:string,level:string,hours:number,capacityHours:number)=>{const key=`${country}:${level}`,r=rows.get(key)??{country,level,hours:0,capacityHours:0,utilisationPct:0,employeeCount:0,from,to:period==='next 12 weeks'?weekAt(11,asOf).startDate:to,employees:new Set<string>()};r.hours+=hours;r.capacityHours+=capacityHours;r.employees.add(employeeId);rows.set(key,r);};
  if(period==='next 12 weeks')for(let w=0;w<12;w++)for(const p of data.practitioners){const a=seaWeeklyCapacity(p,w,groups.get(p.employeeId)??[],asOf);add(p.employeeId,p.homeCountry,p.levelBand,a.bookedHours,a.capacityHours);}
  else {
    const hours=new Map<string,number>();for(const r of actuals)hours.set(`${r.employeeId}:${r.week}`,(hours.get(`${r.employeeId}:${r.week}`)??0)+r.actualHours);
    const seen=new Set<string>();
    for(const r of frozen){const key=`${r.employeeId}:${r.week}`;if(seen.has(key))continue;seen.add(key);const weekEnd=new Date(r.week);weekEnd.setUTCDate(weekEnd.getUTCDate()+6);if(r.week>to||dateOnly(weekEnd)<from)continue;
      const p=people.get(r.employeeId);if(!p)continue;
      const historical={...p,homeCountry:r.country,country:r.country} as SeaPractitioner;
      const capacity=seaWeeklyCapacity(historical,Math.round((Date.parse(r.week)-startOfWeek(asOf).getTime())/604800000),[],asOf);
      const available=capacity.days.filter(d=>d.date>=from&&d.date<=to).reduce((s,d)=>s+d.capacityHours,0);
      // Weekly actuals crossing a month/year boundary are prorated by contracted capacity, not calendar days.
      const fullElapsed=capacity.days.filter(d=>d.date<=to).reduce((s,d)=>s+d.capacityHours,0);
      add(r.employeeId,r.country,r.level,(hours.get(key)??0)*(fullElapsed?available/fullElapsed:0),available);
    }
  }
  return {period,coverageStart:frozen[0]?.week,partialCoverage:period!=='next 12 weeks'&&!!frozen[0]&&from<frozen[0].week,weeklyActualsProrated:true,rows:[...rows.values()].map(({employees,...r})=>({...r,hours:round(r.hours),capacityHours:round(r.capacityHours),employeeCount:employees.size,utilisationPct:r.capacityHours?round(r.hours/r.capacityHours*100):0}))};
}