import { SEA_LEVELS, seaLevel } from './sea-levels';
import { getSeaData } from './sea-seed';
import { getPersona } from './session';
import { createLocalList } from './local-store';
import { getSeaSettings } from './sea-settings';
import { getRegionProfile } from '@/config/regions';
import { workforceOfferings } from './workforce-org';
import type { Allocation } from './types';
import type { SeaBooking } from './sea-bookings';
import { getSeaOpportunities } from './sea-opportunities';

export const SEA_PAGES = [
  {slug:'dashboard',label:'Dashboard & Alerts'}, {slug:'overview',label:'SEA overview',role:'sea-rm-lead'},
  {slug:'master-schedule',label:'Master Schedule'}, {slug:'capacity-bench',label:'Capacity & Bench'},
  {slug:'pipeline',label:'Pipeline & Role fill'}, {slug:'skill-search',label:'Skill Search'},
  {slug:'utilisation-leakage',label:'Utilisation Leakage'}, {slug:'reports',label:'Reports'},
  {slug:'data',label:'Data'}, {slug:'admin',label:'Admin',role:'sea-admin'},
] as const;
export type SeaPage = typeof SEA_PAGES[number]['slug'];
export function canAccessSeaPage(page:string,profile=getPersona()?.profileId) {
  const entry=SEA_PAGES.find(p=>p.slug===page);
  return !!entry && !!profile && ['sea-scheduler','sea-rm-lead','sea-admin'].includes(profile) && (!('role' in entry)||entry.role===profile);
}
export const SEA_FILTER_KEYS=['country','level','offering','employee','engagement','bookingStatus','activityType'] as const;
export type SeaFilterKey=typeof SEA_FILTER_KEYS[number];
export type SeaFilters=Partial<Record<SeaFilterKey,string[]>>;
export function parseSeaFilters(value:unknown):SeaFilters {
  if(typeof value==='string'){try{value=JSON.parse(value);}catch{return {};}}
  if(!value||typeof value!=='object')return {};
  const result:SeaFilters={};
  for(const key of SEA_FILTER_KEYS){const raw=(value as Record<string,unknown>)[key];if(Array.isArray(raw)){const values=[...new Set(raw.filter((v):v is string=>typeof v==='string'))];if(values.length)result[key]=key==='level'?values.map(seaLevel):values;}}
  return result;
}
export const seaSavedFilters=createLocalList<{id:string;user:string;name:string;filters:SeaFilters}>('atlas-sea-saved-filters');
export function seaOffering(id:string){return workforceOfferings.find(o=>o.id===id)?.name??id;}
export function seaBookingBand(a:Allocation) { return (a as Partial<SeaBooking>).bookingStatus??(a.status==='confirmed'?'Sold':'High Win'); }
export function seaActivity(a:Allocation) { return (a as Partial<SeaBooking>).activityType??'Billable'; }
const matches=(list:string[]|undefined,value:string)=>!list?.length||list.includes(value);
export function seaScope(filters:SeaFilters) {
  const d=getSeaData();
  const opportunityEngagement=new Map(d.engagements.map(e=>[e.opportunityCode,e.id]));
  const bookings=d.allocations.filter(a=>matches(filters.engagement,a.engagementId)&&matches(filters.bookingStatus,seaBookingBand(a))&&matches(filters.activityType,seaActivity(a)));
  const ids=new Set(bookings.map(a=>a.practitionerId));
  const bookingFilter=!!(filters.engagement?.length||filters.bookingStatus?.length||filters.activityType?.length);
  const people=d.practitioners.filter(p=>matches(filters.country,p.homeCountry)&&matches(filters.level,p.levelBand)&&matches(filters.offering,p.offeringId)&&matches(filters.employee,p.id)&&(!bookingFilter||ids.has(p.id)));
  const peopleIds=new Set(people.map(p=>p.id));
  const scopedBookings=bookings.filter(a=>peopleIds.has(a.practitionerId));
  const capabilities=new Set(people.map(p=>p.capability));
  const engagements=d.engagements.filter(e=>matches(filters.country,e.country??'')&&matches(filters.engagement,e.id)&&(!filters.offering?.length||capabilities.has(e.capability)));
  const opportunities=getSeaOpportunities().map(o=>({...o,roles:o.roles.filter(r=>matches(filters.bookingStatus,r.bookingStatus??o.winBand)&&matches(filters.activityType,r.activityType??'Billable'))})).filter(o=>matches(filters.country,o.country??'')&&matches(filters.engagement,opportunityEngagement.get(o.id)??'')&&(!filters.bookingStatus?.length||matches(filters.bookingStatus,o.winBand)||o.roles.length>0)&&(!filters.offering?.length||o.requiredRoles.some(r=>matches(filters.offering,r.offeringId??'')))&&(!filters.employee?.length||o.roles.some(r=>matches(filters.employee,r.assignedPersonId??'')||matches(filters.employee,r.proposedPersonId??'')))&&(!filters.activityType?.length||o.roles.length>0));
  return {people,bookings:scopedBookings,engagements,opportunities,total:d.practitioners.length};
}
export function seaFilterOptions() {
  const d=getSeaData();const option=(value:string,label=value)=>({value,label,group:''});
  return {
    country:[...new Set(d.practitioners.map(p=>p.homeCountry))].map(v=>option(v)),
    level:SEA_LEVELS.map(v=>option(v)),
    offering:[...new Set(d.practitioners.map(p=>p.offeringId))].map(v=>option(v,seaOffering(v))),
    employee:d.practitioners.map(p=>option(p.id,`${p.name} · ${p.id}`)),
    engagement:d.engagements.map(e=>option(e.id,`${e.engagementCode} · ${e.name}`)),
    bookingStatus:Object.keys(getRegionProfile('SEA').winBands).map(v=>option(v)),
    activityType:getSeaSettings().activityTypes.map(v=>option(v)),
  };
}