/** Browser-local Partner planning; approved support overlays are restored after every hosted refresh. */
import { getApWorkforce } from './ap-workforce';
import { allocations, engagements, auditEvents, independenceFlags } from './seed';
import { createLocalList } from './local-store';
import { startOfWeek, weekAt } from './calendar';
import { availabilityStreak, weeklyAvailability } from './definitions';
import { getBenchRows } from './bench';
import { getDefinedDemand } from './open-demand';
import { bookingHours, standardRate } from './commercial';
import { getBookingDates, setBookingDates } from './booking-dates';
import { isPublicHoliday } from './admin-calendar';
import { notify, postStatus } from './collab';
import { getPersonaId } from './session';
import { getRmView } from './rm-viewing';
import { currentRole, hasPermission, permissionStore } from './admin-policy';
import { bumpAll, registerEmitter } from './remote/bus';
import { withoutSync } from './remote/sync';
import type { Allocation, Practitioner } from './types';
import {workingDaysOn} from './workforce-patterns';

export const PARTNER = {name:'James Okafor',offeringId:'off-finance',offering:'Finance Transformation',country:'Singapore'};
export const partnerPursuits = [
 {id:'PU-JO-01',name:'Finance Transformation Bid',client:'Bank A',skills:['Oracle Fusion','Financial Modelling','IFRS 17','SAP S/4HANA'],opportunityCode:'OPP-901201',submissionDate:weekAt(3).startDate,stage:'Respond'},
 {id:'PU-JO-02',name:'Finance Operations Modernisation',client:'Utility J',skills:['SAP S/4HANA','Process Mining','Financial Modelling','Operating Model Design'],opportunityCode:'OPP-901202',submissionDate:weekAt(5).startDate,stage:'Qualify'},
];
export interface BidDraft {pursuitId:string;count:number;start:string;end:string;offeringId:string;skills:string[];percent:number}
export interface SupportRequest {id:string;practitionerId:string;rmName:string;draft:BidDraft;status:'pending'|'approved'|'rejected';createdAt:string;decidedAt?:string;allocation?:Allocation}
export const supportRequests=createLocalList<SupportRequest>('atlas-partner-support');
const addDays=(date:string,days:number)=>new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
export function bidDefaults(pursuitId=partnerPursuits[0]?.id??'',from=new Date()):BidDraft {const start=weekAt(1,from).startDate;return {pursuitId,count:2,start,end:addDays(start,4),offeringId:PARTNER.offeringId,skills:[...(partnerPursuits.find(p=>p.id===pursuitId)?.skills??[])],percent:100};}
/** Weeks since the person's last booking ended; people with no booking history get a stable seeded 1–10 week spread. */
export function benchAgeWeeks(p:Practitioner,bookings:readonly Allocation[]=allocations):number{
 const past=bookings.filter(a=>a.practitionerId===p.id&&a.endWeek<0).map(a=>a.endWeek);
 if(past.length)return Math.max(1,-Math.max(...past));
 let h=0;for(const c of p.id)h=(h*31+c.charCodeAt(0))>>>0;return 1+(h%10);
}
/** Share of requested skills the person holds (case-insensitive, partial names match). */
export function skillFitFor(requested:readonly string[],skills:readonly string[]):number{
 return requested.length?requested.filter(s=>skills.some(x=>x.toLowerCase().includes(s.toLowerCase())||s.toLowerCase().includes(x.toLowerCase()))).length/requested.length:1;
}
export function partnerPeople(){return getApWorkforce().filter(p=>p.country===PARTNER.country&&p.offeringId===PARTNER.offeringId);}
function validateDraft(d:BidDraft,from=new Date()){
 if(!partnerPursuits.some(p=>p.id===d.pursuitId))throw Error('Choose a pursuit.');
 const valid=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!valid(d.start)||!valid(d.end)||d.end<d.start||d.start<from.toISOString().slice(0,10)||Date.parse(d.end)-Date.parse(d.start)>182*86400000)throw Error('Choose future dates within 26 weeks.');
 if(!Number.isInteger(d.count)||d.count<1||d.count>20||!Number.isFinite(d.percent)||d.percent<=0||d.percent>100)throw Error('Choose 1–20 people and an effort above 0% and up to 100%.');
}
/** Own working days, precise bookings, leave, holidays and lifecycle; no second capacity formula. */
export function bidAvailability(p:Practitioner,d:BidDraft,bookings:readonly Allocation[]=allocations,from=new Date()){
 const anchor=startOfWeek(from).getTime();let working=0,free=0,minFree=100;const reasons=new Set<string>();
 for(let date=d.start;date<=d.end;date=addDays(date,1)){
  const day=(['Sun','Mon','Tue','Wed','Thu','Fri','Sat'] as const)[new Date(date).getUTCDay()];
  if(!day||!workingDaysOn(p,date).some(w=>w===day))continue;
  if(isPublicHoliday(p,date)){reasons.add('Public holiday');continue;}
  if(date<p.startDate||(p.leavingDate&&date>p.leavingDate)||(p.contractEndDate&&date>p.contractEndDate)||p.status==='left'){reasons.add('Outside employment dates');continue;}
  working++;const week=Math.floor((Date.parse(date)-anchor)/(7*86400000));
  const onLeave=p.onLeave.some(l=>l.startWeek<=week&&l.endWeek>=week);
  const own=bookings.filter(a=>a.practitionerId===p.id&&a.startWeek<=week&&a.endWeek>=week&&(!a.holdExpiresAt||Date.parse(a.holdExpiresAt)>from.getTime())).filter(a=>{const dates=getBookingDates(a.id);return !dates||(dates.start<=date&&dates.end>=date);});
  const percentage=own.reduce((s,a)=>s+a.percent,0);const remaining=onLeave?0:Math.max(0,100-percentage);minFree=Math.min(minFree,remaining);free+=remaining/100;
  if(onLeave)reasons.add('Leave clash');if(percentage+d.percent>100)reasons.add('Existing booking overlaps');
 }
 const pursuit=partnerPursuits.find(x=>x.id===d.pursuitId);const conflict=independenceFlags.find(f=>f.practitionerId===p.id&&f.client===pursuit?.client&&f.status!=='green');if(conflict)reasons.add(`Independence review: ${conflict.reason}`);
 return {workingDays:working,freeDays:free,minFreePct:working?minFree:0,eligible:working>0&&minFree>=d.percent&&!conflict,reasons:[...reasons],hours:bookingHours(p,d.start,d.end,d.percent)};
}
export function bidCandidates(d:BidDraft,people:readonly Practitioner[]=getApWorkforce(),bookings:readonly Allocation[]=allocations,from=new Date()){
 const offering=getApWorkforce().find(p=>p.offeringId===d.offeringId)?.offeringPortfolioId;
 const rows=people.filter(p=>p.country===PARTNER.country&&p.employmentType!=='contractor'&&(p.offeringId===d.offeringId||p.offeringPortfolioId===offering)).map(p=>{
  const a=bidAvailability(p,d,bookings,from),age=benchAgeWeeks(p,bookings);
  const skillFit=skillFitFor(d.skills,p.skills);
  return {practitioner:p,...a,ageWeeks:age,skillFit,ownOffering:p.offeringId===d.offeringId};
 });
 const sort=(a:typeof rows[number],b:typeof rows[number])=>b.ageWeeks-a.ageWeeks||b.skillFit-a.skillFit||a.practitioner.name.localeCompare(b.practitioner.name);
 const benchNow=(p:Practitioner)=>{const a=weeklyAvailability(p,0,bookings,from);return a.counted&&a.workingDays>0;};
 const exact=rows.filter(r=>r.ownOffering&&r.eligible&&benchNow(r.practitioner)).sort(sort);
 const alternatives=rows.filter(r=>!r.ownOffering&&r.eligible||r.ownOffering&&(!r.eligible||!benchNow(r.practitioner))&&r.freeDays>0).map(r=>{
  let availableFrom:string|null=null;
  for(let date=d.start;date<=d.end;date=addDays(date,1)){if(bidAvailability(r.practitioner,{...d,start:date},bookings,from).eligible){availableFrom=date;break;}}
  return {...r,availableFrom};
 }).sort((a,b)=>Number(b.eligible)-Number(a.eligible)||sort(a,b));
 return {exact,alternatives,unavailable:rows.filter(r=>r.ownOffering&&(!r.eligible||!benchNow(r.practitioner))),shortfall:Math.max(0,d.count-exact.length)};
}
function audit(action:string,r:SupportRequest){auditEvents.push({id:`aud-${r.id}-${r.status}`,timestamp:new Date().toISOString(),agent:getPersonaId()==='partner'?PARTNER.name:r.rmName,action,dataAccessed:[`practitioner:${r.practitionerId}`,`pursuit:${r.draft.pursuitId}`,'availability','independence'],outcome:r.status,humanOverride:true});}
export function requestBidHelp(d:BidDraft,ids:string[],from=new Date()){
 if(getPersonaId()!=='partner')throw Error('Partner access required.');validateDraft(d,from);
 if(new Set(ids).size!==d.count||ids.length!==d.count)throw Error(`Choose ${d.count} different people.`);
 const people=getApWorkforce();const rows=ids.map(id=>{const p=people.find(p=>p.id===id);if(!p||p.country!==PARTNER.country||!bidAvailability(p,d,allocations,from).eligible)throw Error('Availability changed, or this person needs a different date or effort.');
  if(supportRequests.all().some(r=>r.practitionerId===id&&r.status==='pending'&&r.draft.start<=d.end&&r.draft.end>=d.start))throw Error('This person already has an overlapping support request.');
  return {id:`support-${Date.now()}-${id}`,practitionerId:id,rmName:p.resourceManager,draft:{...d},status:'pending' as const,createdAt:new Date().toISOString()};});
 supportRequests.set([...rows,...supportRequests.all()]);const pursuit=partnerPursuits.find(p=>p.id===d.pursuitId);
 rows.forEach(r=>{audit('Pursuit support requested — non-chargeable',r);notify(['resource-manager'],{kind:'action',objKey:`approval:${r.id}`,objLabel:pursuit?.name??'',title:'Approve pursuit support',body:`${people.find(p=>p.id===r.practitionerId)?.name} · ${d.start} – ${d.end} · ${d.percent}%`,recipientRmName:r.rmName,approvable:true});postStatus(`approval:${r.id}`,pursuit?.name??'',`${PARTNER.name} requested pursuit support; awaiting ${r.rmName}.`);});bumpAll();return rows;
}
export function restoreSupport(){withoutSync(()=>{supportRequests.all().filter(r=>r.status==='approved'&&r.allocation).forEach(r=>{
 const pursuit=partnerPursuits.find(p=>p.id===r.draft.pursuitId);if(!pursuit||!r.allocation)return;
 const aid=r.allocation.id;const monday=startOfWeek(new Date()).getTime();const allocation={...r.allocation,startWeek:Math.floor((Date.parse(r.draft.start)-monday)/(7*86400000)),endWeek:Math.floor((Date.parse(r.draft.end)-monday)/(7*86400000))};
 if(!engagements.some(e=>e.id===allocation.engagementId))engagements.push({id:allocation.engagementId,name:pursuit.name,client:pursuit.client,country:PARTNER.country,industry:'Banking',capability:'Finance Transformation',startDate:r.draft.start,endDate:r.draft.end,soldMarginPct:0,marginFloorPct:0,partner:PARTNER.name,projectManager:PARTNER.name,opportunityCode:pursuit.opportunityCode,engagementCode:`BID-${pursuit.id}`,workstreams:[{code:pursuit.opportunityCode,name:'Pursuit support'}],clientConstraints:{clearance:'None',onsiteDays:0,namedTeam:false,noOffshoreData:false}});
 const i=allocations.findIndex(a=>a.id===aid);if(i<0)allocations.push(allocation);else Object.assign(allocations[i]??{},allocation);setBookingDates(aid,r.draft.start,r.draft.end);
 });});}
