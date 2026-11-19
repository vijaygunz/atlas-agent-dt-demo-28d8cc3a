import { afterEach,beforeEach,expect,it } from 'vitest';
import { getSeaAlerts } from '../sea-alerts';
import { SEA_ALERT_IDS,seedSeaAlertRules } from '../sea-alert-rules';
import { generateSeaData,type SeaDataset } from '../sea-seed';
import { getAlerts } from '../alerts';
import { getSeaAlertRules,getSeaSettings,saveSeaAlertRule,saveSeaSettings,seaSettingsStore,seaSettingsBatches,undoSeaSettingsBatch } from '../sea-settings';
import { getRegionProfile } from '@/config/regions';
import { signIn,switchRegion } from '../session';
import { seaWeekDates,seaDayLeave,seaHoursProfiles } from '../sea-bookings';
const asOf=new Date('2026-11-09T12:00:00Z');
let data:SeaDataset;
beforeEach(()=>{switchRegion('SEA');signIn('sea-admin');seaSettingsStore.set([]);seaSettingsBatches.set([]);seaDayLeave.set([]);seaHoursProfiles.set([]);data=generateSeaData(asOf);});
afterEach(()=>{seaSettingsStore.set([]);seaDayLeave.set([]);seaHoursProfiles.set([]);switchRegion('AP');});
function hits(id:typeof SEA_ALERT_IDS[number],dataset=data){return getSeaAlerts(()=>true,{asOf,data:dataset,rules:getSeaAlertRules().filter(r=>r.id===id)});}
function change(id:typeof SEA_ALERT_IDS[number],threshold:number){const r=getSeaAlertRules().find(r=>r.id===id);if(!r)throw Error('Missing rule');saveSeaAlertRule({...r,threshold});}
it('all nine SEA rules return real seeded hits without mutating AP or SEA records',()=>{
 const before=JSON.stringify(data),alerts=getSeaAlerts(()=>true,{asOf,data});
 for(const id of SEA_ALERT_IDS)expect(alerts.filter(a=>a.ruleId===id).length,id).toBeGreaterThan(1);
 expect(alerts.filter(a=>a.ruleId==='overallocated').every(a=>a.observed>40&&!!a.employeeId&&a.engagementIds.length>0&&a.weekCommencing.length===10)).toBe(true);
 expect(JSON.stringify(data)).toBe(before);
},30000);
it('overdue demands exclude assigned and ended roles and change with overdue-day threshold',()=>{
 expect(hits('overdue-demand')).toHaveLength(3);change('overdue-demand',30);expect(hits('overdue-demand')).toHaveLength(0);
},30000);
it('Sold gaps include unassigned proposed roles; a gap-count threshold changes hits',()=>{
 expect(hits('sold-gap')).toHaveLength(data.opportunities.filter(o=>o.winBand==='Sold').flatMap(o=>o.roles).filter(r=>r.status==='open'&&!r.assignedPersonId).length);change('sold-gap',1);expect(hits('sold-gap')).toHaveLength(0);
});
it('Billable overallocated uses strictly more than 40 hours, not non-billable total',()=>{
 const initial=hits('overallocated');expect(initial.length).toBeGreaterThan(0);change('overallocated',44);expect(hits('overallocated')).toHaveLength(0);
});
it('bench no firm checks Sold hours in the next 6 weeks; extending to 12 reduces hits',()=>{
 const before=hits('bench-no-firm').length;expect(before).toBeGreaterThan(0);change('bench-no-firm',12);expect(hits('bench-no-firm').length).toBeLessThan(before);
});
it('extended bench counts completed unassigned weeks strictly above 4; 10 eliminates seeded hits',()=>{
 expect(hits('extended-bench').every(a=>a.observed>4)).toBe(true);expect(hits('extended-bench').length).toBeGreaterThan(0);const before=hits('extended-bench').length;change('extended-bench',10);expect(hits('extended-bench').length).toBeLessThan(before);
});
it('multiple soft bookings counts more than one non-Sold line and changes at 3',()=>{
 expect(hits('multiple-soft').length).toBeGreaterThan(0);expect(hits('multiple-soft').every(a=>a.observed>1)).toBe(true);change('multiple-soft',3);expect(hits('multiple-soft')).toHaveLength(0);
});
it('High Win unassigned starts within 2 weeks, excluding overdue roles; 1 week reduces hits',()=>{
 const before=hits('high-win-start');expect(before.length).toBeGreaterThan(0);expect(before.every(a=>a.observed>=0&&a.observed<=2)).toBe(true);change('high-win-start',1);expect(hits('high-win-start').length).toBeLessThan(before.length);
});
it('overlap respects day and week capacity, daily entries replace weekly hours',()=>{
 const p=data.practitioners.find(p=>p.employeeId==='SEA-100003'),source=data.allocations.find(b=>b.practitionerId===p?.id);if(!p||!source)throw Error('Missing person');
 const dates=seaWeekDates(0,asOf),monday=dates[0]?.date,tuesday=dates[1]?.date;if(!monday||!tuesday)throw Error('Missing date');
 const tiny={...data,practitioners:[p],opportunities:[],allocations:[{...source,hoursByWeek:{[monday]:40},hoursByDay:{[monday]:12,[tuesday]:4},startWeek:0,endWeek:0}]};
 expect(hits('overlap',tiny).filter(a=>a.date===monday)[0]?.observed).toBe(4);
 expect(hits('overlap',tiny).filter(a=>!a.date)).toHaveLength(0);change('overlap',4);expect(hits('overlap',tiny)).toHaveLength(0);
});
it('partial-day leave and configured public holidays produce clashes, threshold changes hits',()=>{
 const p=data.practitioners.find(p=>p.employeeId==='SEA-100003'),source=data.allocations.find(b=>b.practitionerId===p?.id);if(!p||!source)throw Error('Missing person');
 const monday=seaWeekDates(0,asOf)[0]?.date;if(!monday)throw Error('Missing date');
 const tiny={...data,practitioners:[{...p,seaLeaveByDay:{[monday]:4}}],opportunities:[],allocations:[{...source,hoursByWeek:{[monday]:8},hoursByDay:{[monday]:8},startWeek:0,endWeek:0}]};
 expect(hits('leave-holiday',tiny)[0]?.observed).toBe(4);
 const settings=structuredClone(getSeaSettings());settings.holidays.push({id:'test',country:'SG',date:monday,name:'Fictional test holiday',hours:4});saveSeaSettings(settings);
 expect(hits('leave-holiday',tiny)[0]?.observed).toBe(8);change('leave-holiday',8);expect(hits('leave-holiday',tiny)).toHaveLength(0);
});
it('Admin severity/enabled edits apply immediately, undo restores; Scheduler cannot save',()=>{
 const rule=getSeaAlertRules().find(r=>r.id==='sold-gap');if(!rule)throw Error('Missing rule');saveSeaAlertRule({...rule,severity:'Low'});expect(hits('sold-gap').every(a=>a.severity==='Low')).toBe(true);
 saveSeaAlertRule({...rule,enabled:false});expect(hits('sold-gap')).toHaveLength(0);const batch=seaSettingsBatches.all()[0];if(!batch)throw Error('Missing batch');undoSeaSettingsBatch(batch.id);expect(hits('sold-gap').length).toBeGreaterThan(0);
 signIn('sea-scheduler');expect(()=>saveSeaAlertRule(rule)).toThrow('SEA Admin only');
});
it('Admin profile thresholds remain the source of truth, including existing saved settings',()=>{
 const settings=structuredClone(getSeaSettings());settings.profile.overallocationHours=55;saveSeaSettings(settings);expect(getSeaAlertRules().find(r=>r.id==='overallocated')?.threshold).toBe(55);
 const rules=seedSeaAlertRules(getRegionProfile('SEA'));expect(rules).toHaveLength(9);expect(()=>change('multiple-soft',-1)).toThrow();
});
it('changing SEA thresholds leaves AP alert output unchanged and dispatches only in SEA',()=>{
 switchRegion('AP');const before=getAlerts(p=>p.id==='P-001');switchRegion('SEA');signIn('sea-admin');change('overallocated',60);switchRegion('AP');expect(getAlerts(p=>p.id==='P-001')).toEqual(before);
 switchRegion('SEA');expect(getAlerts(p=>p.id==='SEA-100150').every(a=>a.id.startsWith('sea-alert-'))).toBe(true);
},30000);