import {beforeEach,afterEach,expect,it} from 'vitest';
import {generateSeaData} from '../sea-seed';
import {getSeaSettings,saveSeaSettings,seaSettingsStore} from '../sea-settings';
import {seaWeeklyCapacity,seaDayLeave} from '../sea-bookings';
import {switchRegion,signIn} from '../session';
import {getSeaAlerts} from '../sea-alerts';
import {parseSeaLeaveCsv} from '../sea-leave';
const from=new Date('2026-11-09T12:00:00Z'),data=generateSeaData(from);
const thai=data.practitioners.find(p=>p.homeCountry==='Thailand'&&p.contractedFte===1&&!p.onLeave.length),sg=data.practitioners.find(p=>p.employeeId==='SEA-100003');
if(!thai||!sg)throw Error('Missing fixtures');
const p=thai,s=sg,source=data.allocations.find(b=>b.practitionerId===p.employeeId);if(!source)throw Error('Missing booking');
const booking={...source,startWeek:0,endWeek:0,hoursByWeek:{'2026-11-09':40},hoursByDay:{}};
beforeEach(()=>{switchRegion('SEA');signIn('sea-admin');seaSettingsStore.set([]);seaDayLeave.set([]);});
afterEach(()=>{seaSettingsStore.set([]);seaDayLeave.set([]);switchRegion('AP');});
it('Thai holiday removes 8 booked hours, shows the reason and leaves Singapore unchanged; removal restores hours',()=>{
 expect(seaWeeklyCapacity(p,0,[booking],from).bookedHours).toBe(40);
 const settings=structuredClone(getSeaSettings());settings.holidays.push({id:'test-th',country:'TH',date:'2026-11-10',name:'Fictional Thai holiday'});saveSeaSettings(settings);
 const h=seaWeeklyCapacity(p,0,[booking],from);expect(h.bookedHours).toBe(32);expect(h.removedHours).toBe(8);
 expect(h.days.find(d=>d.date==='2026-11-10')).toMatchObject({bookedHours:0,removedHours:8,removalReason:'public holiday'});
 expect(seaWeeklyCapacity(s,0,[{...booking,practitionerId:s.id}],from).bookedHours).toBe(40);
 settings.holidays=settings.holidays.filter(h=>h.id!=='test-th');saveSeaSettings(settings);expect(seaWeeklyCapacity(p,0,[booking],from).bookedHours).toBe(40);
});
for(const type of ['Annual','Sick','PTO','Other'] as const)it(`${type} approved 8h leave removes the day; pending leave does not`,()=>{
 const settings=structuredClone(getSeaSettings());settings.leave=[{id:'test',employeeId:p.employeeId,date:'2026-11-10',hours:8,type,status:'pending'}];saveSeaSettings(settings);
 expect(seaWeeklyCapacity(p,0,[booking],from).bookedHours).toBe(40);
 settings.leave[0]={...settings.leave[0],id:'test',employeeId:p.employeeId,date:'2026-11-10',hours:8,type,status:'approved'};saveSeaSettings(settings);
 expect(seaWeeklyCapacity(p,0,[booking],from).days.find(d=>d.date==='2026-11-10')).toMatchObject({bookedHours:0,removedHours:8,removalReason:'leave'});
});
it('partial 4h leave preserves bookings and raises a clash for review',()=>{
 const settings=structuredClone(getSeaSettings());settings.leave=[{id:'partial',employeeId:p.employeeId,date:'2026-11-10',hours:4,type:'PTO',status:'approved'}];saveSeaSettings(settings);
 const h=seaWeeklyCapacity(p,0,[booking],from);expect(h.bookedHours).toBe(40);expect(h.removedHours).toBe(0);
 const tiny={...data,practitioners:[p],allocations:[booking],opportunities:[]};expect(getSeaAlerts(()=>true,{asOf:from,data:tiny}).find(a=>a.ruleId==='leave-holiday'&&a.date==='2026-11-10')?.observed).toBe(4);
});
it('existing weekly leave is reused and simultaneous full holiday/leave never removes hours twice',()=>{
 const settings=structuredClone(getSeaSettings());settings.holidays.push({id:'test',country:'TH',date:'2026-11-10',name:'Test'});saveSeaSettings(settings);
 const h=seaWeeklyCapacity({...p,onLeave:[{startWeek:0,endWeek:0,type:'Annual'}]},0,[booking],from);expect(h.bookedHours).toBe(0);expect(h.removedHours).toBe(40);
});
it('leave CSV uses employee ID and preserves type/approval; rejects unknown employees and invalid dates',()=>{
 const rows=parseSeaLeaveCsv(`employeeId,date,hours,type,status\n${p.employeeId},2026-11-10,8,Sick,approved`);expect(rows[0]).toMatchObject({employeeId:p.employeeId,hours:8,type:'Sick',status:'approved'});
 expect(()=>parseSeaLeaveCsv('employeeId,date,hours,type\nSEA-999999,2026-11-10,8,Annual')).toThrow();
 expect(()=>parseSeaLeaveCsv(`employeeId,date,hours,type\n${p.employeeId},2026-02-30,8,Annual`)).toThrow();
});