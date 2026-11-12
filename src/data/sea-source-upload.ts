import { SEA_LEVELS, seaLevel, SEA_LEVEL_WARNING } from './sea-levels';
import { getSeaData } from './sea-seed';
import { seaSourceRows,type SourceRow,type SeaSource } from './sea-source-store';
import { createLocalList } from './local-store';
import { getPersona } from './session';
import { auditEvents } from './seed';
import { weekAt } from './calendar';
import { SEA_COUNTRIES } from '@/config/regions';
import { type UploadSheet,type UploadMapping,type UploadIssue } from './sea-schedule-upload';
export const SOURCE_DEFS:{id:SeaSource;label:string;system:string;fields:string[]}[]=[
 {id:'employees',label:'Employees',system:'SAP',fields:['Employee ID','Name','Country','Office','Entity','Level']},
 {id:'engagements',label:'Engagements',system:'OPM',fields:['Engagement Code','Project Name','Client','Country','Start Date','End Date']},
 {id:'hr',label:'HR records',system:'SuccessFactors',fields:['Employee ID','Contracted FTE','Working Days','Start Date','Leaving Date','Employment Type']},
 {id:'leave',label:'Leave',system:'Leave system',fields:['Employee ID','Date','Hours','Type','Status']},
 {id:'skills',label:'Skills and CV',system:'DPN',fields:['Employee ID','Skill','Years','Languages','CV Filename']},
 {id:'actuals',label:'Timesheet actuals',system:'Timesheets',fields:['Employee ID','Engagement Code','Week','Actual Hours']},
 {id:'holidays',label:'Public holidays',system:'Public holidays',fields:['Country','Date','Name','Hours']},
];
export const REFRESH_TARGET='More than twice a day';
export const SOURCE_LABEL='Prototype: file upload. Live integration later.';
export interface SourceChange {id:string;before:SourceRow|null;after:SourceRow}
export interface SourcePlan {source:SeaSource;rows:number;issues:UploadIssue[];changes:SourceChange[];sheet:UploadSheet;mapping:UploadMapping}
export interface SourceBatch {id:string;source:SeaSource;name:string;time:number;user:string;status:'Applied'|'Warnings'|'Failed'|'Validated'|'Undone';rows:number;issues:UploadIssue[];changes:SourceChange[]}
export const seaSourceBatches=createLocalList<SourceBatch>('atlas-sea-source-batches');
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function sourceMapping(source:SeaSource,headers:string[]):UploadMapping {return Object.fromEntries(headers.map(h=>[h,SOURCE_DEFS.find(s=>s.id===source)?.fields.find(f=>f.toLowerCase().replace(/\W/g,'')===h.toLowerCase().replace(/\W/g,''))??'Ignore']));}
export function sourceSample(source:SeaSource):UploadSheet {
 const d=getSeaData(),p=d.practitioners[4],e=d.engagements[0];if(!p||!e)throw Error('SEA sample unavailable.');
 const samples:Record<SeaSource,string[][]>={
 employees:[[p.employeeId,p.name,p.homeCountry,p.office,p.entity,p.levelBand]],
 engagements:[[e.engagementCode??'',e.name,e.client,e.country??'Singapore',e.startDate,e.endDate]],
 hr:[[p.employeeId,String(p.contractedFte),p.workingDays.join('; '),p.startDate??'2020-01-06','','permanent']],
 leave:[[''+p.employeeId,weekAt(2).startDate,'8','AL','approved']],
 skills:[[p.employeeId,p.skills[0]??'Excel','3','English','fictional-profile.pdf']],
 actuals:[[p.employeeId,e.engagementCode??'',weekAt(-1).startDate,'20']],
 holidays:[['Thailand','2027-01-01','New Year’s Day','8']],
 };return {name:SOURCE_DEFS.find(s=>s.id===source)?.label??source,headers:SOURCE_DEFS.find(s=>s.id===source)?.fields??[],rows:samples[source]};
}
export function planSourceUpload(source:SeaSource,sheet:UploadSheet,mapping:UploadMapping):SourcePlan {
 if(!sheet.rows.length||sheet.rows.length>2000)throw Error('Choose a file with 1–2,000 rows.');
 const d=getSeaData(),fields=SOURCE_DEFS.find(s=>s.id===source)?.fields??[],issues:UploadIssue[]=[],changes:SourceChange[]=[],seen=new Set<string>();
 const add=(r:number,f:string,v:string,fix:string)=>issues.push({severity:'Error',sheet:sheet.name,row:r+2,rowIndex:r,column:f,columnIndex:sheet.headers.findIndex(h=>mapping[h]===f),value:v,fix});
 for(const f of fields)if(!Object.values(mapping).includes(f))add(0,f,'',`Map a column to ${f}.`);
 if(issues.length)return {source,rows:sheet.rows.length,issues,changes,sheet:structuredClone(sheet),mapping:{...mapping}};
 sheet.rows.forEach((row,r)=>{
 const v=Object.fromEntries(fields.map(f=>[f,(row[sheet.headers.findIndex(h=>mapping[h]===f)]??'').trim()]));
 const text=(f:string)=>v[f]??'';
 for(const f of fields.filter(f=>!['Leaving Date','CV Filename','Languages'].includes(f)))if(!text(f))add(r,f,'',`Enter ${f}.`);
 if(fields.includes('Employee ID')&&!d.practitioners.some(p=>p.employeeId===text('Employee ID')))add(r,'Employee ID',text('Employee ID'),'Use an existing SEA Employee ID. Employee uploads update the existing roster.');
 if(fields.includes('Engagement Code')&&!d.engagements.some(e=>e.engagementCode===text('Engagement Code')))add(r,'Engagement Code',text('Engagement Code'),'Use an existing SEA Engagement Code. Engagement uploads update existing projects.');
 if(fields.includes('Country')&&!(SEA_COUNTRIES as readonly string[]).includes(text('Country')))add(r,'Country',text('Country'),'Use Singapore, Malaysia, Indonesia, Thailand, Vietnam or Philippines.');
 for(const f of ['Date','Week','Start Date','End Date','Leaving Date'].filter(f=>fields.includes(f)))if((text(f)||f!=='Leaving Date')&&!validDate(text(f)))add(r,f,text(f),'Use a valid date in YYYY-MM-DD format.');
 if(text('Week')&&validDate(text('Week'))&&new Date(text('Week')).getUTCDay()!==1)add(r,'Week',text('Week'),'Use the Monday week commencing date.');
 if(text('End Date')<text('Start Date')&&fields.includes('End Date'))add(r,'End Date',text('End Date'),'End must be on or after start.');
 if(text('Leaving Date')&&text('Leaving Date')<text('Start Date'))add(r,'Leaving Date',text('Leaving Date'),'Leaving date must be on or after start.');
 for(const f of ['Hours','Actual Hours','Years','Contracted FTE'].filter(f=>fields.includes(f))){const n=Number(text(f)),max=f==='Years'?60:f==='Contracted FTE'?1:f==='Hours'?8:168;if(!text(f)||!Number.isFinite(n)||n<0||n>max||(f==='Hours'||f==='Contracted FTE')&&n===0)add(r,f,text(f),`Enter ${f==='Hours'||f==='Contracted FTE'?'more than 0':'0'} up to ${max}.`);}
 if(source==='employees'){if(seaLevel(text('Level'))!==text('Level'))issues.push({severity:'Warning',sheet:sheet.name,row:r+2,rowIndex:r,column:'Level',columnIndex:sheet.headers.findIndex(h=>mapping[h]==='Level'),value:'Intern',fix:SEA_LEVEL_WARNING});v['Level']=seaLevel(text('Level'));if(!(SEA_LEVELS as readonly string[]).includes(text('Level')))add(r,'Level',text('Level'),'Use '+SEA_LEVELS.join(', ')+'.');}
 if(source==='leave'){if(!['AL','SL','PTO'].includes(text('Type')))add(r,'Type',text('Type'),'Use AL, SL or PTO.');if(!['approved','pending','rejected'].includes(text('Status')))add(r,'Status',text('Status'),'Use approved, pending or rejected.');}
 if(source==='hr'){if(!['permanent','contractor'].includes(text('Employment Type')))add(r,'Employment Type',text('Employment Type'),'Use permanent or contractor.');const days=text('Working Days').split(/[;,]/).map(s=>s.trim());if(days.some(s=>!['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].includes(s))||new Set(days).size!==days.length)add(r,'Working Days',text('Working Days'),'Use unique weekday names separated by semicolons.');if(days.length*8<Number(text('Contracted FTE'))*40)add(r,'Contracted FTE',text('Contracted FTE'),'The working days must accommodate the contracted hours.');}
 const key=source==='holidays'?`${text('Country')}:${text('Date')}`:source==='actuals'?`${text('Employee ID')}:${text('Engagement Code')}:${text('Week')}`:source==='leave'?`${text('Employee ID')}:${text('Date')}:${text('Type')}`:source==='skills'?`${text('Employee ID')}:${text('Skill').toLowerCase()}`:text(source==='engagements'?'Engagement Code':'Employee ID');
 const id=`${source}:${key}`;if(seen.has(id))add(r,fields[0]??'',key,'Keep one row per record key.');seen.add(id);
 const before=seaSourceRows.all().find(s=>s.id===id)??null,after:SourceRow={id,source,values:v};changes.push({id,before:before?structuredClone(before):null,after});
 });return {source,rows:sheet.rows.length,issues,changes,sheet:structuredClone(sheet),mapping:{...mapping}};
}
function editor(){const p=getPersona();if(!p?.profileId||!['sea-admin','sea-rm-lead','sea-scheduler'].includes(p.profileId))throw Error('SEA central team only.');return p;}
function audit(action:string,name:string,source:SeaSource){auditEvents.push({id:crypto.randomUUID(),timestamp:new Date().toISOString(),agent:editor().name,action,dataAccessed:[`sea.${source}`],outcome:name,humanOverride:false});}
export function logSourceValidation(plan:SourcePlan,name:string){const b:SourceBatch={id:crypto.randomUUID(),source:plan.source,name,time:Date.now(),user:editor().name,status:plan.issues.some(i=>i.severity==='Error')?'Failed':'Validated',rows:plan.rows,issues:structuredClone(plan.issues),changes:[]};seaSourceBatches.set([b,...seaSourceBatches.all()]);return b.id;}
export function applySourceUpload(plan:SourcePlan,name:string,validationId?:string){
 editor();const checked=planSourceUpload(plan.source,plan.sheet,plan.mapping);if(checked.issues.some(i=>i.severity==='Error'))throw Error('Fix all errors and validate again.');
 for(const c of plan.changes)if(!equal(seaSourceRows.all().find(r=>r.id===c.id)??null,c.before))throw Error('A source row changed after preview. Validate again.');
 const next=new Map(seaSourceRows.all().map(r=>[r.id,r]));for(const c of plan.changes)next.set(c.id,structuredClone(c.after));
 const b:SourceBatch={id:validationId??crypto.randomUUID(),source:plan.source,name,time:Date.now(),user:editor().name,status:plan.issues.length?'Warnings':'Applied',rows:plan.rows,issues:structuredClone(plan.issues),changes:structuredClone(plan.changes)};
 seaSourceRows.set([...next.values()]);seaSourceBatches.set([b,...seaSourceBatches.all().filter(r=>r.id!==b.id)]);audit('SEA source upload applied',name,plan.source);return b;
}
export function undoSourceUpload(id:string,now=Date.now()){
 editor();const b=seaSourceBatches.all().find(b=>b.id===id);if(!b||!['Applied','Warnings'].includes(b.status)||now-b.time>=86400000)throw Error('Undo is available once, for 24 hours.');
 for(const c of b.changes)if(!equal(seaSourceRows.all().find(r=>r.id===c.id)??null,c.after))throw Error('An affected row changed. Undo the later upload first.');
 const next=new Map(seaSourceRows.all().map(r=>[r.id,r]));for(const c of b.changes){if(c.before)next.set(c.id,structuredClone(c.before));else next.delete(c.id);}
 seaSourceRows.set([...next.values()]);seaSourceBatches.set(seaSourceBatches.all().map(r=>r.id===id?{...r,status:'Undone'}:r));audit('SEA source upload reversed',b.name,b.source);
}
