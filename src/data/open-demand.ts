import { getRegionProfile, countryInRegion } from '@/config/regions';
import { allocations, engagements, opportunities } from './seed';
import { getOpenRoles } from './em';
import { getDecision, matchScore, MIN_MATCH } from './role-fill';
import { workforceOrgPath } from './workforce-org';
import { averageDemandFte, weightedRoleFte, weeklyAvailability } from './definitions';
import { createLocalList } from './local-store';
import { getGlobalFilters } from './rm-global-filters';
import { getSkillGroups } from './skill-taxonomy';
import type { OpenDemandRow } from './resource-manager';
import type { Opportunity, Practitioner, RequiredRole } from './types';
import { importedTargets, importedRoles, pricingProbability } from './pricing-demand';

export type DemandScope='offering'|'portfolio'|'any';
export const DEMAND_SCOPES:Record<DemandScope,string>={offering:'My offering',portfolio:'My portfolio',any:'Open to any offering'};
const scopes=createLocalList<{id:string;scope:DemandScope}>('atlas-demand-scope');
export const useDemandScopeVersion=scopes.useVersion;
export function getDemandScope(userId:string):DemandScope{return scopes.all().find(s=>s.id===userId)?.scope??'offering';}
export function setDemandScope(userId:string,scope:DemandScope){scopes.set([{id:userId,scope},...scopes.all().filter(s=>s.id!==userId)]);}
export interface DefinedDemandRow extends OpenDemandRow {product:RequiredRole['product'];weightedFte:number;probability:number;source:'Sold'|'Pipeline';status:string;matchingPeople:number;offeringId:string;portfolioId:string;openToAnyOffering:boolean;engagementName:string;roleName?:string|undefined;opportunityCode?:string|undefined}
/** Seeded sourcing flags are additive metadata, not staffing decisions. */
export function roleOpenToAny(o:Opportunity,role:RequiredRole,index:number){return role.openToAnyOffering??(o.country==='Singapore'&&index===0&&/Integration|Application Management/.test(o.capability));}
export function getDefinedDemand(people:readonly Practitioner[],scope:DemandScope='offering'):DefinedDemandRow[]{
 if(!people.length)return [];
 const filters=getGlobalFilters();
 const offeringIds=new Set(people.map(p=>p.offeringId));const portfolioIds=new Set(people.map(p=>p.offeringPortfolioId));const countries=new Set(people.map(p=>p.country));
 const sources: {o:Opportunity;r:RequiredRole;index:number;id?:string;engagementName?:string;pricingRoleId?:string;roleName?:string|undefined;opportunityCode?:string|undefined}[]=opportunities.flatMap(o=>o.requiredRoles.map((r,index)=>({o,r,index})));
 engagements.forEach(e=>getOpenRoles(e).forEach((r,index)=>{const o:Opportunity={id:e.id,name:e.name,client:e.client,industry:e.industry,capability:e.capability,country:e.country,probabilityPct:100,expectedStartWeek:r.startWeek,durationWeeks:r.endWeek-r.startWeek+1,estimatedValueSgd:0,partner:e.partner,pipelineStage:'Sold',requiredRoles:[]};sources.push({o,r:{grade:r.grade,skillSet:'Integration Developer',product:'Platform-agnostic',skills:[r.skill],clearance:'None',count:1,percent:r.percent,openToAnyOffering:['MuleSoft','Kafka','ServiceNow'].includes(r.skill)},index,id:r.id,engagementName:e.name});}));
 importedTargets().forEach(e=>importedRoles(e.id).forEach((role,index)=>role.weekly.filter(w=>w.hours>0).forEach(w=>{const probability=pricingProbability(e.id);const o:Opportunity={id:e.id,name:e.name,client:e.client,industry:e.industry,capability:e.capability,country:e.country,probabilityPct:probability,expectedStartWeek:w.week,durationWeeks:1,estimatedValueSgd:0,partner:e.partner,pipelineStage:probability===100?'Sold':'Proposed',requiredRoles:[]};sources.push({o,r:{grade:role.grade,skillSet:'Integration Developer',product:'Platform-agnostic',skills:role.skills,clearance:'None',count:w.hours/getRegionProfile().standardWeekHours,percent:100,openToAnyOffering:true},index,id:`${role.id}:${w.date}`,pricingRoleId:role.id,roleName:role.role,opportunityCode:e.opportunityCode,engagementName:e.name});})));
 return sources.flatMap(({o,r,index,id,engagementName,pricingRoleId,roleName,opportunityCode})=>{
  const path=workforceOrgPath({capability:o.capability});const offeringId=r.offeringId??path.offeringId;const any=roleOpenToAny(o,r,index);
  if(!countries.has(o.country)||(scope==='offering'&&!offeringIds.has(offeringId))||(scope==='portfolio'&&!portfolioIds.has(path.offeringPortfolioId))||(scope==='any'&&!any))return [];
  if(filters.levelBand?.length&&!filters.levelBand.includes(r.grade))return [];
  if(filters.skill?.length&&!filters.skill.some(s=>r.skills.includes(s)))return [];
  if(filters.offering?.length&&!filters.offering.includes(offeringId))return [];
  if(filters.skillGroup?.length&&!getSkillGroups().some(g=>filters.skillGroup?.includes(g.id)&&g.skills.some(s=>r.skills.includes(s))))return [];
  if(filters.levelGroup?.length&&!filters.levelGroup.includes(['Analyst','Consultant'].includes(r.grade)?'Junior':r.grade==='Senior Consultant'?'Mid':['Manager','Senior Manager'].includes(r.grade)?'Senior':'Leadership'))return [];
  const roleId=id??`${o.id}-${index}`;
  const confirmedCount=new Set(allocations.filter(a=>a.demandRoleId===roleId&&a.status==='confirmed').map(a=>a.practitionerId)).size;
  const confirmedFte=pricingRoleId?allocations.filter(a=>a.demandRoleId===pricingRoleId&&a.status==='confirmed'&&a.startWeek<=o.expectedStartWeek&&a.endWeek>=o.expectedStartWeek).reduce((s,a)=>s+a.percent/100,0):0;
  const unfilled=Math.max(0,r.count-(pricingRoleId?confirmedFte:Math.max(r.filledCount??0,confirmedCount)));if(!unfilled)return [];
  const startWeek=o.expectedStartWeek,endWeek=o.expectedStartWeek+o.durationWeeks-1;if(endWeek<0||startWeek>=getRegionProfile().forecastWeeks)return [];
  const decision=getDecision(roleId);
  const row:OpenDemandRow={id:roleId,opportunity:o,roleIndex:index,grade:r.grade,skillSet:r.skillSet,skills:r.skills,count:unfilled,percent:r.percent,startWeek,endWeek};
  const matchingPeople=people.filter(p=>{const a=weeklyAvailability(p,Math.max(0,startWeek),allocations);return p.country===o.country&&matchScore(p,row)>=MIN_MATCH&&a.counted&&a.freeCapacityFte>=r.percent/100;}).length;
  const probability=o.pipelineStage==='Sold'?100:o.probabilityPct;
  return [{...row,roleName,opportunityCode,product:r.product,weightedFte:weightedRoleFte(unfilled,r.percent,probability),probability,source:o.pipelineStage==='Sold'?'Sold' as const:'Pipeline' as const,status:decision?.action==='proposed'?'Proposal pending':decision?.action==='external'?'External sourcing':decision?.action==='escalated'?'Escalated':'Unfilled',matchingPeople,offeringId,portfolioId:path.offeringPortfolioId,openToAnyOffering:any,engagementName:engagementName??o.name}];
 });
}
export function demandSplit(rows:readonly DefinedDemandRow[]){const sold=averageDemandFte(rows.filter(r=>r.source==='Sold'));const pipeline=averageDemandFte(rows.filter(r=>r.source==='Pipeline'));return {sold,pipeline,total:sold+pipeline};}