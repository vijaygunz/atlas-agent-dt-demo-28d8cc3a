import { createLocalList } from './local-store';
import { seaSourceRows } from './sea-source-store';
import { REGION_PROFILES, registerRegionProfileOverride, type RegionProfile } from '@/config/regions';
import { getPersona } from './session';
import { auditEvents } from './seed';
import { seedHolidays, validHoliday, registerSeaCalendar, type HolidayCountry, type PublicHoliday } from './admin-calendar';
import {canUndoBatch} from '@/components/sea/standard-rules';
import { SEA_ACTIVITIES, SEA_LEAVE_TYPES, isRemovedSeaActivity, registerSeaLeave, type SeaDayLeave } from './sea-bookings';
import { SEA_MASTER_LEVEL_ORDER, SEA_LEVELS, normaliseMasterLevelOrder } from './sea-levels';
import { seedSeaAlertRules, validSeaAlertRule, DEFAULT_SEA_ALERT_THRESHOLDS, type SeaAlertRule } from './sea-alert-rules';

export const SEA_ROLES = ['Scheduler', 'SEA RM Lead', 'SEA Admin'] as const;
export const SEA_FIELDS = ['Leaving date', 'Notice period', 'Perf util %', 'Compensation band', 'Visa status', 'Rates', 'Revenue', 'Practitioner remarks'] as const;
export interface SeaSettings {
  masterScheduleLevelOrder?:string[];
  alertRules?:SeaAlertRule[];
  leave?:SeaDayLeave[];
  id: string; profile: RegionProfile; activityTypes: string[]; fyStart: string;
  restrictedFields: Record<string, string[]>; holidays: PublicHoliday[];
}
export const seaSettingsStore = createLocalList<SeaSettings>('atlas-sea-settings');
export const seaChanges = createLocalList<{id:string;who:string;when:string;detail:string}>('atlas-sea-admin-changes');
export const seaSettingsBatches=createLocalList<{id:string;savedAt:number;before:SeaSettings;after:SeaSettings;undone:boolean}>('atlas-sea-settings-batches');
export function undoSeaSettingsBatch(id:string,now=Date.now()) {
 if(!canAccessSeaAdmin())throw Error('SEA Admin only.');
 const batch=seaSettingsBatches.all().find(b=>b.id===id);
 if(!batch||batch.undone||!canUndoBatch(batch.savedAt,now))throw Error('This saved batch is no longer undoable.');
 const stable=(value:unknown):string=>value&&typeof value==='object'?Array.isArray(value)?'['+value.map(stable).join(',')+']':'{'+Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+':'+stable(v)).join(',')+'}':JSON.stringify(value)??'undefined';
 if(stable(getSeaSettings())!==stable(batch.after))throw Error('Settings changed after this batch. Undo the latest batch first.');
 seaSettingsStore.set([structuredClone(batch.before)]);
 seaSettingsBatches.set(seaSettingsBatches.all().map(b=>b.id===id?{...b,undone:true}:b));
 const who=getPersona()?.name??'SEA Admin',when=new Date(now).toISOString(),auditId=crypto.randomUUID();
 seaChanges.set([{id:auditId,who,when,detail:'Undid saved settings batch'},...seaChanges.all()]);
 auditEvents.push({id:`aud-sea-undo-${auditId}`,timestamp:when,agent:who,action:'SEA Admin settings reversal',dataAccessed:['sea.settings'],outcome:`Reversed batch ${id} within 24 hours`,humanOverride:true});
}
let defaults:SeaSettings|undefined;
export function getSeaSettings(): SeaSettings {
  if(!defaults)defaults={
    id:'SEA', profile: structuredClone(REGION_PROFILES.SEA), activityTypes:[...SEA_ACTIVITIES], masterScheduleLevelOrder:[...SEA_MASTER_LEVEL_ORDER], fyStart:'06-01',
    restrictedFields:Object.fromEntries(SEA_FIELDS.map(field=>[field,field==='Practitioner remarks'?[...SEA_ROLES]:['SEA RM Lead','SEA Admin']])),
    holidays:seedHolidays().filter(h=>['SG','MY','ID','TH','VN','PH'].includes(h.country)),
  };
  const saved=seaSettingsStore.all()[0];
  return saved?{...saved,activityTypes:saved.activityTypes.filter(a=>!isRemovedSeaActivity(a)),masterScheduleLevelOrder:normaliseMasterLevelOrder(saved.masterScheduleLevelOrder),restrictedFields:{'Practitioner remarks':[...SEA_ROLES],...saved.restrictedFields}}:defaults;
}
registerRegionProfileOverride(region=>region==='SEA'?seaSettingsStore.all()[0]?.profile:undefined);
let sourceCalendarCache:{settings:SeaSettings;rows:ReturnType<typeof seaSourceRows.all>;value:SeaSettings}|undefined;
registerSeaCalendar(()=>{const s=getSeaSettings(),rows=seaSourceRows.all();if(sourceCalendarCache?.settings===s&&sourceCalendarCache.rows===rows)return sourceCalendarCache.value;const codes:Record<string,HolidayCountry>={Singapore:'SG',Malaysia:'MY',Indonesia:'ID',Thailand:'TH',Vietnam:'VN',Philippines:'PH'},holidays=new Map(s.holidays.map(h=>[`${h.country}:${h.date}`,h]));for(const r of seaSourceRows.all().filter(r=>r.source==='holidays')){const v=r.values,country=codes[v['Country']??'']??'TH',date=v['Date']??'';holidays.set(`${country}:${date}`,{id:r.id,country,date,name:v['Name']??'',hours:Number(v['Hours'])});}const value={...s,holidays:[...holidays.values()]};sourceCalendarCache={settings:s,rows,value};return value;});
let sourceLeaveCache:{settings:SeaSettings;rows:ReturnType<typeof seaSourceRows.all>;leave:SeaDayLeave[]}|undefined;
registerSeaLeave(()=>{const settings=getSeaSettings(),rows=seaSourceRows.all();if(sourceLeaveCache?.settings===settings&&sourceLeaveCache.rows===rows)return sourceLeaveCache.leave;const types:Record<string,SeaDayLeave['type']>={AL:'Annual',SL:'Sick',PTO:'PTO'},leave=new Map((getSeaSettings().leave??[]).map(l=>[`${l.employeeId}:${l.date}:${l.type}`,l]));for(const r of seaSourceRows.all().filter(r=>r.source==='leave')){const v=r.values,l:SeaDayLeave={id:r.id,employeeId:v['Employee ID']??'',date:v['Date']??'',hours:Number(v['Hours']),type:types[v['Type']??'AL']??'Annual',status:(v['Status']??'approved') as 'approved'|'pending'|'rejected'};leave.set(`${l.employeeId}:${l.date}:${l.type}`,l);}const result=[...leave.values()];sourceLeaveCache={settings,rows,leave:result};return result;});
export function canAccessSeaAdmin() { return getPersona()?.profileId === 'sea-admin'; }
export function saveSeaSettings(next:SeaSettings) {
  if (!canAccessSeaAdmin()) throw Error('SEA Admin only.');
  if(next.masterScheduleLevelOrder&&(next.masterScheduleLevelOrder.length!==SEA_LEVELS.length||new Set(next.masterScheduleLevelOrder).size!==SEA_LEVELS.length||next.masterScheduleLevelOrder.some(level=>!(SEA_LEVELS as readonly string[]).includes(level))))throw Error('Include each supported level exactly once in the Master Schedule level order.');
  if(next.leave?.some(l=>!/^SEA-\d+$/.test(l.employeeId)||!/^\d{4}-\d{2}-\d{2}$/.test(l.date)||!Number.isFinite(Date.parse(l.date))||new Date(l.date).toISOString().slice(0,10)!==l.date||!Number.isFinite(l.hours)||l.hours<=0||l.hours>8||!SEA_LEAVE_TYPES.includes(l.type??'Annual')||!['approved','pending','rejected'].includes(l.status??'approved')))throw Error('Check leave employee, date, type, status and hours (above 0, up to 8).');
  if(next.alertRules&&(next.alertRules.some(r=>!validSeaAlertRule(r))||new Set(next.alertRules.map(r=>r.id)).size!==next.alertRules.length))throw Error('Check alert names, descriptions, severities and non-negative thresholds; week limits are at most 52.');
  const numbers = ['forecastWeeks','standardWeekHours','overallocationHours','benchAlertWeeks','upcomingBenchWeeks','partialAvailabilityPct','highWinStartWeeks','fullDayLeaveHours'] as const;
  if(numbers.some(k=>!Number.isFinite(next.profile[k])||next.profile[k]<=0))throw Error('Settings must be positive numbers.');
  if(!Number.isInteger(next.profile.forecastWeeks)||next.profile.forecastWeeks>52)throw Error('Forecast must be 1–52 weeks.');
  if(Object.values(next.profile.winBands).some(v=>!Number.isFinite(v)||v<0||v>100))throw Error('Win bands must be between 0 and 100.');
  if(!/^\d{2}-\d{2}$/.test(next.fyStart)||Number.isNaN(Date.parse(`2027-${next.fyStart}`))||new Date(`2027-${next.fyStart}`).toISOString().slice(5,10)!==next.fyStart)throw Error('Choose a valid financial-year start.');
  if(!next.activityTypes.length||next.activityTypes.some(a=>!a.trim()||isRemovedSeaActivity(a)))throw Error('Choose supported SEA activity types.');
  if(next.holidays.some(h=>!validHoliday(h)||!['SG','MY','ID','TH','VN','PH'].includes(h.country)||(h.hours!==undefined&&(!Number.isFinite(h.hours)||h.hours<=0||h.hours>8))))throw Error('Check holiday countries, dates, names and hours.');
  if(Object.values(next.restrictedFields).some(roles=>roles.some(role=>!(SEA_ROLES as readonly string[]).includes(role))))throw Error('Choose valid SEA roles.');
  const before=getSeaSettings();
  const changed=Object.keys(next).filter(key=>JSON.stringify(before[key as keyof SeaSettings])!==JSON.stringify(next[key as keyof SeaSettings]));
  if(!changed.length)return;
  // SEA cannot enable the two AP-only modules through configuration.
  next.profile.features.demandVsSupply=false; next.profile.features.practitionerRequest=false;
  const who=getPersona()?.name??'SEA Admin',when=new Date().toISOString(),id=crypto.randomUUID();
  const detail=`Updated ${changed.join(', ')}`;
  seaSettingsBatches.set([{id,savedAt:Date.now(),before:structuredClone(before),after:structuredClone(next),undone:false},...seaSettingsBatches.all()]);
  seaSettingsStore.set([structuredClone(next)]);
  seaChanges.set([{id,who,when,detail},...seaChanges.all()]);
  auditEvents.push({id:`aud-sea-admin-${id}`,timestamp:when,agent:who,action:'SEA Admin settings',dataAccessed:changed.map(k=>`sea.${k}`),outcome:detail,humanOverride:true});
}

