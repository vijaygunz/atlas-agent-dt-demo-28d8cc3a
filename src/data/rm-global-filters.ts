import { useSyncExternalStore } from 'react';
import { allocations, engagements } from './seed';
import { availabilityStreak, benchAgeBand } from './definitions';
import { getSkillGroups } from './skill-taxonomy';
import { createLocalList } from './local-store';
import { getBookMembers,getOwnershipBooks,bookAssignments } from './books';
import { getYtdUtilisation } from './practitioner-extras';
import type { Practitioner } from './types';
export const FILTER_LABELS={engagementCode:'Engagement code',opportunityCode:'Opportunity code',portfolio:'Offering Portfolio',offering:'Offering',subOffering:'Sub-offering',country:'Country',city:'City',levelBand:'Level band',levelGroup:'Level group',rm:'Resource Manager',podLeader:'Pod leader (Partner)',skillGroup:'Skill grouping',skill:'Individual skill',employment:'Employment type',fte:'Contracted FTE',status:'Status',perf:'Perf util % band (restricted)',benchAge:'Bench age band'} as const;
export type FilterKey=keyof typeof FILTER_LABELS;
export type GlobalFilters=Partial<Record<FilterKey,string[]>>;
export const FILTER_KEYS=Object.keys(FILTER_LABELS) as FilterKey[];
export function parseGlobalFilters(value:unknown):GlobalFilters { if(!value||typeof value!=='object'||Array.isArray(value))return {};const o=value as Record<string,unknown>;return Object.fromEntries(FILTER_KEYS.filter(k=>Array.isArray(o[k])).map(k=>[k,[...new Set((o[k] as unknown[]).filter((v):v is string=>typeof v==='string'))]])); }
let current:GlobalFilters={};let version=0;const listeners=new Set<()=>void>();
export function setGlobalFilters(filters:GlobalFilters){const next=parseGlobalFilters(filters);if(JSON.stringify(current)===JSON.stringify(next))return;current=next;version++;listeners.forEach(l=>l());}
export const getGlobalFilters=()=>current;
export function useGlobalFilterVersion(){return useSyncExternalStore(cb=>{listeners.add(cb);return()=>listeners.delete(cb);},()=>version,()=>0);}
export function benchAgeDays(p:Practitioner,date:string){return availabilityStreak(p,allocations,new Date(date)).ageWeeks*7;}
export function ageBand(days:number){return benchAgeBand(days/7);}
export function perfBand(p:Practitioner){const pct=getYtdUtilisation(p);return pct<50?'<50%':pct<75?'50–74%':pct<90?'75–89%':'90%+';}
export function filterPeople(people:readonly Practitioner[],filters:GlobalFilters,date:string,allowRestricted=false){
 const groups=getSkillGroups();const owners=new Map<string,Set<string>>();
 if(filters.rm?.length)getOwnershipBooks().forEach(b=>getBookMembers(b,people).forEach(p=>owners.set(p.id,new Set([...(owners.get(p.id)??[]),...bookAssignments.filter(a=>a.bookId===b.id).map(a=>a.rmId)]))));
 let result=[...people];let removedBy:FilterKey|undefined;
 for(const key of FILTER_KEYS){const values=filters[key];if(!values?.length||key==='perf'&&!allowRestricted)continue;
 const before=result.length;
 result=result.filter(p=>{let actual:string[];switch(key){case 'engagementCode':actual=allocations.filter(a=>a.practitionerId===p.id).flatMap(a=>{const e=engagements.find(e=>e.id===a.engagementId);return e?.engagementCode?[e.engagementCode]:[];});break;case 'opportunityCode':actual=allocations.filter(a=>a.practitionerId===p.id).flatMap(a=>{const e=engagements.find(e=>e.id===a.engagementId);return e?.opportunityCode?[e.opportunityCode]:[];});break;case 'portfolio':actual=[p.offeringPortfolioId];break;case 'offering':actual=[p.offeringId];break;case 'subOffering':actual=[p.subOfferingId];break;case 'country':actual=[p.country];break;case 'city':actual=[p.city];break;case 'levelBand':actual=[p.levelBand];break;case 'levelGroup':actual=[p.levelGroup];break;case 'rm':actual=[p.resourceManager,...(owners.get(p.id)??[]),...(p.resourceManager==='Lisa'?['rm-lisa']:[])];break;case 'podLeader':actual=p.pod&&['GenAI Pod','Databricks Pod'].includes(p.pod)?['pod-leader']:[];break;case 'skillGroup':actual=groups.filter(g=>g.skills.some(s=>p.skills.includes(s))).map(g=>g.id);break;case 'skill':actual=p.skills;break;case 'employment':actual=[p.employmentType];break;case 'fte':actual=[String(p.contractedFte)];break;case 'status':actual=[p.status];break;case 'perf':actual=[perfBand(p)];break;case 'benchAge':actual=[ageBand(benchAgeDays(p,date))];break;}return values.some(v=>actual.includes(v));});
 if(before>0&&!result.length)removedBy=key;
 }
 return {people:result,removedBy};
}
export interface SavedFilterSet { id:string;userId:string;name:string;filters:GlobalFilters;pinned:boolean }
export const savedFilterSets=createLocalList<SavedFilterSet>('atlas-rm-filter-sets');
export function pinFilterSet(id:string,userId:string){savedFilterSets.set(savedFilterSets.all().map(s=>s.userId===userId?{...s,pinned:s.id===id}:s));}
