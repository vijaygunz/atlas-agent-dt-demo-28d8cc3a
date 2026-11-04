import { allocations, opportunities } from './seed';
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
const round = (n: number) => Math.round(n * 10) / 10;
const days = (a: string, b: string) => Math.max(0, (Date.parse(b) - Date.parse(a)) / 86400000);
export function isActiveOn(p: Practitioner, date: string) { return p.status !== 'left' && p.startDate <= date && (!p.leavingDate || p.leavingDate > date); }
export function demandForPeople(people: readonly Practitioner[]): OpenDemandRow[] {
 const keys = new Set(people.map(p => `${p.country}|${p.capability}`));
 return opportunities.filter(o => keys.has(`${o.country}|${o.capability}`)).flatMap(o => o.requiredRoles.map((r,i) => ({ id: `${o.id}-${i}`, opportunity: o, roleIndex:i, grade:r.grade, skillSet:r.skillSet, skills:r.skills, count:r.count, percent:r.percent, startWeek:o.expectedStartWeek, endWeek:Math.min(12,o.expectedStartWeek+o.durationWeeks-1) }))).filter(d => !getDecision(d.id));
}
export function dashboardMetrics(people: readonly Practitioner[], date: string): Record<TileId, number | string> {
 const active = people.filter(p => isActiveOn(p,date));
 const activeIds = new Set(active.map(p=>p.id));
 const load = new Map<string, number[]>();
 allocations.forEach(a => { if (!activeIds.has(a.practitionerId)) return; const row = load.get(a.practitionerId) ?? Array(13).fill(0); for(let w=Math.max(0,a.startWeek);w<=Math.min(12,a.endWeek);w++) row[w] = Math.min(100,row[w]+a.percent); load.set(a.practitionerId,row); });
 const free = (p: Practitioner,w: number) => isOnLeave(p,w) ? 0 : p.contractedFte * (1-(load.get(p.id)?.[w] ?? 0)/100);
 const demands = demandForPeople(people);
 const fte = active.reduce((s,p)=>s+free(p,0),0);
 const capacity = active.reduce((s,p)=>s+p.contractedFte,0);
 const bench = active.filter(p=>[0,1,2].reduce((s,w)=>s+free(p,w)*5,0)>5);
 const noWork = active.filter(p=>!load.get(p.id)?.some(v=>v>0) && !demands.some(d=>p.country===d.opportunity.country && matchScore(p,d)>=MIN_MATCH));
 const holds = getAllHolds().filter(h=>people.some(p=>p.id===h.practitionerId)).length;
 const actions = holds + demands.filter(d=>d.opportunity.pipelineStage==='Sold').length;
 const end = new Date(Date.parse(date)+42*86400000).toISOString().slice(0,10);
 const age = bench.reduce((s,p)=>{ const last = allocations.filter(a=>a.practitionerId===p.id && a.endWeek<0).sort((a,b)=>b.endWeek-a.endWeek)[0]; const lastDate = last ? new Date(Date.parse(weeks[0]?.startDate ?? date)+(last.endWeek+1)*7*86400000).toISOString().slice(0,10) : p.startDate; return s+days(lastDate,date); },0);
 const demand = demands.reduce((s,d)=>s+d.count*d.percent/100*d.opportunity.probabilityPct/100*Math.max(0,d.endWeek-d.startWeek+1)/13,0);
 return { resources:people.length,bench:bench.length,demand:round(demand),actions,leave:active.filter(p=>isOnLeave(p,0)).length,active:active.length,available:active.filter(p=>free(p,0)>0).length,availabilityFte:round(fte),availabilityPct:round(capacity ? fte/capacity*100 : 0),soldSoon:demands.filter(d=>d.opportunity.pipelineStage==='Sold' && d.startWeek>=0 && d.startWeek<6).length,noWork:`${noWork.length} heads · ${round(noWork.reduce((s,p)=>s+p.contractedFte,0))} FTE`,limited:active.filter(p=>free(p,0)>0 && free(p,0)<0.4).length,freeDays:round(active.length?active.reduce((s,p)=>s+[0,1,2,3].reduce((n,w)=>n+free(p,w)*5,0),0)/active.length:0),ageing:round(bench.length?age/bench.length:0),starting:people.filter(p=>p.startDate>date && p.startDate<=end && p.status!=='left').length,leaving:people.filter(p=>p.leavingDate && p.leavingDate>=date && p.leavingDate<=end && p.status!=='left').length,portfolioActions:actions,help:0,unfilled:round(demands.reduce((s,d)=>s+d.count*d.percent/100,0)),podPeople:people.length,podAvailability:round(fte),podRoles:demands.length };
}
export function benchRising(series: readonly number[]) { return series.length>=4 && series.slice(-4).every((v,i,a)=>i===0 || v>(a[i-1] ?? Infinity)); }
export function bookStrain(people: readonly Practitioner[], date: string) {
 // Market-level history is an estimate, never practitioner/book actuals.
 const mix = new Map<string,number>(); people.forEach(p=>mix.set(p.country,(mix.get(p.country)??0)+1));
 const estimates = new Map<string,number>();
 mix.forEach((count,country)=>snapshotsFor(country).filter(s=>!s.forecast && s.weekStart<date).slice(-4).forEach(s=>estimates.set(s.weekStart,(estimates.get(s.weekStart)??0)+s.benchDaysTotal*count/Math.max(1,snapshotHeadcount(country)))));
 const series = [...estimates].sort(([a],[b])=>a.localeCompare(b)).slice(-4);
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
 bench:'Count active people whose sum of free FTE × 5 over weeks 1–3 exceeds 5 days.',
 demand:'Sum role count × allocation share × probability × weeks in the 13-week window, divided by 13; exclude role lines with a recorded proposal or escalation.',
 availabilityFte:'Sum contracted FTE × (1 − capped booked % / 100) for active people not on leave this week.',
 availabilityPct:'Current-week availability FTE divided by all active contracted FTE, including active people on leave, × 100.',
 freeDays:'Sum free FTE × 5 working days over the first four weeks divided by active headcount.',
 noWork:'Count active people with no allocation anywhere in the next 13 weeks and no in-country pipeline match at 60% or above; sum their contracted FTE.',
 ageing:'Mean days since the latest allocation ended before this window, or employment start when there is no prior booking. Estimated, not observed continuous bench tenure.',
 limited:'Count active people with current-week free capacity greater than zero and less than 0.4 FTE.',
 soldSoon:'Count unprogressed Sold role lines whose start week is in weeks 1–6; a line may request multiple people.',
 help:'Count books meeting the Books under strain rules: three increases in market-weighted weekly bench-day estimates or no available matching candidate.',
 unfilled:'Sum role count × allocation share for role lines without a recorded proposal, external-source request or escalation.',
};
for (const [id,[label,definition]] of Object.entries(TILE_DEFINITIONS)) registerProvenance(`rm.${id}`,{label,sourceEntities:['Practitioner','Allocation','Opportunity.requiredRoles','BookAssignment'],filtersApplied:['Selected book scope; floating default tiles use T&T portfolio; pod leader uses assigned pods','Active = started, not left, and departure date not passed','Fictional demo data'],method:METHODS[id as TileId] ?? definition});
registerProvenance('rm.strain',{label:'Books under strain',sourceEntities:['WeeklySnapshot','Book','Opportunity','Practitioner','Allocation'],filtersApplied:['Overseen books','Last four actual market snapshots scaled to book membership'],method:'Three consecutive increases across four weekly bench-day estimates, OR open demand with no active in-country candidate at 60% match and sufficient capacity at role start. Bench trend is a market-weighted estimate, not observed book headcount history.'});
