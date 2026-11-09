export type Region = 'AP' | 'SEA';
export interface RegionProfile {
  /** SEA-only rule thresholds; legacy AP profiles and alerts ignore these. */
  seaAlertThresholds?:import('@/data/sea-alert-rules').SeaAlertThresholds;
  forecastWeeks: number;
  standardWeekHours: number;
  overallocationHours: number;
  benchAlertWeeks: number;
  upcomingBenchWeeks: number;
  partialAvailabilityPct: number;
  highWinStartWeeks: number;
  fullDayLeaveHours: number;
  winBands: Record<string, number>;
  menu: string[];
  personas: string[];
  features: { demandVsSupply: boolean; practitionerRequest: boolean; recruitmentFields: boolean };
}
export const SEA_COUNTRIES = ['Singapore', 'Malaysia', 'Indonesia', 'Thailand', 'Vietnam', 'Philippines'] as const;
const modules = ['dashboard','scheduling','availability-roster','summary','location-level','weekly-trend','bench','pipeline','request','approvals','talent-search','reports','audit','admin'];
const personas = ['regional-managing-partner','practice-manager','project-manager','engagement-manager','resource-manager','partner','practitioner','coach','pursuit-lead'];
export const REGION_PROFILES: Record<Region, RegionProfile> = {
  AP: { forecastWeeks:13, standardWeekHours:40, overallocationHours:40, benchAlertWeeks:4, upcomingBenchWeeks:6, partialAvailabilityPct:80, highWinStartWeeks:2, fullDayLeaveHours:8,
    winBands:{Sold:100,'High Win':75,'Medium Win':50,'Low Win':25}, menu:[...modules], personas:[...personas], features:{demandVsSupply:true,practitionerRequest:true,recruitmentFields:true} },
  SEA: { forecastWeeks:12, standardWeekHours:40, overallocationHours:40, benchAlertWeeks:4, upcomingBenchWeeks:6, partialAvailabilityPct:80, highWinStartWeeks:2, fullDayLeaveHours:8,
    seaAlertThresholds:{overdueDays:0,soldGapRoles:0,multipleSoftBookings:1,overlapToleranceHours:0,clashToleranceHours:0},
    winBands:{Sold:100,'High Win':75,'Medium Win':50,'Low Win':25}, menu:modules.filter(m=>m!=='demand-vs-supply'), personas:['sea-scheduler','sea-rm-lead','sea-admin'], features:{demandVsSupply:false,practitionerRequest:false,recruitmentFields:false} },
};
// Explicit context, not inferred from Singapore: legacy stories remain AP by default.
let activeRegion: Region = 'AP';
export function getActiveRegion(): Region { return activeRegion; }
export function setActiveRegion(region: Region) { activeRegion = region; }
let profileOverride: ((region:Region)=>RegionProfile|undefined) | undefined;
export function registerRegionProfileOverride(reader:(region:Region)=>RegionProfile|undefined) { profileOverride=reader; }
export function getRegionProfile(region: Region = getActiveRegion()): RegionProfile { return profileOverride?.(region) ?? REGION_PROFILES[region]; }
export function regionFromCountry(country: string): Region { return (SEA_COUNTRIES as readonly string[]).includes(country) ? 'SEA' : 'AP'; }
export function countryInRegion(country: string, region: Region = getActiveRegion()): boolean { return region === 'AP' || regionFromCountry(country) === 'SEA'; }