registerEmitter(restoreSupport);
/** Pursuit support is an owning-RM decision; an explicit Admin denial still applies. */
export function canDecideBidHelp(r:SupportRequest){
 const view=getRmView(),role=currentRole();
 const approval=permissionStore.all().find(p=>p.role===role&&p.permission==='approve')?.allowed??true;
 return getPersonaId()==='resource-manager'&&view.user?.name===r.rmName&&hasPermission(role,'edit bookings')&&approval&&!view.readOnly;
}
export function decideBidHelp(id:string,approve:boolean,from=new Date()){
 const r=supportRequests.all().find(r=>r.id===id);const actor=getRmView().user;
 if(!r||r.status!=='pending')throw Error('This request is no longer pending.');
 if(!canDecideBidHelp(r))throw Error('Only the owning RM can decide this request.');
 const p=getApWorkforce().find(p=>p.id===r.practitionerId);const pursuit=partnerPursuits.find(p=>p.id===r.draft.pursuitId);if(!p||!pursuit)throw Error('Missing person or pursuit.');
 if(approve){validateDraft(r.draft,from);if(!bidAvailability(p,r.draft,allocations,from).eligible)throw Error('Availability or independence changed. Revise the request before approval.');}
 const updated:SupportRequest={...r,status:approve?'approved':'rejected',decidedAt:new Date().toISOString(),...(approve?{allocation:{id:r.id,practitionerId:p.id,engagementId:`ENG-${pursuit.id}-SUPPORT`,startWeek:0,endWeek:0,percent:r.draft.percent,status:'confirmed',purpose:'pursuit-support',pursuitName:pursuit.name,opportunityCode:pursuit.opportunityCode,billRate:0,costRate:standardRate(p).costRate,hours:bookingHours(p,r.draft.start,r.draft.end,r.draft.percent),workstreamCode:pursuit.opportunityCode}}:{})};
 supportRequests.set(supportRequests.all().map(x=>x.id===id?updated:x));restoreSupport();audit(`Pursuit support ${updated.status}`,updated);postStatus(`approval:${id}`,pursuit.name,`${r.rmName} ${updated.status} pursuit support for ${p.name}.`,{to:['partner'],kind:'update'});bumpAll();return updated;
}
export function partnerMetrics(from=new Date()){
 restoreSupport();const people=partnerPeople(),bench=getBenchRows(people,from);
 return {people:people.length,benchNow:bench.length,benchNext:[1,2].reduce((sum,w)=>sum+people.filter(p=>{const a=weeklyAvailability(p,w,allocations,from);return p.employmentType!=='contractor'&&a.counted&&a.workingDays>0;}).length,0)/2,openRoles:getDefinedDemand(people).filter(r=>!r.opportunity.id.endsWith('-SUPPORT')).reduce((s,r)=>s+r.count,0),pending:supportRequests.all().filter(r=>r.status==='pending').length};
}