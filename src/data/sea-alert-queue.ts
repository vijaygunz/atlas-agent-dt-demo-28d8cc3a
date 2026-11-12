/** SEA Dashboard & Alerts queue: browser-local triage state and one-click fixes routed through the shared grid-edit batch path. */
import { createLocalList } from './local-store';
import { getSeaData, SEA_PERSONAS } from './sea-seed';
import { getSeaAlerts, type SeaAlert } from './sea-alerts';
import { getSeaAlertRules } from './sea-settings';
import { seaWeeklyCapacity, type SeaBooking } from './sea-bookings';
import { stageGridCells, gridEditPlan, type GridDraft, type EditCell } from './sea-grid-edit';
import { applySeaUpload, type ImportBatch } from './sea-upload-apply';
import { weekAt } from './calendar';
import { getPersona } from './session';
import { auditEvents } from './seed';

export interface SeaAlertState { id:string; assignee?:string; snoozedUntil?:number; resolved?:{reason:string;by:string;time:number}; firstSeen:number }
export const seaAlertStates=createLocalList<SeaAlertState>('atlas-sea-alert-states');
export const SEA_TEAMMATES=SEA_PERSONAS.map(p=>p.name);

const actor=()=>getPersona()?.name??'SEA Scheduler';
function upsert(id:string,patch:Partial<SeaAlertState>){const all=seaAlertStates.all(),prev=all.find(s=>s.id===id);seaAlertStates.set([...all.filter(s=>s.id!==id),{firstSeen:Date.now(),...prev,...patch,id}]);}
function audit(action:string,outcome:string){auditEvents.push({id:crypto.randomUUID(),timestamp:new Date().toISOString(),agent:actor(),action,dataAccessed:['sea.alerts'],outcome,humanOverride:false});}

export function assignSeaAlert(a:SeaAlert,assignee:string){if(!SEA_TEAMMATES.includes(assignee as never))throw Error('Choose a teammate.');upsert(a.id,{assignee});audit('SEA alert assigned',`${a.kind}: ${a.text} Assigned to ${assignee}.`);}
export function snoozeSeaAlert(a:SeaAlert,days:number,now=Date.now()){if(!(days>0))throw Error('Choose a snooze length.');upsert(a.id,{snoozedUntil:now+days*86400000});audit('SEA alert snoozed',`${a.kind}: ${a.text} Snoozed ${days} day(s).`);}
export function resolveSeaAlert(a:SeaAlert,reason:string,now=Date.now()){const r=reason.trim();if(!r)throw Error('Enter a reason to resolve this alert.');upsert(a.id,{resolved:{reason:r,by:actor(),time:now}});audit('SEA alert resolved',`${a.kind}: ${a.text} Reason: ${r}.`);}

let idxSrc:unknown=null,idx=new Map<string,SeaAlertState>();
function stateIndex(){const all=seaAlertStates.all();if(all!==idxSrc){idxSrc=all;idx=new Map(all.map(s=>[s.id,s]));}return idx;}
/** Records first-seen time so card age survives reloads. Role alerts age from the role start instead. */
export function seaAlertAgeDays(a:SeaAlert,now=Date.now()){
 if(a.ruleId==='overdue-demand')return a.observed;
 const s=stateIndex().get(a.id);return s?Math.max(0,Math.floor((now-s.firstSeen)/86400000)):0;
}
export function markSeaAlertsSeen(ids:string[],now=Date.now()){const all=seaAlertStates.all(),known=stateIndex(),fresh=ids.filter(id=>!known.has(id));if(fresh.length)seaAlertStates.set([...all,...fresh.map(id=>({id,firstSeen:now}))]);}

export interface SeaAlertGroup { ruleId:SeaAlert['ruleId']; name:string; severity:SeaAlert['severity']; alerts:SeaAlert[] }
/** Open alerts (not resolved, not snoozed) grouped by rule, High severity first, then by size. */
export function getSeaAlertQueue(filter?:Parameters<typeof getSeaAlerts>[0],now=Date.now(),alerts=getSeaAlerts(filter)):SeaAlertGroup[]{
 const states=new Map(seaAlertStates.all().map(s=>[s.id,s]));
 const open=alerts.filter(a=>{const s=states.get(a.id);return !s?.resolved&&!(s?.snoozedUntil&&s.snoozedUntil>now);});
 const rank={High:0,Medium:1,Low:2},groups=new Map<string,SeaAlertGroup>();
 for(const a of open){const g=groups.get(a.ruleId)??{ruleId:a.ruleId,name:a.kind,severity:a.severity,alerts:[]};g.alerts.push(a);groups.set(a.ruleId,g);}
 const order=getSeaAlertRules().map(r=>r.id);
 return [...groups.values()].sort((x,y)=>rank[x.severity]-rank[y.severity]||order.indexOf(x.ruleId)-order.indexOf(y.ruleId));
}

