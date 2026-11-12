import { SEA_COUNTRIES } from '@/config/regions';
import { weekAt } from './calendar';
import { seaAskPlanSchema, type SeaAskPlan, type SeaAskEvidence, type SeaAskTable } from './sea-ask-contract';
import { getSeaData } from './sea-seed';
import { seaScope, type SeaFilters } from './sea-workspace';
import { emptySeaSkillFilters, runSeaSkillSearch, SEA_SKILL_CATALOGUE, SEA_LANGUAGES, type SeaSkillFilters } from './sea-skill-search';
import { seaWeeklyCapacity } from './sea-bookings';
import { currentFyPeriod, periodRange, rangeWeeks, runSeaReport } from './sea-reports';
import { getSeaHistory } from './sea-history';
import { seaChangeHistory } from './sea-history-store';
import { getSeaAlerts } from './sea-alerts';
import { seaSupplyRows, supplyTotals, SUPPLY_DEFINITIONS } from './sea-capacity-bench';
import { seaImportBatches } from './sea-upload-apply';
import { seaSourceBatches } from './sea-source-upload';
import { SEA_LEVELS } from './sea-levels';
import { auditEvents } from './seed';
import { getPersona } from './session';

export const SEA_STARTERS={Scheduler:['Who has SAP BTP and is free 16h a week in December in Vietnam?',"What are today’s alerts?",'Summarise the selected project.'],'SEA RM Lead':['How is SEA doing this period?','What are the top risks?','Compare utilisation by country this period.'],'SEA Admin':['What are today’s alerts?','Explain availability and utilisation.','What changed recently?']};
export function anonymiseSeaQuestion(text:string){const d=getSeaData(),persona=getPersona();const names=[...d.practitioners.map(p=>({name:p.name,id:p.id})),...d.engagements.map(e=>({name:e.name,id:e.id})),...(persona?[{name:persona.name,id:persona.profileId??persona.id}]:[])].sort((a,b)=>b.name.length-a.name.length);let out=text;for(const n of names)out=out.replace(new RegExp(n.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),`[[${n.id}]]`);return out;}
export function resolveSeaNames(text:string){const d=getSeaData(),names=new Map([...d.practitioners.map(p=>[p.id,p.name] as const),...d.engagements.map(e=>[e.id,e.name] as const)]);return text.replace(/\[\[([^\]]+)\]\]/g,(_,id:string)=>names.get(id)??'Record not available');}
export function parseSeaAsk(question:string,now=new Date()):SeaAskPlan|null{
 const q=question.toLowerCase(),country=SEA_COUNTRIES.find(c=>q.includes(c.toLowerCase()))??'',matchedSkills=SEA_SKILL_CATALOGUE.filter(s=>q.includes(s.toLowerCase())),skills=matchedSkills.filter(s=>!matchedSkills.some(other=>other!==s&&other.toLowerCase().includes(s.toLowerCase()))),language=SEA_LANGUAGES.find(l=>q.includes(l.toLowerCase()))??'',level=[...SEA_LEVELS].reverse().find(l=>q.includes(l.toLowerCase()))??'';
 let tool:SeaAskPlan['tool'];
 if(/who|people|skill|speaks/.test(q))tool='search_people';else if(/schedule/.test(q))tool='person_schedule';else if(/project|engagement/.test(q)&&!/utilisation|leakage/.test(q))tool='engagement_summary';else if(/utilisation|how is sea|country comparison|compare.*country/.test(q))tool='utilisation';else if(/bench|available/.test(q))tool='bench';else if(/roles|win band/.test(q))tool='open_roles';else if(/alert|risks/.test(q))tool='alerts';else if(/leakage|shortfall/.test(q))tool='leakage';else if(/changed|history/.test(q))tool='change_history';else if(/definition|explain/.test(q))tool='definitions';else return null;
 let from='',to='';const months=['january','february','march','april','may','june','july','august','september','october','november','december'],month=months.findIndex(m=>q.includes(m));if(month>=0){const explicit=q.match(/\b20\d{2}\b/),year=explicit?Number(explicit[0]):now.getUTCFullYear()+(month<now.getUTCMonth()?1:0);from=`${year}-${String(month+1).padStart(2,'0')}-01`;to=new Date(Date.UTC(year,month+1,0)).toISOString().slice(0,10);}
 const d=getSeaData(),person=d.practitioners.find(p=>q.includes(p.id.toLowerCase())||q.includes(p.name.toLowerCase())),eng=d.engagements.find(e=>q.includes(e.id.toLowerCase())||q.includes(e.name.toLowerCase())||!!e.engagementCode&&q.includes(e.engagementCode.toLowerCase()));
 const dated=q.match(/from\s+(\d{4}-\d{2}-\d{2})\s+to\s+(\d{4}-\d{2}-\d{2})/);if(dated){from=dated[1]??'';to=dated[2]??'';}
 return seaAskPlanSchema.parse({tool,country,skills,language,level,from,to,minWeeklyHours:Number(q.match(/(\d+(?:\.\d+)?)\s*h(?:ours?)?\b/)?.[1]??0),personId:person?.id??'',engagementId:eng?.id??'',band:['Sold','High Win','Medium Win','Low Win'].find(b=>q.includes(b.toLowerCase()))??''});
}
const round=(n:number)=>Math.round(n*10)/10;
export function executeSeaAsk(plan:SeaAskPlan,active:SeaFilters={},now=new Date()):SeaAskEvidence{
 const filters:SeaFilters={...active,...(plan.country?{country:[plan.country]}:{}),...(plan.level?{level:[plan.level]}:{})},scope=seaScope(filters),ids=new Set(scope.people.map(p=>p.id)),employeeIds=new Set(scope.people.map(p=>p.employeeId));
 const cur=currentFyPeriod(now.toISOString().slice(0,10)),range=plan.from&&plan.to?{from:plan.from,to:plan.to,label:`${plan.from} – ${plan.to}`} :periodRange('period',`${cur.fy}|${cur.n}`);
 const h=getSeaHistory(),batches=[...seaSourceBatches.all(),...seaImportBatches.all()],latest=batches.length?new Date(Math.max(...batches.map(b=>b.time))).toISOString():null;
 const out:SeaAskEvidence={answer:'This data is not available for the selected filters.',tables:[],sources:[],asOf:`Timesheet history: ${new Date(h.asOf).toLocaleString('en-SG')}. Uploads: ${latest?new Date(latest).toLocaleString('en-SG'):'fictional seed; no approved uploads'}.`,tools:[plan.tool]};
 const source=(page:string,detail:string,extra:Record<string,unknown>={})=>out.sources.push({page,detail,filters:{seaFilters:filters,...extra}});
 const reportSearch={reportRange:{from:range.from,to:range.to},reportDim:'country'};
 if(plan.tool==='search_people'){
  const from=plan.from||weekAt(0,now).startDate,to=plan.to||weekAt(3,now).startDate,weeks=rangeWeeks({from,to});
  const f:SeaSkillFilters={...emptySeaSkillFilters(),terms:plan.skills.map(skill=>({skill,minYears:0})),mode:'all',levels:filters.level??[],countries:filters.country??[],offerings:filters.offering??[],languages:plan.language?[plan.language]:[],from,to,minFreeHours:plan.minWeeklyHours*weeks.length,minWeeklyFreeHours:plan.minWeeklyHours};
  // Search uses total hours; a weekly request additionally checks EVERY overlapping week.
  const candidates=runSeaSkillSearch(f).results.filter(r=>ids.has(r.person.id));const by=new Map<string,typeof scope.bookings>();for(const b of getSeaData().allocations)by.set(b.practitionerId,[...(by.get(b.practitionerId)??[]),b]);
  const rows=candidates.map(r=>{const free=weeks.map(w=>seaWeeklyCapacity(r.person,Math.floor((Date.parse(w)-Date.parse(weekAt(0,now).startDate))/604800000),by.get(r.person.id)??[],now).remainingHours);return {r,min:Math.min(...free)};}).filter(x=>x.min>=plan.minWeeklyHours);
  out.answer=`${rows.length} people match ${plan.skills.join(', ')||'the requested skills'} with at least ${plan.minWeeklyHours}h free in every week (${weeks.length} weeks, ${range.label}).`;
  out.tables=[{title:'People available · showing up to 100',columns:['Person','Level','Country','Skills (years)','Minimum free h/week','Free h in range'],rows:rows.slice(0,100).map(({r,min})=>[`[[${r.person.id}]]`,r.person.levelBand,r.person.country,r.matched.map(m=>`${m.skill}: ${m.years}`).join('; '),round(min),round(r.freeHours)])}];
  source('skill-search',`${plan.skills.join(', ')} · ${from} to ${to} · ≥${plan.minWeeklyHours}h every week`,{skillQuery:{...f,minWeeklyFreeHours:plan.minWeeklyHours}});
 }else if(plan.tool==='utilisation'||plan.tool==='leakage'){
  const total=runSeaReport('utilisation',range,filters,'country',[],now),people=runSeaReport('forecast-actual',range,filters,'employee',[],now),projects=runSeaReport('forecast-actual',range,filters,'project',[],now);
  out.tools=['utilisation','leakage'];const v=total.total.values;
  out.answer=`${filters.country?.join(', ')||'SEA'} · ${range.label}: actual utilisation ${v['actualPct']??'not available'}%; forecast utilisation ${v['forecastPct']??'not available'}%. Actual ${v['actual']??0}h; forecast ${v['forecast']??0}h. The tables identify the largest recorded forecast/actual shortfalls, not proven causes; current/future actuals are incomplete.`;
  const table=(title:string,r:typeof people):SeaAskTable=>({title,columns:['Person / project','Forecast h','Actual h','Shortfall h'],rows:[...r.rows].filter(x=>(x.values['variance']??0)<0).sort((a,b)=>(a.values['variance']??0)-(b.values['variance']??0)).slice(0,8).map(x=>[getSeaData().practitioners.some(p=>p.id===x.key)||getSeaData().engagements.some(e=>e.id===x.key)?`[[${x.key}]]`:x.key,x.values['forecast']??0,x.values['actual']??0,round(-(x.values['variance']??0))])});
  out.tables=[{title:'Country comparison',columns:['Country','Actual utilisation %','Forecast utilisation %','Actual h','Forecast h'],rows:total.rows.map(r=>[r.key,r.values['actualPct']??null,r.values['forecastPct']??null,r.values['actual']??0,r.values['forecast']??0])},table('Main people with shortfall',people),table('Main projects with shortfall',projects)];
  source('reports',`${range.label} · Utilisation`,reportSearch);source('reports',`${range.label} · Forecast vs actual · Employee`,{...reportSearch,reportId:'forecast-actual',reportDim:'employee'});source('reports',`${range.label} · Forecast vs actual · Project`,{...reportSearch,reportId:'forecast-actual',reportDim:'project'});
 }else if(plan.tool==='person_schedule'){
  const p=scope.people.find(p=>p.id===(plan.personId||filters.employee?.[0]));if(p){out.answer='Weekly schedule for the selected person.';out.tables=[{title:`[[${p.id}]]`,columns:['Week commencing','Capacity h','Booked h','Free h'],rows:rangeWeeks(range).slice(0,52).map(w=>{const c=seaWeeklyCapacity(p,Math.floor((Date.parse(w)-Date.parse(weekAt(0,now).startDate))/604800000),getSeaData().allocations.filter(b=>b.practitionerId===p.id),now);return [w,c.capacityHours,c.bookedHours,c.remainingHours];})}];source('master-schedule','Person schedule',{seaFilters:{...filters,employee:[p.id]}});}else out.answer='Select a person or include an employee ID to see their schedule.';
 }else if(plan.tool==='engagement_summary'){
  const id=plan.engagementId||filters.engagement?.[0],e=getSeaData().engagements.find(e=>e.id===id);if(e){const r=runSeaReport('assignments',range,{...filters,engagement:[e.id]},'employee',[],now);out.answer=`[[${e.id}]]: ${r.total.values['hours']??0}h booked across the selected period.`;out.tables=[{title:'Staffed people',columns:['Person','Booked h','Billable h'],rows:r.rows.slice(0,100).map(r=>[`[[${r.key}]]`,r.values['hours']??0,r.values['billable']??0])}];source('master-schedule','Engagement summary',{seaFilters:{...filters,engagement:[e.id]}});}else out.answer='Select an engagement or include its project code to see a project summary.';
 }else if(plan.tool==='bench'){
  const rows=seaSupplyRows(scope.people,scope.bookings,now),t=supplyTotals(rows);out.answer=JSON.stringify(t);out.tables=[{title:'Bench',columns:['Person','Free h','Bench age weeks'],rows:rows.filter(r=>r.onBench).slice(0,100).map(r=>[`[[${r.person.id}]]`,r.freeHours,r.benchAge])}];source('capacity-bench','Current bench and availability');
 }else if(plan.tool==='open_roles'){
  const roles=scope.opportunities.flatMap(o=>o.roles.filter(r=>r.status==='open'&&(!plan.band||(r.bookingStatus??o.winBand)===plan.band)).map(r=>({r,band:r.bookingStatus??o.winBand})));out.answer=`${roles.length} open roles in the selected scope.`;out.tables=[{title:'Open demand',columns:['Project','Level','Win band','h/week','Start'],rows:roles.slice(0,100).map(({r,band})=>[`[[${r.engagementId}]]`,r.level,band,r.hoursPerWeek,r.start])}];source('pipeline',plan.band||'All win bands');
 }else if(plan.tool==='alerts'){
  const a=getSeaAlerts(p=>ids.has(p.id),{asOf:now}).filter(a=>!filters.engagement?.length||a.engagementIds.some(id=>filters.engagement?.includes(id)));out.answer=`${a.length} alert occurrences across the forecast window; ${a.filter(x=>x.week<=0).length} current or overdue.`;out.tables=[{title:'Top risks · first 20',columns:['Rule','Severity','Person','Observed','Threshold','Week'],rows:a.slice(0,20).map(a=>[a.kind,a.severity,a.employeeId?`[[${a.employeeId}]]`:'Unfilled role',a.observed,a.threshold,a.weekCommencing])}];source('dashboard','Current and forecast alerts');
 }else if(plan.tool==='change_history'){
  const rows=seaChangeHistory.all().filter(c=>!c.employeeId||employeeIds.has(c.employeeId));out.answer=`${rows.length} recorded schedule/role changes in this scope.`;out.tables=[{title:'Recent changes',columns:['Kind','Person','Source','When'],rows:rows.slice(-20).reverse().map(c=>[c.kind,c.employeeId?`[[${c.employeeId}]]`:'Role',c.source,new Date(c.time).toLocaleString('en-SG')])}];source('data','Upload history');source('master-schedule','Cell history');
 }else{out.answer=Object.values(SUPPLY_DEFINITIONS).map(d=>`${d.label}: ${d.definition}`).join(' ');source('capacity-bench','Availability definitions');source('reports','Actual utilisation = recorded actual hours ÷ completed-week capacity; forecast utilisation = forecast hours ÷ period capacity.');}
 return out;
}
export function logSeaAsk(question:string,evidence:SeaAskEvidence,mode:string){auditEvents.push({id:crypto.randomUUID(),timestamp:new Date().toISOString(),agent:getPersona()?.name??'SEA Scheduler',action:'SEA Ask Atlas question',dataAccessed:evidence.tools.map(t=>`sea.${t}`),outcome:JSON.stringify({question:anonymiseSeaQuestion(question),tools:evidence.tools,filters:evidence.sources.map(s=>s.filters),mode}),humanOverride:false});}