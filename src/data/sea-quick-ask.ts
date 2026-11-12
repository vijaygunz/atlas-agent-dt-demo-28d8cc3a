import { getSeaData } from './sea-seed';
import { weekAt } from './calendar';
import { seaWeeklyCapacity } from './sea-bookings';
import { seaSupplyRows, seaRemarks } from './sea-capacity-bench';
import { seaSkillProfile, SEA_SKILL_CATALOGUE } from './sea-skill-search';
import { getSeaAlerts } from './sea-alerts';
import { getOpenSeaAlerts } from './sea-alert-queue';
import { currentFyPeriod, periodRange, runSeaReport } from './sea-reports';
import { seaAskPlanSchema, type SeaAskEvidence } from './sea-ask-contract';
import { executeSeaAsk } from './sea-ask';
import { seaChangeHistory } from './sea-history-store';
import { seaImportBatches } from './sea-upload-apply';
import { seaSourceBatches, SOURCE_DEFS } from './sea-source-upload';
import { seaUploadDrafts, reviewDraft } from './sea-upload-review';
import { seaScope, type SeaFilters } from './sea-workspace';

export const SCHEDULER_PILLS=['Person snapshot',"Who's free?","Today's alerts",'Project summary','What changed this week?','Upload help'];
export const LEAD_PILLS=['Person snapshot','How is SEA doing?','Top 3 risks','Compare countries','Leadership brief'];
export function searchSeaPeople(query:string){const q=query.trim().toLocaleLowerCase();return getSeaData().practitioners.filter(p=>!q||p.name.toLocaleLowerCase().includes(q)||p.employeeId.toLocaleLowerCase().includes(q)).slice(0,30);}
export function personSnapshot(id:string,now=new Date()){
 const d=getSeaData(),person=d.practitioners.find(p=>p.id===id);if(!person)return null;
 const bookings=d.allocations.filter(b=>b.practitionerId===person.id),weeks=Array.from({length:6},(_,w)=>({date:weekAt(w,now).startDate,...seaWeeklyCapacity(person,w,bookings,now)}));
 const cur=currentFyPeriod(now.toISOString().slice(0,10)),range=periodRange('period',`${cur.fy}|${cur.n}`),filters={employee:[id]},report=runSeaReport('utilisation',range,filters,'employee',[],now),ytd=runSeaReport('utilisation',{from:cur.fy,to:now.toISOString().slice(0,10),label:'Year to date'},filters,'employee',[],now);
 const bench=seaSupplyRows([person],bookings,now)[0],profile=seaSkillProfile(id),alerts=getOpenSeaAlerts(p=>p.id===id,now.getTime(),getSeaAlerts(p=>p.id===id,{asOf:now})).filter(a=>a.employeeId===id);
 const skills=[...(profile?.skills??[])].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([skill,years])=>({skill:SEA_SKILL_CATALOGUE.find(s=>s.toLowerCase()===skill)??skill,years}));
 const current=weeks[0],summary=current?`[[${id}]] has ${current.bookedHours}h booked and ${current.remainingHours}h free this week. ${bench?.onBench?`On bench for ${bench.benchAge} completed weeks.`:'Currently booked.'} ${alerts.length} open alerts in the 12-week window.`:'Schedule unavailable.';
 const evidence:SeaAskEvidence={answer:summary,tables:[{title:'Next six weeks',columns:['Week','Booked h','Free h','Leave h','Public holiday h'],rows:weeks.map(w=>[w.date,w.bookedHours,w.remainingHours,w.leaveHours,w.days.reduce((s,d)=>s+Math.min(d.patternHours,d.holidayHours),0)])}],sources:[{page:'master-schedule',filters:{seaFilters:filters},detail:'Complete person schedule'}],asOf:new Date().toLocaleString('en-SG'),tools:['person_schedule','utilisation','bench','alerts']};
 return {person,weeks,bookings:bookings.filter(b=>weeks.some(w=>w.lines.some(l=>l.booking.id===b.id))),bench,skills,languages:profile?.languages??person.languageSkills,remarks:seaRemarks(id),alerts,report,ytd,summary,evidence};
}
export type PersonSnapshot=NonNullable<ReturnType<typeof personSnapshot>>;
export function quickEvidence(label:string,filters:SeaFilters={},now=new Date()):SeaAskEvidence{
 const tool=label==="Today's alerts"||label==='Top 3 risks'?'alerts':label==='What changed this week?'?'change_history':'utilisation';
 const e=executeSeaAsk(seaAskPlanSchema.parse({tool}),filters,now);
 if(tool==='alerts'){
  const ids=new Set(seaScope(filters).people.map(p=>p.id)),alerts=getOpenSeaAlerts(p=>ids.has(p.id),now.getTime(),getSeaAlerts(p=>ids.has(p.id),{asOf:now})).filter(a=>!filters.engagement?.length||a.engagementIds.some(id=>filters.engagement?.includes(id))),types=new Map<string,number>();for(const a of alerts)types.set(a.kind,(types.get(a.kind)??0)+1);
  e.tables=[{title:'Counts by type',columns:['Type','Occurrences'],rows:[...types]}, {title:label==='Top 3 risks'?'Top 3 risks':'Five most urgent',columns:['Rule','Severity','Person','Observed','Threshold','Week'],rows:alerts.slice(0,label==='Top 3 risks'?3:5).map(a=>[a.kind,a.severity,a.employeeId?`[[${a.employeeId}]]`:'Unfilled role',a.observed,a.threshold,a.weekCommencing])}];
 }
 if(tool==='change_history'){
  const scope=seaScope(filters),ids=new Set(scope.people.map(p=>p.id)),start=Date.parse(weekAt(0,now).startDate),rows=seaChangeHistory.all().filter(c=>Date.parse(c.time)>=start&&(!c.employeeId||ids.has(c.employeeId))&&(!filters.engagement?.length||filters.engagement.includes((c.newValue??c.previousValue)?.engagementId??''))),groups=new Map<string,{count:number;sources:Set<string>}>();
  for(const c of rows){const id=(c.newValue??c.previousValue)?.engagementId??'',g=groups.get(id)??{count:0,sources:new Set<string>()};g.count++;g.sources.add(c.source);groups.set(id,g);}
  const uploads=[...seaImportBatches.all(),...seaSourceBatches.all()].filter(b=>b.time>=start);
  e.answer=`${rows.length} schedule/role changes in the current scope this week. ${uploads.length} upload or saved batches across SEA; review and undo eligible batches in Data.`;
  e.tables=[{title:'Changes by project',columns:['Project','Changes','Sources'],rows:[...groups].map(([id,g])=>[id?`[[${id}]]`:'No project',g.count,[...g.sources].join(', ')])},{title:'SEA batches this week',columns:['Batch','Approved by','When','Undo'],rows:uploads.map(b=>[b.name,b.user,new Date(b.time).toLocaleString('en-SG'),now.getTime()-b.time<86400000?'Review in Data':'Expired'])}];
 }
 return e;
}
export function uploadHelp():SeaAskEvidence{
 const draft=[...seaUploadDrafts.all()].sort((a,b)=>b.time-a.time)[0],review=draft?reviewDraft(draft):null,batch=[...seaImportBatches.all(),...seaSourceBatches.all()].sort((a,b)=>b.time-a.time)[0];
 const issues=review?.issues??(batch?('issues' in batch?batch.issues:batch.plan.issues):[]);
 return {answer:draft?`Latest saved draft: ${draft.filename}. ${review?.errors??0} errors, ${review?.warnings??0} warnings. Fix the review grid before approval.`:batch?`Latest batch: ${batch.name}. ${issues.filter(i=>i.severity==='Error').length} errors; ${issues.filter(i=>i.severity==='Warning').length} warnings.`:'No upload or saved draft is available. Download a template in Data, map the columns and review every row before approval.',tables:[{title:'Templates',columns:['Template','Columns'],rows:[['Project schedule','Employee ID, engagement, role, activity, status, weekly hours'],['Roles','Engagement, role, level, skills, dates, hours'],...SOURCE_DEFS.map(s=>[s.label,s.fields.join(', ')])]},...(issues.length?[{title:'Latest upload issues',columns:['Row','Column','Reason'],rows:issues.map(i=>[i.row,i.column,i.fix])}]:[])],sources:[{page:'data',filters:{},detail:'Templates, review drafts, upload history and eligible undo'}],asOf:new Date().toLocaleString('en-SG'),tools:['upload_help']};
}