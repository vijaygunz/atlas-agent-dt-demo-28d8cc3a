import { getRegionProfile, countryInRegion } from '@/config/regions';
import { allocations, opportunities } from './seed';
import { getBenchRows } from './bench';
import { DEFINITIONS, weeklyAvailability, averageFreeDays4 } from './definitions';
import { getDefinedDemand, demandSplit, getDemandScope } from './open-demand';
import { getViewingSelection } from './rm-viewing';
import { weeks } from './calendar';
import { isOnLeave } from './selectors';
import { getAllHolds } from './request-store';
import { getDecision, matchScore, MIN_MATCH } from './role-fill';
import { getApWorkforce } from './ap-workforce';
import { getBookMembers, getOwnershipBooks, getRollup, ownershipUsers } from './books';
import { snapshotsFor, snapshotHeadcount } from './history';
import { registerProvenance } from './provenance';
import { TILE_DEFINITIONS, type TileId } from './rm-dashboard-config';
import type { OpenDemandRow } from './resource-manager';
import type { Practitioner } from './types';
import {filterPeople,getGlobalFilters} from './rm-global-filters';
import { countablePeople } from './workforce-settings';
const round = (n: number) => Math.round(n * 10) / 10;
const days = (a: string, b: string) => Math.max(0, (Date.parse(b) - Date.parse(a)) / 86400000);
export function isActiveOn(p: Practitioner, date: string) { return p.status !== 'left' && p.startDate <= date && (!p.leavingDate || p.leavingDate >= date)&&(!p.contractEndDate||p.contractEndDate>=date); }
export function demandForPeople(people: readonly Practitioner[]): OpenDemandRow[] {
 return getDefinedDemand(people,'portfolio');
}
export function dashboardMetrics(people: readonly Practitioner[], date: string): Record<TileId, number | string> {
 const active = people.filter(p => isActiveOn(p,date));
 const activeIds = new Set(active.map(p=>p.id));
 const load = new Map<string, number[]>();
 allocations.forEach(a => { if (!activeIds.has(a.practitionerId)) return; const row = load.get(a.practitionerId) ?? Array(getRegionProfile().forecastWeeks).fill(0); for(let w=Math.max(0,a.startWeek);w<=Math.min(getRegionProfile().forecastWeeks-1,a.endWeek);w++) row[w] = Math.min(100,row[w]+a.percent); load.set(a.practitionerId,row); });
 const availability = (p: Practitioner,w: number) => weeklyAvailability(p,w,allocations,new Date(date));
 const free = (p: Practitioner,w: number) => availability(p,w).freeCapacityFte;
 const demands = demandForPeople(people);
 const availablePeople=countablePeople(active,'availability');
 const fte = availablePeople.reduce((s,p)=>s+availability(p,0).availabilityFte,0);
 const capacity = availablePeople.reduce((s,p)=>s+availability(p,0).workingDays/5,0);
 const benchRows = getBenchRows(people,new Date(date));
 const bench = benchRows.map(r=>r.practitioner);
 const noWork = benchRows.filter(r=>r.segment==='No work in sight');
 const holds = getAllHolds().filter(h=>people.some(p=>p.id===h.practitionerId)).length;
 const actions = holds + demands.filter(d=>d.opportunity.pipelineStage==='Sold').length;
 const end = new Date(Date.parse(date)+getRegionProfile().upcomingBenchWeeks*7*86400000).toISOString().slice(0,10);
 const age = benchRows.reduce((s,r)=>s+r.ageWeeks,0);
 const demand = demandSplit(getDefinedDemand(people,getDemandScope(getViewingSelection().userId))).total;
 return { resources:people.length,bench:bench.length,demand:round(demand),actions,leave:active.filter(p=>availability(p,0).state==='On leave').length,active:active.length,available:availablePeople.filter(p=>availability(p,0).counted).length,availabilityFte:round(fte),availabilityPct:round(capacity ? fte/capacity*100 : 0),soldSoon:demands.filter(d=>d.opportunity.pipelineStage==='Sold' && d.startWeek>=0 && d.startWeek<getRegionProfile().upcomingBenchWeeks).length,noWork:`${noWork.length} heads · ${round(noWork.reduce((s,r)=>s+r.fte,0))} FTE`,limited:availablePeople.filter(p=>availability(p,0).state==='Limited capacity').length,freeDays:round(averageFreeDays4(countablePeople(people,'availability'),allocations,date)),ageing:round(bench.length?age/bench.length:0),starting:people.filter(p=>p.startDate>date && p.startDate<=end && p.status!=='left').length,leaving:people.filter(p=>p.leavingDate && p.leavingDate>=date && p.leavingDate<=end && p.status!=='left').length,portfolioActions:actions,help:0,unfilled:round(demand),podPeople:people.length,podAvailability:round(fte),podRoles:demands.length };
}
export function benchRising(series: readonly number[]) { return series.length>=getRegionProfile().benchAlertWeeks && series.slice(-getRegionProfile().benchAlertWeeks).every((v,i,a)=>i===0 || v>(a[i-1] ?? Infinity)); }
export function bookStrain(people: readonly Practitioner[], date: string) {
 // Market-level history is an estimate, never practitioner/book actuals.
 const mix = new Map<string,number>(); people.forEach(p=>mix.set(p.country,(mix.get(p.country)??0)+1));
 const estimates = new Map<string,number>();
 mix.forEach((count,country)=>snapshotsFor(country).filter(s=>!s.forecast && s.weekStart<date).slice(-getRegionProfile().benchAlertWeeks).forEach(s=>estimates.set(s.weekStart,(estimates.get(s.weekStart)??0)+s.benchDaysTotal*count/Math.max(1,snapshotHeadcount(country)))));
 const series = [...estimates].sort(([a],[b])=>a.localeCompare(b)).slice(-getRegionProfile().benchAlertWeeks);
 const unmatched = demandForPeople(people).filter(d=>!people.some(p=>p.country===d.opportunity.country && isActiveOn(p,date) && matchScore(p,d)>=MIN_MATCH && !isOnLeave(p,d.startWeek) && allocations.filter(a=>a.practitionerId===p.id && a.startWeek<=d.startWeek && a.endWeek>=d.startWeek).reduce((s,a)=>s+a.percent,0)<=100-d.percent));
 return { rising:benchRising(series.map(([,v])=>v)), unmatched, series };
}
export function leadershipRows(directorId: string,date: string) {
 return getRollup(directorId).books.flatMap(({book,assignments})=>{ const people=filterPeople(getBookMembers(book),getGlobalFilters(),date).people; const metrics=dashboardMetrics(people,date); const strain=bookStrain(people,date); return assignments.map(a=>({ id:`${a.rmId}/${book.id}`,rmId:a.rmId,rmName:ownershipUsers.find(u=>u.id===a.rmId)?.name ?? a.rmId,book,people,metrics,strain,dataIssues:people.filter(p=>!p.subOfferingId || (p.employmentType==='contractor' && !p.contractEndDate) || p.workingDays.length===0).length })); });
}
export function portfolioPeople() { return getApWorkforce().filter(p=>p.offeringPortfolioId==='op-tt'); }
export function floatingMetrics(date: string) { const m=dashboardMetrics(filterPeople(portfolioPeople(),getGlobalFilters(),date).people,date); return {...m,help:getOwnershipBooks().filter(b=>{const s=bookStrain(filterPeople(getBookMembers(b),getGlobalFilters(),date).people,date);return s.rising || s.unmatched.length>0;}).length}; }
export const POD_LEADER = { id:'pod-leader',name:'Partner · Pod leader',country:'Singapore',role:'pod-leader' as const,portfolioIds:[],pods:['GenAI Pod','Databricks Pod'] };
export function podPeople() { return getApWorkforce().filter(p=>p.pod && POD_LEADER.pods.includes(p.pod)); }
const METHODS: Partial<Record<TileId,string>> = {
 bench:DEFINITIONS.bench.method,
 demand:DEFINITIONS.openDemand.method,
 availabilityFte:DEFINITIONS.availabilityFte.method,
 availabilityPct:'Current-week availability FTE divided by all active contracted FTE, including active people on leave, × 100.',
 freeDays:DEFINITIONS.freeDays4.method,
 noWork:DEFINITIONS.benchSegments.method,
 ageing:DEFINITIONS.bench.method,
 limited:DEFINITIONS.availability.method,
 soldSoon:'Count unprogressed Sold role lines whose start week is in weeks 1–6; a line may request multiple people.',
 help:'Count books meeting the Books under strain rules: three increases in market-weighted weekly bench-day estimates or no available matching candidate.',
 unfilled:DEFINITIONS.openDemand.method,
};
for (const [id,[label,definition]] of Object.entries(TILE_DEFINITIONS)) registerProvenance(`rm.${id}`,{label,sourceEntities:['Practitioner','Allocation','Opportunity.requiredRoles','BookAssignment'],filtersApplied:['Selected book scope; floating default tiles use T&T portfolio; pod leader uses assigned pods','Active = started, not left, and departure date not passed','Fictional demo data'],method:METHODS[id as TileId] ?? definition});
registerProvenance('rm.strain',{label:'Books under strain',sourceEntities:['WeeklySnapshot','Book','Opportunity','Practitioner','Allocation'],filtersApplied:['Overseen books','Last four actual market snapshots scaled to book membership'],method:'Three consecutive increases across four weekly bench-day estimates, OR open demand with no active in-country candidate at 60% match and sufficient capacity at role start. Bench trend is a market-weighted estimate, not observed book headcount history.'});
