/** Review-before-apply for every SEA upload. Uploads become editable drafts (browser-local); nothing touches schedules or source data until approveUploadDraft. */
import { createLocalList } from './local-store';
import { getSeaData } from './sea-seed';
import { getSeaOpportunities } from './sea-opportunities';
import { getPersona } from './session';
import { auditEvents } from './store';
import { validateUploadSheet, weekFromHeader, type UploadSheet, type UploadMapping, type UploadIssue, type UploadMode } from './sea-schedule-upload';
import { planSeaUpload, applySeaUpload, validateRoleUpload } from './sea-upload-apply';
import { planSourceUpload, applySourceUpload, SOURCE_DEFS } from './sea-source-upload';
import { seaSourceRows, type SeaSource } from './sea-source-store';
import { seaLevel, seaLevelText } from './sea-levels';

export type ReviewKind='schedule'|'roles'|SeaSource;
export interface ReviewRow {id:string;cells:string[];original:string[]|null}
export interface UploadDraft {id:string;kind:ReviewKind;filename:string;sheetName:string;headers:string[];mapping:UploadMapping;mode:UploadMode;rows:ReviewRow[];time:number;user:string;started:number}
export const seaUploadDrafts=createLocalList<UploadDraft>('atlas-sea-upload-drafts');
export type RowOutcome={kind:'New'|'Changed'|'No change';old:Record<number,string>};
export interface ReviewResult {issues:UploadIssue[];general:UploadIssue[];byRow:Map<number,UploadIssue[]>;outcomes:RowOutcome[];errors:number;warnings:number;errorRows:number;ready:number}

const rid=()=>crypto.randomUUID();
export function reviewLabel(kind:ReviewKind){return kind==='schedule'?'Project schedule':kind==='roles'?'Roles':SOURCE_DEFS.find(d=>d.id===kind)?.label??kind;}
export function createUploadDraft(kind:ReviewKind,filename:string,sheet:UploadSheet,mapping:UploadMapping,mode:UploadMode='Update'):UploadDraft{
 const p=getPersona(),d:UploadDraft={id:rid(),kind,filename,sheetName:sheet.name,headers:[...sheet.headers],mapping:{...mapping},mode,rows:sheet.rows.map(r=>{const cells=sheet.headers.map((_,i)=>r[i]??'');return {id:rid(),cells,original:[...cells]};}),time:Date.now(),user:p?.name??'SEA Scheduler',started:Date.now()};
 return d;
}
export function saveUploadDraft(d:UploadDraft){const next={...d,time:Date.now()};seaUploadDrafts.set([next,...seaUploadDrafts.all().filter(x=>x.id!==d.id)]);return next;}
export function discardUploadDraft(id:string){seaUploadDrafts.set(seaUploadDrafts.all().filter(x=>x.id!==id));}
export function draftSheet(d:UploadDraft):UploadSheet{return {name:d.sheetName,headers:d.headers,rows:d.rows.map(r=>r.cells)};}
const col=(d:UploadDraft,field:string)=>d.headers.findIndex(h=>d.mapping[h]===field);

