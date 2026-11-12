import { SEA_LEVELS, seaLevel, SEA_LEVEL_WARNING } from './sea-levels';
import { getSeaData,type SeaDataset } from './sea-seed';
import { getSeaSettings } from './sea-settings';
import { seaCapacityDays,SEA_BOOKING_STATUSES } from './sea-bookings';
import { startOfWeek,weekAt } from './calendar';
import { createLocalList } from './local-store';
export const UPLOAD_FIELDS=['Engagement Code','Project Name','Employee ID','Practitioner Name','Level','Role','Activity Type','Booking Status','Remarks','Start Date','End Date','Hours per Week','Working Days'] as const;
export type UploadMode='Update'|'Replace project schedule';
export interface UploadSheet {name:string;headers:string[];rows:string[][]}
export type UploadMapping=Record<string,string>;
export interface UploadIssue {severity:'Error'|'Warning';sheet:string;row:number;column:string;value:string;fix:string;columnIndex:number;rowIndex:number}
export const seaUploadMappings=createLocalList<{id:string;mapping:UploadMapping}>('atlas-sea-schedule-upload-mappings');
const normal=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
export function uploadWeekLabel(date:string){const d=new Date(`${date}T00:00:00Z`);return `w/c ${String(d.getUTCDate()).padStart(2,'0')}-${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]}-${d.getUTCFullYear()}`;}
export function weekFromHeader(header:string){const match=header.match(/^w\/c\s+(\d{1,2})-([A-Za-z]{3})-(\d{4})$/i);if(!match)return;const month=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf((match[2]??'').toLowerCase());if(month<0)return;const date=`${match[3]}-${String(month+1).padStart(2,'0')}-${(match[1]??'').padStart(2,'0')}`;return validDate(date)?date:undefined;}
const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function autoUploadMapping(headers:string[]):UploadMapping{
 const saved=seaUploadMappings.all().find(m=>m.id===JSON.stringify(headers))?.mapping??{};
 return Object.fromEntries(headers.map(h=>[h,saved[h]??UPLOAD_FIELDS.find(f=>normal(f)===normal(h))??(weekFromHeader(h)?h:'Ignore')]));
}
export function rememberUploadMapping(headers:string[],mapping:UploadMapping){const id=JSON.stringify(headers);seaUploadMappings.set([...seaUploadMappings.all().filter(m=>m.id!==id),{id,mapping}]);}
export function uploadCellIntent(value:string,mode:UploadMode){return !value.trim()?mode==='Update'?'unchanged':'remove':Number(value)===0?'remove':'set';}
export function sampleUploadSheets(asOf=new Date(),data=getSeaData()):UploadSheet[]{
 const projects=data.engagements.filter(e=>e.country==='Singapore').slice(0,2);
 const people=data.practitioners.filter(p=>p.homeCountry==='Singapore').slice(4,12);
 const weeks=Array.from({length:12},(_,i)=>weekAt(i,asOf).startDate),first=weeks[0]??'';
 const common=people.map((p,i)=>{const e=projects[i%2];if(!e)throw Error('Missing sample project');return [e.engagementCode??'',e.name,p.employeeId,p.name,p.levelBand,'Delivery support',getSeaSettings().activityTypes[0]??'Billable','Sold'];});
 const hours=people.map((p,i)=>i===1?2:Math.min(16,p.workingDays.length*4));
 return [
 {name:'Weekly hours',headers:[...UPLOAD_FIELDS.slice(0,9),...weeks.map(uploadWeekLabel)],rows:common.map((r,i)=>[...r,'Fictional sample',...weeks.map((date,w)=>{const p=people[i];return p&&seaCapacityDays(p,w,asOf).some(d=>(d.holidayHours>0||d.approvedLeaveHours>0)&&d.patternHours>0)?'':String(hours[i]??8);})])},
 {name:'Date range',headers:[...UPLOAD_FIELDS.slice(0,8),'Start Date','End Date','Hours per Week','Working Days','Remarks'],rows:common.map((r,i)=>[...r,first,weekAt(0,asOf).startDate,String(hours[i]??8),people[i]?.workingDays.join(', ')??'Mon, Tue, Wed, Thu, Fri','Fictional sample'])},
 ];
}
export function validateUploadSheet(sheet:UploadSheet,mapping:UploadMapping,asOf=new Date(),data:SeaDataset=getSeaData()):UploadIssue[]{
 if(sheet.rows.length>2000)throw Error('Upload at most 2,000 rows.');
 const issues:UploadIssue[]=[],people=new Map(data.practitioners.map(p=>[p.employeeId,p])),codes=new Set(data.engagements.map(e=>e.engagementCode)),activities=getSeaSettings().activityTypes;
 const index=(field:string)=>sheet.headers.findIndex(h=>mapping[h]===field);
 const add=(severity:UploadIssue['severity'],r:number,c:number,value:string,fix:string)=>issues.push({severity,sheet:sheet.name,row:r+2,column:sheet.headers[c]??'Missing column',value,fix,columnIndex:c,rowIndex:r});
 const weeks=sheet.headers.flatMap((h,i)=>{const date=weekFromHeader(mapping[h]??h);return date?[{date,index:i}]:[];});
 const range=!weeks.length;
 const required=['Engagement Code','Employee ID','Activity Type','Booking Status',...(range?['Start Date','End Date','Hours per Week']:[])];
 for(const field of required)if(index(field)<0)add('Error',0,-1,'',`Map a column to ${field}.`);
 if(required.some(f=>index(f)<0))return issues;
 const totals=new Map<string,{billable:number;hours:number;r:number;c:number;p:NonNullable<ReturnType<typeof people.get>>;date:string}>();
 sheet.rows.forEach((row,r)=>{
  const value=(field:string)=>(row[index(field)]??'').trim(),employee=value('Employee ID'),code=value('Engagement Code'),p=people.get(employee);
  if(!p)add('Error',r,index('Employee ID'),employee,'Choose an Employee ID from the SEA workforce.');
  if(!codes.has(code))add('Error',r,index('Engagement Code'),code,'Use an existing SEA Engagement Code.');
  if(!activities.includes(value('Activity Type')))add('Error',r,index('Activity Type'),value('Activity Type'),'Choose an activity type configured in SEA Admin.');
  if(!(SEA_BOOKING_STATUSES as readonly string[]).includes(value('Booking Status')))add('Error',r,index('Booking Status'),value('Booking Status'),'Use Sold, High Win, Medium Win or Low Win.');
  if(p&&value('Practitioner Name')&&normal(value('Practitioner Name'))!==normal(p.name))add('Warning',r,index('Practitioner Name'),value('Practitioner Name'),`Use ${p.name}, matching the Employee ID.`);
  if(value('Level')){const level=seaLevel(value('Level'));if(level!==value('Level'))add('Warning',r,index('Level'),'Intern',SEA_LEVEL_WARNING);if(!(SEA_LEVELS as readonly string[]).includes(level))add('Error',r,index('Level'),value('Level'),'Use '+SEA_LEVELS.join(', ')+'.');}
  if(/\bGraduate\b/i.test(value('Role')))add('Warning',r,index('Role'),'Intern',SEA_LEVEL_WARNING);
  let cells=weeks;
  if(range){
   const start=value('Start Date'),end=value('End Date');
   if(!validDate(start))add('Error',r,index('Start Date'),start,'Use a valid date in YYYY-MM-DD format.');
   if(!validDate(end))add('Error',r,index('End Date'),end,'Use a valid date in YYYY-MM-DD format.');
   if(validDate(start)&&validDate(end)&&end<start)add('Error',r,index('End Date'),end,'Choose an end date on or after the start date.');
   if(validDate(start)&&validDate(end)&&end>=start){const count=Math.min(520,Math.floor((Date.parse(end)-startOfWeek(new Date(start)).getTime())/604800000)+1);cells=Array.from({length:count},(_,i)=>({date:weekAt(i,new Date(start)).startDate,index:index('Hours per Week')}));}
   else cells=[{date:'',index:index('Hours per Week')}];
  }
  const checked=new Set<number>();
  for(const cell of cells){
   const raw=(row[cell.index]??'').trim();if(!raw)continue;const hours=Number(raw);
   if(!Number.isFinite(hours)||hours<0||hours>80){if(!checked.has(cell.index))add('Error',r,cell.index,raw,'Enter a number from 0 to 80 hours; use 0 to remove.');checked.add(cell.index);continue;}
   if(!p||!cell.date||hours===0)continue;
   const w=Math.round((Date.parse(cell.date)-startOfWeek(asOf).getTime())/604800000),days=seaCapacityDays(p,w,asOf),available=days.reduce((s,d)=>s+d.availableHours,0);
   const leavingDate=p.leavingDate;
   if(leavingDate&&days.some(d=>d.date>leavingDate&&d.patternHours>0))add('Warning',r,cell.index,raw,'Move these hours before the person’s leaving date.');
   if(days.some(d=>(d.holidayHours>0||d.approvedLeaveHours>0)&&d.patternHours>0))add('Warning',r,cell.index,raw,'Review the leave or public holiday clash; full days will remove scheduled hours.');
   if(p.contractedFte<1&&hours>available)add('Warning',r,cell.index,raw,`Reduce hours to the part-time pattern (${available}h available).`);
   const key=`${employee}:${cell.date}`,total=totals.get(key)??{billable:0,hours:0,r,c:cell.index,p,date:cell.date};total.hours+=hours;if(value('Activity Type')==='Billable')total.billable+=hours;totals.set(key,total);
  }
 });
 for(const total of totals.values())if(total.billable>40)add('Warning',total.r,total.c,String(total.billable),'Reduce total Billable hours to 40 or review the overallocation.');
 for(const total of totals.values())if(total.p.contractedFte<1){const w=Math.round((Date.parse(total.date)-startOfWeek(asOf).getTime())/604800000),available=seaCapacityDays(total.p,w,asOf).reduce((s,d)=>s+d.availableHours,0);if(total.hours>available&&!issues.some(i=>i.rowIndex===total.r&&i.columnIndex===total.c&&i.fix.includes('part-time')))add('Warning',total.r,total.c,String(total.hours),`Reduce combined hours to the part-time pattern (${available}h available).`);}
 return issues;
}
export function uploadErrorCsv(issues:UploadIssue[]){const quote=(v:unknown)=>`"${String(v).replaceAll('"','""')}"`;return [['Severity','Sheet','Row','Column','Value','Fix'],...issues.map(i=>[i.severity,i.sheet,i.row,i.column,i.value,i.fix])].map(r=>r.map(quote).join(',')).join('\r\n');}