/** Admin data API only: settings save/undo and audit remain the single configuration path. */
export function getSeaAlertRules():SeaAlertRule[]{
  const settings=getSeaSettings(),saved=new Map(settings.alertRules?.map(r=>[r.id,r]));
  return seedSeaAlertRules(settings.profile).map(rule=>{const override=saved.get(rule.id);return override?{...rule,name:override.name,description:override.description,severity:override.severity,enabled:override.enabled}:rule;});
}
export function saveSeaAlertRule(next:SeaAlertRule){
  if(!canAccessSeaAdmin())throw Error('SEA Admin only.');
  if(!validSeaAlertRule(next))throw Error('Choose a valid rule and non-negative threshold.');
  const settings=structuredClone(getSeaSettings()),profile=settings.profile;
  profile.seaAlertThresholds={...DEFAULT_SEA_ALERT_THRESHOLDS,...profile.seaAlertThresholds};
  switch(next.id){
    case 'overallocated':profile.overallocationHours=next.threshold;break;
    case 'bench-no-firm':profile.upcomingBenchWeeks=next.threshold;break;
    case 'extended-bench':profile.benchAlertWeeks=next.threshold;break;
    case 'high-win-start':profile.highWinStartWeeks=next.threshold;break;
    case 'overdue-demand':profile.seaAlertThresholds.overdueDays=next.threshold;break;
    case 'sold-gap':profile.seaAlertThresholds.soldGapRoles=next.threshold;break;
    case 'multiple-soft':profile.seaAlertThresholds.multipleSoftBookings=next.threshold;break;
    case 'overlap':profile.seaAlertThresholds.overlapToleranceHours=next.threshold;break;
    case 'leave-holiday':profile.seaAlertThresholds.clashToleranceHours=next.threshold;break;
  }
  settings.alertRules=getSeaAlertRules().map(r=>r.id===next.id?structuredClone(next):r);
  saveSeaSettings(settings);
}