function scheduleOutcomes(d:UploadDraft):RowOutcome[]{
 const data=getSeaData(),weeks=d.headers.flatMap((h,i)=>{const date=weekFromHeader(d.mapping[h]??h);return date?[{date,i}]:[];});
 const v=(r:string[],f:string)=>(r[col(d,f)]??'').trim();
 return d.rows.map(({cells})=>{
  const e=data.engagements.find(e=>e.engagementCode===v(cells,'Engagement Code')),role=seaLevelText(v(cells,'Role'))||'Delivery support';
  const b=e&&data.allocations.find(b=>b.practitionerId===v(cells,'Employee ID')&&b.engagementId===e.id&&b.role===role&&b.activityType===v(cells,'Activity Type')&&b.bookingStatus===v(cells,'Booking Status'));
  if(!b)return {kind:'New',old:{}};
  const old:Record<number,string>={};
  for(const w of weeks){const raw=(cells[w.i]??'').trim();if(!raw&&d.mode==='Update')continue;const before=b.hoursByWeek[w.date]??0;if(Number(raw||0)!==before)old[w.i]=String(before);}
  return {kind:Object.keys(old).length?'Changed':'No change',old};
 });
}
function roleOutcomes(d:UploadDraft):RowOutcome[]{
 const data=getSeaData(),roles=getSeaOpportunities().flatMap(o=>o.roles),v=(r:string[],f:string)=>(r[col(d,f)]??'').trim();
 return d.rows.map(({cells})=>{const e=data.engagements.find(e=>e.engagementCode===v(cells,'Engagement Code')),level=seaLevel(v(cells,'Level'));
  const r=e&&roles.find(x=>x.engagementId===e.id&&x.name.toLowerCase()===seaLevelText(v(cells,'Role')).toLowerCase()&&x.level===level);
  if(!r)return {kind:'New',old:{}};const old:Record<number,string>={};
  for(const [f,val] of [['Start',r.start],['End',r.end],['Hours per Week',String(r.hoursPerWeek)]] as const){const i=col(d,f);if(i>=0&&(cells[i]??'').trim()!==val&&Number(cells[i])!==Number(val))old[i]=val;}
  return {kind:Object.keys(old).length?'Changed':'No change',old};});
}
function sourceOutcomes(d:UploadDraft,source:SeaSource):RowOutcome[]{
 let plan;try{plan=planSourceUpload(source,draftSheet(d),d.mapping);}catch{return d.rows.map(()=>({kind:'New',old:{}}));}
 return d.rows.map((_,r)=>{const c=plan.changes[r];if(!c?.before)return {kind:'New',old:{}};const old:Record<number,string>={};
  for(const [f,val] of Object.entries(c.after.values)){const before=c.before.values[f]??'';if(before!==val){const i=col(d,f);if(i>=0)old[i]=before||'—';}}
  return {kind:Object.keys(old).length?'Changed':'No change',old};});
}
export function reviewDraft(d:UploadDraft):ReviewResult{
 const sheet=draftSheet(d);let issues:UploadIssue[];
 try{issues=d.kind==='schedule'?validateUploadSheet(sheet,d.mapping):d.kind==='roles'?validateRoleUpload(sheet,d.mapping):planSourceUpload(d.kind,sheet,d.mapping).issues;}
 catch(e){issues=[{severity:'Error',sheet:sheet.name,row:0,rowIndex:-1,column:'File',columnIndex:-1,value:'',fix:e instanceof Error?e.message:'Check the file.'}];}
 const general=issues.filter(i=>i.columnIndex<0&&(i.rowIndex<0||i.column==='Missing column'||/^Map a column/.test(i.fix))),byRow=new Map<number,UploadIssue[]>();
 for(const i of issues)if(!general.includes(i)){const l=byRow.get(i.rowIndex);if(l)l.push(i);else byRow.set(i.rowIndex,[i]);}
 let outcomes:RowOutcome[];try{outcomes=d.kind==='schedule'?scheduleOutcomes(d):d.kind==='roles'?roleOutcomes(d):sourceOutcomes(d,d.kind);}catch{outcomes=d.rows.map(()=>({kind:'New',old:{}}));}
 const errors=issues.filter(i=>i.severity==='Error').length,errorRows=[...byRow.values()].filter(l=>l.some(i=>i.severity==='Error')).length;
 return {issues,general,byRow,outcomes,errors,warnings:issues.length-errors,errorRows,ready:d.rows.length-errorRows};
}
export interface ApprovalTotals {rows:number;people:number;hoursAdded:number;hoursRemoved:number}
export function draftTotals(d:UploadDraft):ApprovalTotals{
 const sheet=draftSheet(d);
 if(d.kind==='schedule'){const p=planSeaUpload(sheet,d.mapping,d.mode,'schedule');return {rows:d.rows.length,people:p.people,hoursAdded:p.added,hoursRemoved:p.removed};}
 if(d.kind==='roles'){let added=0,removed=0;const o=roleOutcomes(d),hi=col(d,'Hours per Week'),si=col(d,'Start'),ei=col(d,'End');d.rows.forEach((r,n)=>{const weeks=Math.max(1,Math.round((Date.parse(r.cells[ei]??'')-Date.parse(r.cells[si]??''))/604800000)+1)||1,h=Number(r.cells[hi])||0,prev=o[n]?.kind==='New'?0:Number(o[n]?.old[hi]??h);const diff=(h-prev)*weeks;if(diff>0)added+=diff;else removed-=diff;});return {rows:d.rows.length,people:0,hoursAdded:added,hoursRemoved:removed};}
 const plan=planSourceUpload(d.kind,sheet,d.mapping),people=new Set(plan.changes.map(c=>c.after.values['Employee ID']).filter(Boolean));let added=0,removed=0;
 const hf=d.kind==='actuals'?'Actual Hours':['leave','holidays'].includes(d.kind)?'Hours':'';
 if(hf)for(const c of plan.changes){const diff=Number(c.after.values[hf]??0)-Number(c.before?.values[hf]??0);if(diff>0)added+=diff;else removed-=diff;}
 return {rows:d.rows.length,people:people.size,hoursAdded:added,hoursRemoved:removed};
}
/** Applies the reviewed draft through the existing batch (history, alerts, 24h undo) and records the approver. */
export function approveUploadDraft(d:UploadDraft){
 const r=reviewDraft(d);if(r.errors)throw Error('Fix all errors before approving.');
 const sheet=draftSheet(d),approver=getPersona()?.name??'SEA Scheduler',name=d.filename;let id:string;
 if(d.kind==='schedule'||d.kind==='roles')id=applySeaUpload(planSeaUpload(sheet,d.mapping,d.mode,d.kind),name,(Date.now()-d.started)/1000).id;
 else{const plan=planSourceUpload(d.kind,sheet,d.mapping);id=applySourceUpload(plan,name).id;seaSourceRows.useVersion;}
 auditEvents.push({id:rid(),timestamp:new Date().toISOString(),agent:approver,action:'SEA upload approved',dataAccessed:[`sea.${d.kind}`],outcome:`${reviewLabel(d.kind)} upload "${name}" (${d.rows.length} rows) approved by ${approver}; batch ${id}. Uploaded by ${d.user}.`,humanOverride:false});
 discardUploadDraft(d.id);return id;
}
