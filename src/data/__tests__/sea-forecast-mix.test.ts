import {it,expect,afterEach} from 'vitest';
import {generateSeaData} from '../sea-seed';
import {SEA_ACTIVITIES,validateSeaBooking} from '../sea-bookings';
import {gridRows} from '../sea-master-grid';
import {getSeaSettings,seaSettingsStore,saveSeaSettings} from '../sea-settings';
import {switchRegion,signIn} from '../session';
import {SEA_COUNTRIES} from '@/config/regions';
import {weekAt} from '../calendar';
const date=new Date('2026-11-19T02:40:00Z'),data=generateSeaData(date,'scale');
afterEach(()=>{seaSettingsStore.set([]);switchRegion('AP');});
function cohort(id:string){const lines=data.allocations.filter(b=>b.practitionerId===id&&b.endWeek>=0),total=(w:number)=>lines.reduce((n,b)=>n+(b.hoursByWeek[weekAt(w,date).startDate]??0),0);return !total(0)?'free':!total(11)?'rolloff':lines.some(b=>b.bookingStatus!=='Sold')?'tentative':total(0)<32?'partial':'full';}
it('removes the activity from settings, seed and validation without converting deleted hours',()=>{
 expect(SEA_ACTIVITIES).toEqual(['Billable','Firm initiative','Business development','Proposal support']);expect(data.allocations.some(b=>b.activityType==='Training')).toBe(false);
 const settings=structuredClone(getSeaSettings());settings.activityTypes.push('Training');seaSettingsStore.set([settings]);expect(getSeaSettings().activityTypes).not.toContain('Training');const b=data.allocations[0];if(!b)throw Error('Missing booking');expect(()=>validateSeaBooking({...b,activityType:'Training'},['Training'])).toThrow();
});
it('interleaves roughly 55/15/10/10/10 forecast cohorts in each country and level',()=>{
 // Part-time full cohorts use their contracted hours; identify the generator bands by end/status and name position.
 const buckets=new Map<string,typeof data.practitioners>();for(const p of data.practitioners){const key=`${p.country}:${p.levelBand}`;buckets.set(key,[...(buckets.get(key)??[]),p]);}
 for(const people of buckets.values()){people.sort((a,b)=>a.name.localeCompare(b.name));for(let index=0;index<people.length;index++){const p=people[index];if(!p||['SEA-100002','SEA-100003','SEA-100005','SEA-100008','SEA-100081','SEA-100150','SEA-100231','SEA-100025','SEA-100105','SEA-100185','SEA-100299','SEA-100448'].includes(p.id))continue;const slot=(4+(index*7)+SEA_COUNTRIES.findIndex(country=>country===p.country)*3)%20,lines=data.allocations.filter(b=>b.practitionerId===p.id&&b.endWeek>=0),hours=lines.reduce((n,b)=>n+(b.hoursByWeek[weekAt(0,date).startDate]??0),0);if(slot<11){expect(lines.every(b=>b.bookingStatus==='Sold'&&b.activityType==='Billable'&&b.endWeek===11)).toBe(true);expect(hours).toBeGreaterThanOrEqual(Math.min(32,p.contractedFte*40));expect(hours).toBeLessThanOrEqual(40);}else if(slot<14){expect(hours).toBeGreaterThanOrEqual(8);expect(hours).toBeLessThanOrEqual(24);}else if(slot<16){expect(hours).toBeGreaterThan(0);expect(lines.every(b=>b.endWeek>=2&&b.endWeek<=8)).toBe(true);}else if(slot<18){expect(lines.every(b=>['High Win','Medium Win'].includes(b.bookingStatus))).toBe(true);}else expect(lines).toHaveLength(0);}}
});
it('defaults to the requested level order and names, with a mixed first screen',()=>{
 const rows=gridRows(data.practitioners,data.allocations,[],'none',new Set(),false,new Map()).filter(r=>r.kind!=='group');expect([...new Set(rows.map(r=>r.person.levelBand))]).toEqual(['Consultant','Senior Consultant','Analyst','Manager','Senior Manager','Director']);
 const first=rows.slice(0,25);expect(first.some(r=>cohort(r.person.id)==='free')).toBe(true);expect(first.some(r=>cohort(r.person.id)==='full')).toBe(true);expect(first.some(r=>cohort(r.person.id)==='partial')).toBe(true);expect(first.map(r=>r.person.name)).toEqual(first.map(r=>r.person.name).sort((a,b)=>a.localeCompare(b)));
});
it('saved Admin level order changes default/reset sorting while column sorts remain independent',()=>{
 switchRegion('SEA');signIn('sea-admin');const settings=structuredClone(getSeaSettings());settings.masterScheduleLevelOrder=['Senior Manager','Manager','Analyst','Senior Consultant','Consultant','Director'];saveSeaSettings(settings);
 const rows=(sort?:import('../sea-master-grid').GridSort)=>gridRows(data.practitioners,data.allocations,[],'none',new Set(),false,new Map(),sort);
 expect(rows()[0]).toMatchObject({person:{levelBand:'Senior Manager'}});const names=rows({column:'name',direction:'desc'}).filter(r=>r.kind!=='group').map(r=>r.person.name);expect(names).toEqual([...names].sort((a,b)=>b.localeCompare(a)));expect(rows()[0]).toMatchObject({person:{levelBand:'Senior Manager'}});
 settings.masterScheduleLevelOrder=['Consultant'];expect(()=>saveSeaSettings(settings)).toThrow();
});