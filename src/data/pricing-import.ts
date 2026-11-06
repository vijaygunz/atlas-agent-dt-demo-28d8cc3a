import { createLocalList } from './local-store';
import { bookedMoney, getRateCard } from './commercial';
import { GRADES, type LevelBand } from './types';
import { startOfWeek } from './calendar';

export const PRICING_FIELDS = ['role','level','skills','workstream','start','end','totalHours','weeklyHours','billRate','costRate','discount'] as const;
export type PricingField = typeof PRICING_FIELDS[number];
export type PricingMapping = Partial<Record<PricingField,string>>;
export interface PricingRole { id:string; key:string; role:string; level:LevelBand; skills:string[]; workstream:string; weekly:{date:string;hours:number}[]; billRate:number; costRate:number; discount:number }
export interface PricingVersion { id:string; targetId:string; targetKind:'engagement'|'pursuit'; template:string; filename:string; uploader:string; uploadedAt:string; roles:PricingRole[] }
export const pricingVersions=createLocalList<PricingVersion>('atlas-pricing-versions');
export const pricingMappings=createLocalList<{id:string;mapping:PricingMapping}>('atlas-pricing-mappings');
export const latestPricing=(targetId:string)=>pricingVersions.all().find(v=>v.targetId===targetId);
export function monday(value:unknown):string|null {
 let date:Date;
 if(typeof value==='number')date=new Date(Date.UTC(1899,11,30)+value*86400000);
 else {const text=String(value??'').trim().replace(/^w\/c\s*/i,'');if(!text||/^\d+$/.test(text))return null;date=new Date(text);}
 return Number.isFinite(date.getTime())?startOfWeek(date).toISOString().slice(0,10):null;
}
const aliases:Record<PricingField,RegExp>={role:/^(role( name)?|position)$/,level:/^(level( band)?|grade)$/,skills:/^skills?$/,workstream:/^workstream( code)?$/,start:/^start( week| date)?$/,end:/^end( week| date)?$/,totalHours:/^(total hours|hours)$/,weeklyHours:/^hours per week$/,billRate:/^(bill rate|hourly rate)$/,costRate:/^cost rate$/,discount:/^discount( %)?$/};
export function detectMapping(headers:string[]):PricingMapping {return Object.fromEntries(PRICING_FIELDS.flatMap(f=>{const h=headers.find(h=>aliases[f].test(h.trim().toLowerCase()));return h?[[f,h]]:[];}));}
function number(value:unknown){if(typeof value==='number')return value;const text=String(value??'').trim().replace(/[,\s$%]/g,'');return text?Number(text):NaN;}
export function parsePricing(rows:Record<string,unknown>[],headers:string[],mapping:PricingMapping,country:string) {
 const errors:{row:number;reason:string}[]=[];const roles:PricingRole[]=[];
 const grids=headers.flatMap(h=>{const date=monday(h);return date?[{header:h,date}]:[];});const keys=new Set<string>();
 rows.forEach((row,index)=>{try{
  const get=(field:PricingField)=>mapping[field]?row[mapping[field]??'']:undefined;
  const role=String(get('role')??'').trim(),level=String(get('level')??'').trim() as LevelBand;
  if(!role)throw Error('Role name is missing.');if(!(['Graduate',...GRADES] as string[]).includes(level))throw Error('Level band must match an Atlas level.');
  const workstream=String(get('workstream')??'').trim();if(!workstream)throw Error('Workstream is missing.');
  const key=role.toLowerCase()+'|'+workstream.toLowerCase();if(keys.has(key))throw Error('Duplicate role name and workstream; use distinct role names.');
  let weekly:{date:string;hours:number}[]=[];
  if(grids.length){weekly=grids.map(g=>({date:g.date,hours:row[g.header]==null||row[g.header]===''?0:number(row[g.header])})).sort((a,b)=>a.date.localeCompare(b.date));if(new Set(weekly.map(w=>w.date)).size!==weekly.length)throw Error('Multiple columns resolve to the same week.');}
  else {const start=monday(get('start')),end=monday(get('end'));if(!start||!end||end<start)throw Error('Start and end weeks must be valid dates in order.');const count=Math.round((Date.parse(end)-Date.parse(start))/604800000)+1;if(count>104)throw Error('Role spans more than 104 weeks.');const total=number(get('totalHours')),perWeek=number(get('weeklyHours'));if(Number.isFinite(total)&&Number.isFinite(perWeek))throw Error('Map either total hours or hours per week, not both.');const hours=Number.isFinite(total)?total/count:perWeek;weekly=Array.from({length:count},(_,i)=>({date:new Date(Date.parse(start)+i*604800000).toISOString().slice(0,10),hours}));}
  if(!weekly.length||weekly.length>104||weekly.some(w=>!Number.isFinite(w.hours)||w.hours<0)||!weekly.some(w=>w.hours>0))throw Error('Hours must be non-negative numbers with a positive total.');
  const rate=getRateCard().find(r=>r.country===country&&r.levelBand===level);if(!rate)throw Error('No country/level rate card exists.');
  const billRate=get('billRate')==null||get('billRate')===''?rate.billRate:number(get('billRate'));
  const costRate=get('costRate')==null||get('costRate')===''?rate.costRate:number(get('costRate'));
  const rawDiscount=get('discount');let discount=rawDiscount==null||rawDiscount===''?0:number(rawDiscount);if(typeof rawDiscount==='number'&&discount>0&&discount<1)discount*=100;
  if(![billRate,costRate,discount].every(Number.isFinite)||billRate<0||costRate<0||discount<0||discount>100)throw Error('Rates must be non-negative; discount must be 0–100%.');
  keys.add(key);roles.push({id:key,key,role,level,workstream,skills:String(get('skills')??'').split(/[,;]/).map(s=>s.trim()).filter(Boolean),weekly,billRate,costRate,discount});
 }catch(e){errors.push({row:index+2,reason:e instanceof Error?e.message:'Unreadable row.'});}});
 return {roles,errors};
}
export function pricingTotals(roles:readonly PricingRole[]) {const weekly=new Map<string,number>();let hours=0,revenue=0,cost=0;roles.forEach(r=>{const h=r.weekly.reduce((s,w)=>{weekly.set(w.date,(weekly.get(w.date)??0)+w.hours);return s+w.hours;},0);const money=bookedMoney(h,r.billRate*(1-r.discount/100),r.costRate);hours+=h;revenue+=money.revenue;cost+=money.cost;});return {...bookedMoney(1,revenue,cost),hours,weekly:[...weekly].sort(([a],[b])=>a.localeCompare(b)).map(([date,hours])=>({date,hours,fte:hours/40}))};}
export function pricingDiff(previous:readonly PricingRole[],next:readonly PricingRole[]) {const added=next.filter(r=>!previous.some(p=>p.key===r.key)),removed=previous.filter(p=>!next.some(r=>r.key===p.key));const changed=next.filter(r=>{const p=previous.find(p=>p.key===r.key);return p&&JSON.stringify({...p,id:''})!==JSON.stringify({...r,id:''});});return {added,removed,changed,unchanged:next.length-added.length-changed.length,hoursDelta:pricingTotals(next).hours-pricingTotals(previous).hours};}
export function applyPricingVersion(version:PricingVersion) {const old=latestPricing(version.targetId);const roles=version.roles.map(r=>{const previous=old?.roles.find(p=>p.key===r.key);return previous&&JSON.stringify({...previous,id:''})===JSON.stringify({...r,id:''})?previous:{...r,id:previous?.id??`pricing-${version.targetId}-${encodeURIComponent(r.key)}`};});pricingVersions.set([{...version,roles},...pricingVersions.all()]);}