// Fictional, deterministic refresh runs and past upload batches for the SEA demo.
// Computed relative to "now" (Singapore time) so the demo always looks current; never stored or applied.
export type RefreshSourceId='employees-engagements'|'hr'|'leave'|'skills'|'actuals'|'holidays';
export interface RefreshWarning{row:number;column:string;message:string}
export interface RefreshRun{id:string;source:RefreshSourceId;label:string;system:string;time:number;status:'OK'|'Warnings';rows:number;warnings:RefreshWarning[]}
export interface SeededUpload{id:string;name:string;label:string;user:string;time:number;rows:number;status:'Applied'|'Warnings'|'Undone';warnings:number}
export const REFRESH_SOURCES:{id:RefreshSourceId;label:string;system:string;rows:number}[]=[
 {id:'employees-engagements',label:'Employees and engagements',system:'SAP · OPM',rows:542},
 {id:'hr',label:'HR records',system:'SuccessFactors',rows:481},
 {id:'leave',label:'Leave',system:'Leave system',rows:1268},
 {id:'skills',label:'Skills and CV',system:'DPN',rows:2214},
 {id:'actuals',label:'Timesheet actuals',system:'Timesheets',rows:3906},
 {id:'holidays',label:'Public holidays',system:'Public holidays',rows:96},
];
const SGT=8*3600000,H=3600000,DAY=24*H;
/** The two most recent scheduled run slots (06:00, 12:00 SGT) at or before `now`. */
export function refreshSlots(now=Date.now()):[number,number]{
 const dayStart=Math.floor((now+SGT)/DAY)*DAY-SGT;
 const slots=[dayStart-DAY+6*H,dayStart-DAY+12*H,dayStart+6*H,dayStart+12*H].filter(t=>t<=now);
 return [slots[slots.length-2]!,slots[slots.length-1]!];
}
const LEAVE_WARNINGS:RefreshWarning[]=[
 {row:214,column:'Hours',message:'SEA-100342 leave of 9h on one day exceeds the 8h working day; capped at 8h'},
 {row:877,column:'Status',message:'SEA-100518 leave status "Pending HR" not recognised; treated as Approved'},
];
export function getRefreshRuns(now=Date.now()):RefreshRun[]{
 const slots=refreshSlots(now);
 return slots.flatMap((t,i)=>REFRESH_SOURCES.map((s,k)=>{const latest=i===1,warn=latest&&s.id==='leave';
  return {id:`run-${s.id}-${t}`,source:s.id,label:s.label,system:s.system,time:t+(k*2+1)*60000,status:warn?'Warnings' as const:'OK' as const,rows:s.rows-(latest?0:3),warnings:warn?LEAVE_WARNINGS:[]};})).sort((a,b)=>b.time-a.time);
}
export function latestRefresh(now=Date.now()):number|undefined{return getRefreshRuns(now)[0]?.time;}
export function getSeededUploads(now=Date.now()):SeededUpload[]{
 const [, last]=refreshSlots(now);const d=(days:number,h:number,m=0)=>Math.floor((last+SGT)/DAY)*DAY-SGT-days*DAY+h*H+m*60000;
 return [
  {id:'seed-upl-1',name:'ENG-26-1042_schedule_v3.xlsx',label:'Project schedules',user:'Priya Raman',time:d(1,16,40),rows:128,status:'Applied',warnings:0},
  {id:'seed-upl-2',name:'SEA_open_roles_Nov.xlsx',label:'Roles',user:'Marcus Tan',time:d(2,10,15),rows:34,status:'Warnings',warnings:2},
  {id:'seed-upl-3',name:'Timesheets_wk45_TH_VN.csv',label:'Timesheet actuals',user:'Siti Rahman',time:d(3,9,5),rows:612,status:'Applied',warnings:0},
  {id:'seed-upl-4',name:'ENG-26-1107_schedule_v1.xlsx',label:'Project schedules',user:'Priya Raman',time:d(5,14,20),rows:96,status:'Undone',warnings:0},
 ];
}
