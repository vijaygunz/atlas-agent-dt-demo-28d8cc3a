import { countryInRegion, getRegionProfile, type Region } from '@/config/regions';
import type { Allocation, Engagement, Opportunity, Practitioner } from './types';
import { getFilteredPractitioners, getUtilisationByWeek, getCapacityByWeek, type PractitionerFilter } from './selectors';
import { regionFromCountry } from '@/config/regions';

export function regionalRecords<T extends {country:string}>(records:readonly T[],region?:Region):T[] { return records.filter(r=>countryInRegion(r.country,region)); }
export function regionalPeople(people:readonly Practitioner[],region?:Region) { return people.filter(p=>countryInRegion(p.homeCountry||p.country,region)); }
export function bookingRegion(a:Allocation,people:readonly Practitioner[],projects:readonly Engagement[]) {
  const p=people.find(p=>p.id===a.practitionerId), e=projects.find(e=>e.id===a.engagementId);
  const country=e?.country||p?.homeCountry||p?.country;
  const crossBorder=!!(p&&e&&(p.homeCountry||p.country)!==e.country);
  return {region:country?regionFromCountry(country):undefined,crossBorder,chips:crossBorder?['Cross-border']:[]};
}
export function regionalCapacity(filter?:PractitionerFilter) { return {people:getFilteredPractitioners(filter),utilisation:getUtilisationByWeek(filter),capacity:getCapacityByWeek(filter)}; }
export function partialAvailability(bookedPct:number) { return bookedPct>0&&bookedPct<getRegionProfile().partialAvailabilityPct; }
export function overallocated(hours:number) { return hours>getRegionProfile().overallocationHours; }
export function benchAlert(ageWeeks:number) { return ageWeeks>=getRegionProfile().benchAlertWeeks; }
export function highWinStartingSoon(o:Opportunity) { const p=getRegionProfile();return o.probabilityPct>=(p.winBands['High Win']??0)&&o.expectedStartWeek>=0&&o.expectedStartWeek<p.highWinStartWeeks; }
export function winProbability(band:string) { return getRegionProfile().winBands[band]; }
export function fullDayLeaveHours(days:number) { return days*getRegionProfile().fullDayLeaveHours; }