export type SeaAlertFix='reduce-40'|'fit-capacity'|'clear-holiday';
export function seaAlertFixes(a:SeaAlert):SeaAlertFix[]{
 if(a.ruleId==='overallocated')return ['reduce-40'];
 if(a.ruleId==='overlap')return a.date?['clear-holiday']:['fit-capacity'];
 if(a.ruleId==='leave-holiday')return ['clear-holiday'];
 return [];
}
const half=(n:number)=>Math.max(0,Math.floor(n*2)/2);

/** Plans the fix as grid-edit drafts, so it shares validation, change history, alert refresh and 24-hour undo. */
export function planSeaAlertFix(a:SeaAlert,fix:SeaAlertFix,asOf=new Date()):GridDraft[]{
 const data=getSeaData(),p=data.practitioners.find(x=>x.employeeId===a.employeeId);if(!p)throw Error('This alert has no person to fix.');
 const bookings=data.allocations.filter(b=>b.practitionerId===p.employeeId),cap=seaWeeklyCapacity(p,a.week,bookings,asOf),week=weekAt(a.week,asOf).startDate;
 const cells:{cell:EditCell;hours:number}[]=[];
 if(fix==='clear-holiday'){
  if(!a.date)throw Error('This alert has no date.');
  const day=cap.days.find(d=>d.date===a.date);if(!day)throw Error('Day not found.');
  let excess=cap.lines.reduce((s,l)=>s+(l.daily.find(d=>d.date===a.date)?.bookedHours??0),0)-day.availableHours;
  const dayIndex=Math.round((Date.parse(a.date)-Date.parse(week))/86400000);
  for(const l of [...cap.lines].sort((x,y)=>(x.booking.bookingStatus==='Sold'?1:0)-(y.booking.bookingStatus==='Sold'?1:0))){if(excess<=0)break;const h=l.daily.find(d=>d.date===a.date)?.bookedHours??0;if(h<=0)continue;const cut=Math.min(h,excess);cells.push({cell:{booking:l.booking,week,day:dayIndex},hours:half(h-cut)});excess-=cut;}
 } else {
  const billableOnly=fix==='reduce-40',lines=cap.lines.filter(l=>!billableOnly||l.booking.activityType==='Billable');
  const target=billableOnly?a.threshold:cap.capacityHours-cap.leaveHours;
  let excess=lines.reduce((s,l)=>s+l.hours,0)-target;
  // Trim least-certain, then largest bookings first so Sold work is protected.
  const order=[...lines].sort((x,y)=>(x.booking.bookingStatus==='Sold'?1:0)-(y.booking.bookingStatus==='Sold'?1:0)||y.hours-x.hours);
  for(const l of order){if(excess<=0)break;const cut=Math.min(l.hours,Math.ceil(excess*2)/2);cells.push({cell:{booking:l.booking,week},hours:half(l.hours-cut)});excess-=cut;}
 }
 if(!cells.length)throw Error('Nothing to change; the schedule already fits.');
 let drafts:GridDraft[]=[];for(const c of cells)drafts=stageGridCells(drafts,[c.cell],String(c.hours),asOf);return drafts;
}
export const SEA_FIX_LABEL:Record<SeaAlertFix,string>={'reduce-40':'Reduce to 40h','fit-capacity':'Reduce to available hours','clear-holiday':'Remove hours on the holiday'};
export function applySeaAlertFix(a:SeaAlert,fix:SeaAlertFix,asOf=new Date()):ImportBatch{
 const drafts=planSeaAlertFix(a,fix,asOf),plan=gridEditPlan(drafts,asOf);
 const batch=applySeaUpload(plan,`Alert fix · ${SEA_FIX_LABEL[fix]} · ${a.person??a.kind}`,0,'grid edit');
 audit('SEA alert fixed',`${a.kind}: ${a.text} ${SEA_FIX_LABEL[fix]} applied as batch ${batch.id}.`);
 return batch;
}
export type { SeaBooking };
