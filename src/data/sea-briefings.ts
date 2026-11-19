import { seaScope, type SeaFilters } from './sea-workspace';
import { actualSeries,forecastSeries,overviewNumbers,type OverviewNumbers } from './sea-overview';
import { seaSupplyRows } from './sea-capacity-bench';
import { getSeaAlerts } from './sea-alerts';
import { seaAlertAgeDays,getSeaAlertQueue,getOpenSeaAlerts } from './sea-alert-queue';
import { currentFyPeriod,periodRange,runSeaReport,seaActualRanges,type ReportResult } from './sea-reports';
import { seaChangeHistory } from './sea-history-store';
import { getSeaHistory,actualsAsOf,getSeaActuals } from './sea-history';
import { weekAt,commencingLabel } from './calendar';
import { draftFollowUps,leakageRows,leakageRange } from './sea-leakage';
import { getPersona } from './session';
import { getSeaData } from './sea-seed';

export type BriefPage='/sea/overview'|'/sea/dashboard'|'/sea/capacity-bench'|'/sea/pipeline'|'/sea/reports'|'/sea/data';
export interface BriefLine {text:string;page:BriefPage;search:{seaFilters:SeaFilters;reportRange?:{from:string;to:string};reportId?:'forecast-actual';reportDim?:'country'|'employee'|'project'}}
export interface SeaBriefing {title:string;scope:string;asOf:string;sections:{title:string;lines:BriefLine[]}[];numbers?:OverviewNumbers}
export function scopeLabel(f:SeaFilters){return Object.entries(f).filter(([,v])=>v?.length).map(([k,v])=>`${k}: ${v?.join(', ')}`).join(' · ')||'All SEA';}
export function briefingText(b:SeaBriefing){return [b.title,b.scope,`Data as of ${b.asOf}`,...b.sections.flatMap(s=>[s.title,...s.lines.map(l=>l.text)])].join('\n');}
const briefCache=new Map<string,SeaBriefing>();
export function buildSeaBriefing(kind:'weekly'|'leadership',filters:SeaFilters={},now=new Date()):SeaBriefing{
 const key=`${kind}|${JSON.stringify(filters)}|${now.toISOString().slice(0,13)}|${seaChangeHistory.all().length}|${getSeaActuals().reduce((n,r)=>n+r.actualHours,0)}`;const hit=briefCache.get(key);if(hit)return hit;
 const b=buildSeaBriefingRaw(kind,filters,now);if(briefCache.size>20)briefCache.clear();briefCache.set(key,b);return b;
}
function buildSeaBriefingRaw(kind:'weekly'|'leadership',filters:SeaFilters,now:Date):SeaBriefing{
 const s=seaScope(filters),ids=new Set(s.people.map(p=>p.id)),rows=seaSupplyRows(s.people,s.bookings,now),alerts=getOpenSeaAlerts(undefined,now.getTime(),getSeaAlerts(undefined,{asOf:now})).filter(a=>!a.employeeId||ids.has(a.employeeId));
 const n=overviewNumbers(rows,actualSeries(ids,'country'),forecastSeries(rows,'country'),s.opportunities,alerts,a=>seaAlertAgeDays(a,now.getTime()),'country');
 const cur=currentFyPeriod(now.toISOString().slice(0,10)),range=seaActualRanges(now).period,previous=periodRange('custom','',{from:new Date(Date.parse(range.from)-28*86400000).toISOString().slice(0,10),to:new Date(Date.parse(range.from)-86400000).toISOString().slice(0,10)});
 const currentReport=runSeaReport('utilisation',range,filters,'country',[],now),last=runSeaReport('utilisation',previous,filters,'country',[],now);
 const line=(text:string,page:BriefPage='/sea/overview',extra:Partial<BriefLine['search']>={}):BriefLine=>({text,page,search:{seaFilters:filters,...extra}});
 const delta=(key:string)=>{const a=currentReport.total.values[key],b=last.total.values[key];return a===null||a===undefined||b===null||b===undefined?'not available':`${Math.round((a-b)*10)/10>=0?'+':''}${Math.round((a-b)*10)/10} points`;};
 const week=weekAt(0,now).startDate,changes=seaChangeHistory.all().filter(c=>c.time.slice(0,10)>=week&&c.time<=now.toISOString()&&(!c.employeeId||ids.has(c.employeeId)));
 const groups=getSeaAlertQueue(undefined,now.getTime(),alerts).slice(0,3);
 const focus=n.focus?`Prioritise ${n.focus.key}; its actual utilisation is ${Math.abs(n.focus.gapPts)} points below forecast.`:'Prioritise firm staffing gaps, capacity clashes and follow-up on recorded actuals.';
 return {title:kind==='leadership'?'Leadership brief':'Weekly SEA update',scope:`${scopeLabel(filters)} · ${range.label} · ${commencingLabel(week)}`,asOf:`Actuals as of ${actualsAsOf()}`,numbers:n,sections:[
  {title:'Headlines · same definitions as SEA overview',lines:[line(`YTD actual utilisation ${n.ytdActualPct}% (YTD forecast ${n.ytdForecastPct}%).`),line(`Next 12 weeks forecast ${n.next12Pct}%; bench ${n.benchPct}%; available now ${n.availableFte} FTE.`),line(`${n.openSoldRoles} open Sold roles; ${n.openAlerts} open alerts; ${n.benchOver} people on extended bench.`)]},
  {title:'Change vs last period · like-for-like report periods',lines:[line(`Period actual utilisation ${currentReport.total.values['actualPct']??'not available'}% (${delta('actualPct')} vs last period); forecast ${currentReport.total.values['forecastPct']??'not available'}% (${delta('forecastPct')}).`,'/sea/reports',{reportRange:range}),line(`Last period actual ${last.total.values['actualPct']??'not available'}%; forecast ${last.total.values['forecastPct']??'not available'}%.`,'/sea/reports',{reportRange:previous}),line('Historic bench, available FTE, Sold-gap and alert snapshots are not available; their period changes are not estimated.')]},
  {title:'Top risks',lines:groups.length?groups.map(g=>line(`${g.name}: ${g.alerts.length} open alerts (${g.severity.toLowerCase()} urgency${g.alerts.some(a=>!a.employeeId)?'; includes region-wide role alerts, as on overview':''}).`,'/sea/dashboard')):[line('No open risks in the selected scope.','/sea/dashboard')]},
  {title:'What changed this week',lines:[line(`${changes.length} schedule or role changes recorded since ${commencingLabel(week)}.`,'/sea/data'),...changes.slice(-2).reverse().map(c=>line(`${c.kind==='booking'?'Schedule':'Role'} updated via ${c.source}${c.employeeId?` for [[${c.employeeId}]]`:''}.`,'/sea/data'))]},
  {title:'Suggested focus',lines:[line(focus),line('Review the top risks with owning teams; confirm staffing on Pipeline and investigate missing timesheets before changing schedules.','/sea/dashboard')]}
 ]};
}
export function buildPageSummary(page:BriefPage,filters:SeaFilters,texts:string[],now=new Date()):SeaBriefing{return {title:'Summarise this page',scope:scopeLabel(filters),asOf:now.toLocaleString('en-SG'),sections:[{title:page.split('/').pop()?.replaceAll('-',' ')??'SEA',lines:texts.slice(0,6).map(text=>({text,page,search:{seaFilters:filters}}))}]};}
export function reportSummary(r:ReportResult){return [`${r.range.label} · ${r.dim} · ${r.rows.length} visible groups.`,...r.columns.slice(0,4).map(c=>`${c.label}: ${r.total.values[c.key]??'not available'}${c.unit?` ${c.unit}`:''}.`),'Totals reflect the selected report, date range, filters and drill-down.'];}
export function practitionerDraft(filters:SeaFilters){const s=seaScope(filters),ids=new Set(s.people.map(p=>p.employeeId)),drafts=draftFollowUps(leakageRows(leakageRange('period'),ids));return drafts.map(d=>({id:d.employeeId,name:d.name,subject:d.subject,body:d.body}));}
export function partnerDraft(b:SeaBriefing){return {subject:`${b.title} · SEA`,body:`Dear Partners,\n\n${briefingText(b)}\n\nSuggested actions are for review, not confirmed staffing decisions.\n\nKind regards,\n${getPersona()?.name??'SEA Scheduling'}`};}
let nameMap:Map<string,string>|null=null,nameSrc:unknown=null;
export function summariseChangesNames(text:string){if(!text.includes('[['))return text;const list=getSeaData().practitioners;if(!nameMap||nameSrc!==list){nameMap=new Map(list.map(p=>[p.id,p.name]));nameSrc=list;}const m=nameMap;return text.replace(/\[\[(.*?)\]\]/g,(all,id:string)=>m.get(id)??all);}