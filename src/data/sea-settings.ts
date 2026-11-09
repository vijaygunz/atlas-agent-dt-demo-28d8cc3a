import { createLocalList } from './local-store';
import { REGION_PROFILES, registerRegionProfileOverride, type RegionProfile } from '@/config/regions';
import { getPersona } from './session';
import { auditEvents } from './seed';
import { seedHolidays, validHoliday, registerSeaCalendar, type PublicHoliday } from './admin-calendar';

export const SEA_ROLES = ['Scheduler', 'SEA RM Lead', 'SEA Admin'] as const;
export const SEA_FIELDS = ['Leaving date', 'Notice period', 'Perf util %', 'Compensation band', 'Visa status', 'Rates', 'Revenue'] as const;
export interface SeaSettings {
  id: string; profile: RegionProfile; activityTypes: string[]; fyStart: string;
  restrictedFields: Record<string, string[]>; holidays: PublicHoliday[];
}
export const seaSettingsStore = createLocalList<SeaSettings>('atlas-sea-settings');
export const seaChanges = createLocalList<{id:string;who:string;when:string;detail:string}>('atlas-sea-admin-changes');
let defaults:SeaSettings|undefined;
export function getSeaSettings(): SeaSettings {
  if(!defaults)defaults={
    id:'SEA', profile: structuredClone(REGION_PROFILES.SEA), activityTypes:['Client delivery','Pursuit','Training','Internal','Leave'], fyStart:'06-01',
    restrictedFields:Object.fromEntries(SEA_FIELDS.map(field=>[field,['SEA RM Lead','SEA Admin']])),
    holidays:seedHolidays().filter(h=>['SG','MY','ID','TH','VN','PH'].includes(h.country)),
  };
  return seaSettingsStore.all()[0] ?? defaults;
}
registerRegionProfileOverride(region=>region==='SEA'?seaSettingsStore.all()[0]?.profile:undefined);
registerSeaCalendar(()=>getSeaSettings());
export function canAccessSeaAdmin() { return getPersona()?.profileId === 'sea-admin'; }
export function saveSeaSettings(next:SeaSettings) {
  if (!canAccessSeaAdmin()) throw Error('SEA Admin only.');
  const numbers = ['forecastWeeks','standardWeekHours','overallocationHours','benchAlertWeeks','upcomingBenchWeeks','partialAvailabilityPct','highWinStartWeeks','fullDayLeaveHours'] as const;
  if(numbers.some(k=>!Number.isFinite(next.profile[k])||next.profile[k]<=0))throw Error('Settings must be positive numbers.');
  if(!Number.isInteger(next.profile.forecastWeeks)||next.profile.forecastWeeks>52)throw Error('Forecast must be 1–52 weeks.');
  if(Object.values(next.profile.winBands).some(v=>!Number.isFinite(v)||v<0||v>100))throw Error('Win bands must be between 0 and 100.');
  if(!/^\d{2}-\d{2}$/.test(next.fyStart)||Number.isNaN(Date.parse(`2027-${next.fyStart}`))||new Date(`2027-${next.fyStart}`).toISOString().slice(5,10)!==next.fyStart)throw Error('Choose a valid financial-year start.');
  if(!next.activityTypes.length||next.activityTypes.some(a=>!a.trim()))throw Error('At least one named activity type is required.');
  if(next.holidays.some(h=>!validHoliday(h)||!['SG','MY','ID','TH','VN','PH'].includes(h.country)))throw Error('Check holiday countries, dates and names.');
  if(Object.values(next.restrictedFields).some(roles=>roles.some(role=>!(SEA_ROLES as readonly string[]).includes(role))))throw Error('Choose valid SEA roles.');
  const before=getSeaSettings();
  const changed=Object.keys(next).filter(key=>JSON.stringify(before[key as keyof SeaSettings])!==JSON.stringify(next[key as keyof SeaSettings]));
  if(!changed.length)return;
  // SEA cannot enable the two AP-only modules through configuration.
  next.profile.features.demandVsSupply=false; next.profile.features.practitionerRequest=false;
  const who=getPersona()?.name??'SEA Admin',when=new Date().toISOString(),id=crypto.randomUUID();
  const detail=`Updated ${changed.join(', ')}`;
  seaSettingsStore.set([structuredClone(next)]);
  seaChanges.set([{id,who,when,detail},...seaChanges.all()]);
  auditEvents.push({id:`aud-sea-admin-${id}`,timestamp:when,agent:who,action:'SEA Admin settings',dataAccessed:changed.map(k=>`sea.${k}`),outcome:detail,humanOverride:true});
}