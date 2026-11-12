import { SEA_LEVELS, seaLevel, seaLevelText, SEA_LEVEL_WARNING } from './sea-levels';
import { getSeaData } from './sea-seed';
import { getSeaOpportunities,seaRoleEdits } from './sea-opportunities';
import { seaImportedRoles,seaImportedBands } from './sea-import-store';
import { seaBookingEdits,recordSeaChange,type SeaChangeSource } from './sea-history-store';
import { createLocalList } from './local-store';
import { getPersona } from './session';
import { startOfWeek,weekAt } from './calendar';
import { seaWeeklyCapacity,SEA_BOOKING_STATUSES,type SeaBooking,type SeaBookingStatus } from './sea-bookings';
import { validateUploadSheet,weekFromHeader,seaUploadMappings,type UploadSheet,type UploadMapping,type UploadMode,type UploadIssue } from './sea-schedule-upload';
import type { SeaRole } from './sea-role-types';
import { getSeaAlerts } from './sea-alerts';
import { auditEvents } from './seed';
export const ROLE_UPLOAD_FIELDS=['Engagement Code','Role','Level','Skills','Win Band','Start','End','Hours per Week'];
export type ImportKind='schedule'|'roles';
type Change={id:string;before:SeaBooking|SeaRole|null;after:SeaBooking|SeaRole|null};
export interface UploadPlan {kind:ImportKind;changes:Change[];issues:UploadIssue[];rows:number;skipped:number;weeks:string[];preview:{person:string;employeeId:string;week:string;before:number;after:number}[];bands:{id:string;before:SeaBookingStatus;after:SeaBookingStatus}[];people:number;added:number;removed:number;engagements:number}
export interface ImportBatch {id:string;name:string;kind:ImportKind;time:number;user:string;elapsed:number;plan:UploadPlan;undone:boolean;alerts:number;priorRoleEdits:SeaRole[];priorBands:{id:string;value:SeaBookingStatus}[];source?:SeaChangeSource}
export const seaImportBatches=createLocalList<ImportBatch>('atlas-sea-import-batches');
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const editor=()=>{const p=getPersona();if(!p||!['sea-scheduler','sea-admin','sea-rm-lead'].includes(p.profileId??''))throw Error('Only the SEA central team can apply uploads.');return p;};
const rawValue=(sheet:UploadSheet,mapping:UploadMapping,row:string[],field:string)=>(row[sheet.headers.findIndex(h=>mapping[h]===field)]??'').trim();
const value=(sheet:UploadSheet,mapping:UploadMapping,row:string[],field:string)=>field==='Level'?seaLevel(rawValue(sheet,mapping,row,field)):field==='Role'?seaLevelText(rawValue(sheet,mapping,row,field)):rawValue(sheet,mapping,row,field);
export function roleUploadMapping(headers:string[]){const saved=seaUploadMappings.all().find(m=>m.id===JSON.stringify(headers))?.mapping;return Object.fromEntries(headers.map(h=>[h,saved?.[h]??ROLE_UPLOAD_FIELDS.find(f=>f.toLowerCase()===h.trim().toLowerCase())??'Ignore']));}
export function roleUploadSample():UploadSheet {const data=getSeaData(),e=data.engagements[0],p=data.practitioners[0];return {name:'Roles',headers:ROLE_UPLOAD_FIELDS,rows:[[e?.engagementCode??'','Delivery support',p?.levelBand??'Intern',p?.skills.slice(0,2).join('; ')??'','High Win',weekAt(1).startDate,weekAt(5).startDate,'24']]};}
export function validateRoleUpload(sheet:UploadSheet,mapping:UploadMapping):UploadIssue[]{
 const issues:UploadIssue[]=[],d=getSeaData();
 const add=(r:number,field:string,v:string,fix:string)=>issues.push({severity:'Error',sheet:sheet.name,row:r+2,rowIndex:r,column:field,columnIndex:sheet.headers.findIndex(h=>mapping[h]===field),value:v,fix});
 if(sheet.rows.length>2000)throw Error('Upload at most 2,000 rows.');
 for(const f of ROLE_UPLOAD_FIELDS)if(!Object.values(mapping).includes(f))add(0,f,'',`Map a column to ${f}.`);
 if(issues.length)return issues;
 const seen=new Set<string>(),bands=new Map<string,string>();
 sheet.rows.forEach((row,r)=>{const v=(f:string)=>value(sheet,mapping,row,f),code=v('Engagement Code'),key=`${code}|${v('Role').toLowerCase()}|${v('Level')}`;
 if(!d.engagements.some(e=>e.engagementCode===code))add(r,'Engagement Code',code,'Use an existing SEA Engagement Code.');
 if(!v('Role'))add(r,'Role','','Enter a role name.');
 if(!(SEA_LEVELS as readonly string[]).includes(v('Level')))add(r,'Level',v('Level'),'Use '+SEA_LEVELS.join(', ')+'.');
 for(const field of ['Level','Role'])if(/\bGraduate\b/i.test(rawValue(sheet,mapping,row,field)))issues.push({severity:'Warning',sheet:sheet.name,row:r+2,rowIndex:r,column:field,columnIndex:sheet.headers.findIndex(h=>mapping[h]===field),value:'Intern',fix:SEA_LEVEL_WARNING});
 if(!(SEA_BOOKING_STATUSES as readonly string[]).includes(v('Win Band')))add(r,'Win Band',v('Win Band'),'Use Sold, High Win, Medium Win or Low Win.');
 for(const f of ['Start','End'])if(!/^\d{4}-\d{2}-\d{2}$/.test(v(f))||!Number.isFinite(Date.parse(v(f)))||new Date(v(f)).toISOString().slice(0,10)!==v(f))add(r,f,v(f),'Use a valid date in YYYY-MM-DD format.');
 if(v('End')<v('Start'))add(r,'End',v('End'),'Choose an end on or after the start.');
 if(!v('Hours per Week')||!Number.isFinite(Number(v('Hours per Week')))||Number(v('Hours per Week'))<0||Number(v('Hours per Week'))>80)add(r,'Hours per Week',v('Hours per Week'),'Enter a number from 0 to 80 hours.');
 if(seen.has(key))add(r,'Role',v('Role'),'Keep one row per engagement, role and level.');seen.add(key);
 if(bands.has(code)&&bands.get(code)!==v('Win Band'))add(r,'Win Band',v('Win Band'),'Use the same win band for all roles on this engagement.');bands.set(code,v('Win Band'));
 const e=d.engagements.find(e=>e.engagementCode===code),existing=getSeaOpportunities().flatMap(o=>o.roles).find(role=>role.engagementId===e?.id&&role.name.toLowerCase()===v('Role').toLowerCase()&&role.level===v('Level'));
 if(existing&&existing.status!=='open')add(r,'Role',v('Role'),'This role is filled or historical; use a different role name to add open demand.');
 });return issues;
}
export function planSeaUpload(sheet:UploadSheet,mapping:UploadMapping,mode:UploadMode,kind:ImportKind='schedule',asOf=new Date()):UploadPlan {
 const data=getSeaData(),issues=kind==='schedule'?validateUploadSheet(sheet,mapping,asOf):validateRoleUpload(sheet,mapping);
 const plan:UploadPlan={kind,changes:[],issues,rows:sheet.rows.length,skipped:0,weeks:[],preview:[],bands:[],people:0,added:0,removed:0,engagements:0};
 if(issues.some(i=>i.severity==='Error'))return plan;
 if(kind==='roles'){
 const opportunities=getSeaOpportunities();
 for(const row of sheet.rows){const v=(f:string)=>value(sheet,mapping,row,f),e=data.engagements.find(e=>e.engagementCode===v('Engagement Code')),o=opportunities.find(o=>o.id===e?.opportunityCode);if(!e||!o)throw Error('Engagement demand was not found.');
 const before=o.roles.find(r=>r.name.toLowerCase()===v('Role').toLowerCase()&&r.level===v('Level'))??null;
 const after:SeaRole={...(before??{}),id:before?.id??crypto.randomUUID(),opportunityId:o.id,engagementId:e.id,name:v('Role'),level:v('Level'),status:'open',start:v('Start'),end:v('End'),hoursPerWeek:Number(v('Hours per Week')),fulfilmentChannel:before?.fulfilmentChannel??'Internal',remarks:before?.remarks??'',mustHaveSkills:v('Skills').split(/[;,]/).map(s=>s.trim()).filter(Boolean)};
 if(!equal(before,after))plan.changes.push({id:after.id,before,after});else plan.skipped++;
 const band=v('Win Band') as SeaBookingStatus;if(band!==o.winBand&&!plan.bands.some(b=>b.id===o.id))plan.bands.push({id:o.id,before:o.winBand,after:band});
 }
 plan.engagements=new Set(plan.changes.map(c=>c.after?.engagementId)).size;return plan;
 }
 const next=new Map(data.allocations.map(b=>[b.id,structuredClone(b)])),projects=new Set<string>(),coverage=new Map<string,Set<string>>(),rowCells:{row:string[];cells:{date:string;raw:string}[]}[]=[];
 for(const row of sheet.rows){const v=(f:string)=>value(sheet,mapping,row,f),e=data.engagements.find(e=>e.engagementCode===v('Engagement Code'));if(!e)continue;
 let cells=sheet.headers.flatMap((h,i)=>{const date=weekFromHeader(mapping[h]??'');return date?[{date,raw:row[i]??''}]:[];});
 if(!cells.length){const start=v('Start Date'),end=v('End Date'),count=Math.floor((Date.parse(end)-startOfWeek(new Date(start)).getTime())/604800000)+1;if(count>520)throw Error('Use a date range of no more than 520 weeks.');cells=Array.from({length:count},(_,i)=>({date:weekAt(i,new Date(start)).startDate,raw:v('Hours per Week')}));}
 projects.add(e.id);const weeks=coverage.get(e.id)??new Set<string>();for(const c of cells)weeks.add(c.date);coverage.set(e.id,weeks);rowCells.push({row,cells});
 }
 const clearWeek=(b:SeaBooking,date:string)=>{delete b.hoursByWeek[date];for(const day of Object.keys(b.hoursByDay??{}))if(day>=date&&day<new Date(Date.parse(date)+604800000).toISOString().slice(0,10))delete b.hoursByDay?.[day];};
 if(mode==='Replace project schedule')for(const b of next.values())for(const date of coverage.get(b.engagementId)??[])clearWeek(b,date);
 for(const {row,cells} of rowCells){const v=(f:string)=>value(sheet,mapping,row,f),p=data.practitioners.find(p=>p.employeeId===v('Employee ID')),e=data.engagements.find(e=>e.engagementCode===v('Engagement Code'));if(!p||!e)continue;
 const role=v('Role')||'Delivery support',activity=v('Activity Type'),status=v('Booking Status') as SeaBookingStatus;
 const matches=[...next.values()].filter(b=>b.practitionerId===p.employeeId&&b.engagementId===e.id&&b.role===role&&b.activityType===activity&&b.bookingStatus===status);
 let b=matches[0];const meaningful=cells.filter(c=>c.raw.trim());if(!meaningful.length&&mode==='Update'){plan.skipped++;continue;}
 if(!b){b={id:crypto.randomUUID(),region:'SEA',practitionerId:p.employeeId,engagementId:e.id,engagementCode:e.engagementCode??'',role,activityType:activity,bookingStatus:status,remarks:v('Remarks'),hoursByWeek:{},startWeek:0,endWeek:0,percent:0,status:status==='Sold'?'confirmed':'soft-hold'};next.set(b.id,b);}
 if(v('Remarks'))b.remarks=v('Remarks');
 for(const c of cells){if(!c.raw.trim()&&mode==='Update')continue;for(const match of matches)clearWeek(match,c.date);clearWeek(b,c.date);const hours=Number(c.raw)||0;b.hoursByWeek[c.date]=hours;
 if(Object.values(mapping).includes('Working Days')){const days=v('Working Days').split(/[,;]/).map(s=>s.trim().slice(0,3)),start=value(sheet,mapping,row,'Start Date'),end=value(sheet,mapping,row,'End Date');const dates=Array.from({length:7},(_,i)=>new Date(Date.parse(c.date)+i*86400000).toISOString().slice(0,10)),names=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];const chosen=dates.filter((d,i)=>d>=start&&d<=end&&days.includes(names[i]??''));b.hoursByDay??={};for(const d of dates)b.hoursByDay[d]=chosen.includes(d)&&chosen.length?hours/chosen.length:0;}
 }
 }
 for(const [id,b] of next){const before=data.allocations.find(a=>a.id===id)??null;const dates=[...Object.keys(b.hoursByWeek),...Object.keys(b.hoursByDay??{}).map(d=>startOfWeek(new Date(d)).toISOString().slice(0,10))].sort();if(dates.length){b.startWeek=Math.round((Date.parse(dates[0]??'')-startOfWeek(asOf).getTime())/604800000);b.endWeek=Math.round((Date.parse(dates.at(-1)??'')-startOfWeek(asOf).getTime())/604800000);}const positive=Object.values(b.hoursByWeek).some(h=>h>0)||Object.values(b.hoursByDay??{}).some(h=>h>0);const after=positive?b:null;if(!equal(before,after))plan.changes.push({id,before,after});}
 plan.weeks=[...new Set([...coverage.values()].flatMap(s=>[...s]))].sort();
 const ids=new Set(plan.changes.flatMap(c=>[(c.before as SeaBooking|null)?.practitionerId,(c.after as SeaBooking|null)?.practitionerId].filter((s):s is string=>!!s))),afterBookings=[...next.values()];
 for(const id of ids){const p=data.practitioners.find(p=>p.employeeId===id);if(!p)continue;const beforeLines=data.allocations.filter(b=>b.practitionerId===id),afterLines=afterBookings.filter(b=>b.practitionerId===id);
 for(const week of plan.weeks){const w=Math.round((Date.parse(week)-startOfWeek(asOf).getTime())/604800000),before=seaWeeklyCapacity(p,w,beforeLines,asOf).bookedHours,after=seaWeeklyCapacity(p,w,afterLines,asOf).bookedHours;plan.preview.push({person:p.name,employeeId:id,week,before,after});plan.added+=Math.max(0,after-before);plan.removed+=Math.max(0,before-after);}}
 plan.people=ids.size;plan.engagements=projects.size;return plan;
}
function current(c:Change,kind:ImportKind){return kind==='schedule'?getSeaData().allocations.find(b=>b.id===c.id)??null:getSeaOpportunities().flatMap(o=>o.roles).find(r=>r.id===c.id)??null;}
function write(plan:UploadPlan,undo=false,source:SeaChangeSource='upload batch'){const user=editor();
 const changes=plan.changes.map(c=>({id:c.id,value:undo?c.before:c.after}));
 for(const c of plan.changes)recordSeaChange(plan.kind==='schedule'?'booking':'role',undo?c.after:c.before,undo?c.before:c.after,user.name,source);
 if(plan.kind==='schedule'){const edits=new Map(seaBookingEdits.all().map(e=>[e.id,e]));for(const c of changes)edits.set(c.id,{id:c.id,value:c.value as SeaBooking|null});seaBookingEdits.set([...edits.values()]);getSeaData();}
 else {const edits=new Map(seaImportedRoles.all().map(e=>[e.id,e]));for(const c of changes)edits.set(c.id,{id:c.id,value:c.value as SeaRole|null});seaImportedRoles.set([...edits.values()]);seaRoleEdits.set(seaRoleEdits.all().filter(r=>!changes.some(c=>c.id===r.id)));const bands=new Map(seaImportedBands.all().map(b=>[b.id,b]));for(const b of plan.bands)bands.set(b.id,{id:b.id,value:undo?b.before:b.after});seaImportedBands.set([...bands.values()]);}
}
export function applySeaUpload(plan:UploadPlan,name:string,elapsed:number,source:SeaChangeSource='upload batch'){const user=editor();if(plan.issues.some(i=>i.severity==='Error'))throw Error('Fix all errors before applying.');for(const c of plan.changes)if(!equal(current(c,plan.kind),c.before))throw Error('The schedule changed since preview. Validate and preview again.');
 for(const b of plan.bands)if(getSeaOpportunities().find(o=>o.id===b.id)?.winBand!==b.before)throw Error('The schedule changed since preview. Validate and preview again.');
 const started=performance.now(),batch:ImportBatch={id:crypto.randomUUID(),name,kind:plan.kind,time:Date.now(),user:user.name,elapsed,plan:structuredClone(plan),undone:false,alerts:0,priorRoleEdits:structuredClone(seaRoleEdits.all()),priorBands:structuredClone(seaImportedBands.all()),source};write(plan,false,source);batch.alerts=getSeaAlerts().length;batch.elapsed+=(performance.now()-started)/1000;seaImportBatches.set([batch,...seaImportBatches.all()]);return batch;
}
export function undoSeaUpload(id:string,now=Date.now()){editor();const batch=seaImportBatches.all().find(b=>b.id===id);if(!batch||batch.undone||now-batch.time>=86400000)throw Error('Uploads can only be undone once, within 24 hours.');for(const c of batch.plan.changes)if(!equal(current(c,batch.kind),c.after))throw Error('An affected line changed after this upload. Undo the later change first.');
 if(batch.kind==='roles')for(const b of batch.plan.bands)if(getSeaOpportunities().find(o=>o.id===b.id)?.winBand!==b.after)throw Error('An affected project changed. Undo its latest upload first.');
 write(batch.plan,true,batch.source);if(batch.kind==='roles'){const ids=new Set(batch.plan.changes.map(c=>c.id));seaRoleEdits.set([...seaRoleEdits.all().filter(r=>!ids.has(r.id)),...batch.priorRoleEdits.filter(r=>ids.has(r.id))]);const bandIds=new Set(batch.plan.bands.map(b=>b.id));seaImportedBands.set([...seaImportedBands.all().filter(b=>!bandIds.has(b.id)),...batch.priorBands.filter(b=>bandIds.has(b.id))]);}
 getSeaAlerts();seaImportBatches.set(seaImportBatches.all().map(b=>b.id===id?{...b,undone:true}:b));if(batch.source==='mass update')auditEvents.push({id:crypto.randomUUID(),timestamp:new Date().toISOString(),agent:getPersona()?.name??'SEA Scheduler',action:'SEA Mass update reversed',dataAccessed:[batch.kind==='schedule'?'sea.bookings':'sea.roles'],outcome:batch.name,humanOverride:false});return batch;
}
