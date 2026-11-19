import { beforeEach, afterEach, expect, it } from 'vitest';
import { buildSeaCv, isSeaCvPerson, seaCvSchedule, logSeaProfileView } from '../sea-cv';
import { generateSeaData, getSeaData, setSeaDataSize } from '../sea-seed';
import { seaSkillProfile } from '../sea-skill-search';
import { gridCell, gridWeeks } from '../sea-master-grid';
import { personSnapshot } from '../sea-quick-ask';
import { runSeaReport } from '../sea-reports';
import { signIn, switchRegion } from '../session';
import { auditEvents, practitioners, engagements, allocations } from '../seed';
import { seaSettingsStore, getSeaSettings } from '../sea-settings';
const now=new Date('2026-11-19T03:31:00Z');
beforeEach(()=>{setSeaDataSize('demo',false);switchRegion('SEA');signIn('sea-scheduler');});
afterEach(()=>{seaSettingsStore.set([]);switchRegion('AP');});
it('every Demo person has the requested level-specific count of detailed projects',()=>{
 const d=generateSeaData(now,'demo'),bands:Record<string,[number,number]>={Analyst:[2,3],Consultant:[3,5],'Senior Consultant':[4,6],Manager:[6,8],'Senior Manager':[7,10]};
 for(const p of d.practitioners){const cv=buildSeaCv(p,now),[min,max]=bands[p.levelBand]??[8,10];expect(cv.projects.length).toBeGreaterThanOrEqual(min);expect(cv.projects.length).toBeLessThanOrEqual(max);for(const project of cv.projects){expect(project.bullets).toHaveLength(4);expect(project.description.length).toBeGreaterThan(150);expect(project.skills.length+project.tools.length).toBeGreaterThanOrEqual(3);expect(project.start<project.end).toBe(true);}expect(cv.projects.map(p=>p.end)).toEqual(cv.projects.map(p=>p.end).sort().reverse());}
});
it('profiles retain existing skills and languages without changing AP or SEA records',()=>{
 const ap=JSON.stringify([practitioners,engagements,allocations]),d=getSeaData(),sea=JSON.stringify(d),p=d.practitioners[0];if(!p)throw Error('No Demo person');const original=seaSkillProfile(p.id),cv=buildSeaCv(p,now);expect(cv.languages).toEqual(original?.languages);expect(cv.skills.map(s=>[s.name.toLowerCase(),s.years])).toEqual([...(original?.skills??[])]);expect(JSON.stringify(d)).toBe(sea);expect(JSON.stringify([practitioners,engagements,allocations])).toBe(ap);
});
it('Scale extra people keep their existing profile; every Demo member gets a CV',()=>{
 const demo=generateSeaData(now,'demo'),scale=generateSeaData(now,'scale');expect(scale.practitioners).toHaveLength(3000);expect(demo.practitioners.every(p=>isSeaCvPerson(p.id))).toBe(true);const extra=scale.practitioners.find(p=>!demo.practitioners.some(d=>d.id===p.id));expect(extra).toBeDefined();expect(isSeaCvPerson(extra?.id??'')).toBe(false);
});
it('all 12 weeks and booking-line hours match Master Schedule for every Demo person',()=>{
 const d=getSeaData();for(const p of d.practitioners){const bookings=d.allocations.filter(b=>b.practitionerId===p.id),schedule=seaCvSchedule(p,now,bookings);expect(schedule.weeks.map(w=>w.date)).toEqual(gridWeeks(false,now).map(w=>w.startDate));schedule.weeks.forEach((w,i)=>{expect(w.cell).toEqual(gridCell(p,bookings,w.date,undefined,now));expect(schedule.lines.reduce((n,l)=>n+(l.hours[i]??0),0)).toBeCloseTo(w.cell.booked,5);});expect(schedule.free).toBeCloseTo(schedule.weeks.reduce((n,w)=>n+w.cell.remaining,0),5);}
});
it('a person with no bookings has twelve empty weeks and all usable hours free',()=>{
 const p=getSeaData().practitioners[0];if(!p)throw Error('No person');const s=seaCvSchedule(p,now,[]);expect(s.lines).toHaveLength(0);expect(s.empty).toBe(12);expect(s.totalBooked).toBe(0);expect(s.weeks.every(w=>w.cell.remaining===w.cell.capacity)).toBe(true);
});
it('public holidays are not mistaken for a project roll-off date',()=>{
 const p=getSeaData().practitioners.find(p=>p.id==='SEA-100003');if(!p)throw Error('Missing walkthrough person');const schedule=seaCvSchedule(p,now);expect(schedule.weeks.some(w=>w.cell.holiday)).toBe(true);expect(schedule.rollOff).toBeNull();
});
it('daily booking patterns drive the next roll-off, just like Master Schedule',()=>{
 const d=getSeaData(),p=d.practitioners.find(p=>p.id==='SEA-100003'),base=d.allocations.find(b=>b.practitionerId===p?.id);if(!p||!base)throw Error('Missing booking');
 const booking={...base,hoursByWeek:{},hoursByDay:{'2026-11-16':8,'2026-11-17':8,'2026-11-23':4},startWeek:0,endWeek:11};expect(seaCvSchedule(p,now,[booking]).rollOff).toBe('2026-11-23');
});
it('actual YTD and period numbers match the same person in Reports',()=>{
 const s=personSnapshot('SEA-100003',now);if(!s)throw Error('No walkthrough person');expect(s.ytd.total.values).toEqual(runSeaReport('utilisation',s.actuals.ranges.ytd,{employee:[s.person.id]},'employee',[],now).total.values);expect(s.report.total.values).toEqual(runSeaReport('utilisation',s.actuals.ranges.period,{employee:[s.person.id]},'employee',[],now).total.values);expect(s.ytd.total.values['actual']).toBeGreaterThan(0);
});
it('opted-out interests are absent from staffing-facing profiles',()=>{
 const profiles=getSeaData().practitioners.map(p=>buildSeaCv(p,now));expect(profiles.some(p=>p.interestsHidden)).toBe(true);for(const p of profiles.filter(p=>p.interestsHidden))expect(p.interests).toBeNull();
});
it('SEA restricted-field policy masks remarks, including in the CV export input',()=>{
 const settings=structuredClone(getSeaSettings());settings.restrictedFields['Practitioner remarks']=[];seaSettingsStore.set([settings]);expect(personSnapshot('SEA-100003',now)?.remarks).toBeUndefined();
});
it('profile views are audited by identity without storing profile contents',()=>{
 logSeaProfileView('SEA-100003');const e=auditEvents.at(-1);expect(e?.action).toBe('SEA practitioner profile viewed');expect(e?.agent).toBe('Mei Ling Tan');expect(e?.outcome).toBe('Viewed SEA-100003');
});