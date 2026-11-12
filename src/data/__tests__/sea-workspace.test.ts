// Scale test (3,000): these assertions pin full-dataset counts.
import {afterEach,expect,it} from 'vitest';
import {canAccessSeaPage,parseSeaFilters,seaScope} from '../sea-workspace';
import {signIn,switchRegion} from '../session';
import {getSeaSettings,saveSeaSettings,seaSettingsStore,seaChanges} from '../sea-settings';
import {getRegionProfile,REGION_PROFILES} from '@/config/regions';
import {getHolidays,getCalendarSettings} from '../admin-calendar';
import { setSeaDataSize } from '../sea-seed';
setSeaDataSize('scale',false);
afterEach(()=>{seaSettingsStore.set([]);seaChanges.set([]);switchRegion('AP');});
it('allows SEA Admin only into SEA Admin',()=>{expect(canAccessSeaPage('admin','sea-admin')).toBe(true);expect(canAccessSeaPage('admin','sea-rm-lead')).toBe(false);expect(canAccessSeaPage('admin','sea-scheduler')).toBe(false);});
it('allows RM Lead only into overview',()=>{expect(canAccessSeaPage('overview','sea-rm-lead')).toBe(true);expect(canAccessSeaPage('overview','sea-scheduler')).toBe(false);});
it('never allows AP-only SEA page names',()=>{for(const p of ['assignments','requests','partner-view','capacity','demand','demand-vs-supply','request'])expect(canAccessSeaPage(p,'sea-admin')).toBe(false);});
it('scopes all employee rows to Singapore consistently',()=>{const scope=seaScope({country:['Singapore']});expect(scope.people).toHaveLength(650);expect(scope.people.every(p=>p.country==='Singapore')).toBe(true);expect(scope.bookings.every(a=>scope.people.some(p=>p.id===a.practitionerId))).toBe(true);});
it('accepts shareable multiselect URL data',()=>{expect(parseSeaFilters('{"country":["Singapore","Malaysia"],"level":["Manager"]}')).toEqual({country:['Singapore','Malaysia'],level:['Manager']});});
it('blocks Scheduler changes',()=>{switchRegion('SEA');signIn('sea-scheduler');expect(()=>saveSeaSettings(getSeaSettings())).toThrow();expect(seaChanges.all()).toHaveLength(0);});
it('saves SEA forecast and audits without changing AP',()=>{switchRegion('SEA');signIn('sea-admin');const next=structuredClone(getSeaSettings());next.profile.forecastWeeks=18;saveSeaSettings(next);expect(getRegionProfile('SEA').forecastWeeks).toBe(18);expect(getRegionProfile('AP')).toEqual(REGION_PROFILES.AP);expect(seaChanges.all()).toHaveLength(1);});
it('uses separate SEA financial year and holidays',()=>{switchRegion('SEA');signIn('sea-admin');const next=structuredClone(getSeaSettings());next.fyStart='07-01';next.holidays=[];saveSeaSettings(next);expect(getCalendarSettings().fyStart).toBe('07-01');expect(getHolidays()).toHaveLength(0);switchRegion('AP');expect(getCalendarSettings().fyStart).toBe('06-01');expect(getHolidays().length).toBeGreaterThan(0);});