import {afterEach,beforeEach,expect,it} from 'vitest';
import {generateSeaData,getSeaData,setSeaDataSize} from '../sea-seed';
import {generateSeaHistory,getSeaHistory,getSeaActuals,actualsAsOf,seaActualEdits,saveSeaActuals} from '../sea-history';
import {personSnapshot,quickEvidence} from '../sea-quick-ask';
import {seaActualRanges,runSeaReport} from '../sea-reports';
import {actualSeries,ytd} from '../sea-overview';
import {allLeakageRows} from '../sea-leakage';
import {signIn,switchRegion} from '../session';
import {getSeaSettings,seaSettingsStore} from '../sea-settings';
import {seaHistoryBaseline} from '../sea-history';
const now=new Date('2026-11-19T02:14:00Z');
beforeEach(()=>{switchRegion('SEA');signIn('sea-scheduler');setSeaDataSize('demo',false);seaActualEdits.set([]);});afterEach(()=>{seaSettingsStore.set([]);switchRegion('AP');});
it('seeds 26 completed weeks, activity tags, exact booking keys and no holiday/leave actuals',()=>{
 const settings=structuredClone(getSeaSettings());settings.holidays.push({id:'test-actual-holiday',country:'SG',date:'2026-08-10',name:'Fictional holiday'});seaSettingsStore.set([settings]);const d=generateSeaData(now,'demo'),h=generateSeaHistory(d,now),keys=new Set(d.allocations.map(b=>`${b.practitionerId}:${b.engagementCode}`));
 expect(new Set(h.actuals.map(a=>a.week)).size).toBe(26);expect(h.actuals.every(a=>a.week<'2026-11-16')).toBe(true);
 expect(h.actuals.filter(a=>a.engagementCode).every(a=>keys.has(`${a.employeeId}:${a.engagementCode}`))).toBe(true);
 expect(h.actuals.some(a=>a.activityType==='Firm initiative'&&a.actualHours>0)).toBe(true);
 const p=d.practitioners.find(p=>p.id==='SEA-100003');if(!p)throw Error('Missing person');
 const holiday=h.actuals.filter(a=>a.employeeId===p.id&&a.week==='2026-08-10');expect(holiday.length).toBeGreaterThan(0);expect(holiday.every(a=>a.hoursByDay?.['2026-08-10']===0)).toBe(true);
 const engaged=new Set(d.allocations.filter(b=>b.startWeek<0).map(b=>b.practitionerId)),totals=new Map<string,number>();for(const r of h.actuals)totals.set(r.employeeId,(totals.get(r.employeeId)??0)+r.actualHours);expect([...engaged].every(id=>(totals.get(id)??0)>0)).toBe(true);
 const f=new Map<string,number>(),a=new Map<string,number>();for(const r of h.snapshots)if(r.week<'2026-11-16')f.set(`${r.employeeId}:${r.week}`,(f.get(`${r.employeeId}:${r.week}`)??0)+r.forecastHours);for(const r of h.actuals)a.set(`${r.employeeId}:${r.week}`,(a.get(`${r.employeeId}:${r.week}`)??0)+r.actualHours);
 const deficits=[...f].map(([k,v])=>v-(a.get(k)??0)),large=deficits.filter(n=>n>=3.9);expect(large.length/f.size).toBeGreaterThan(.079);expect(large.length/f.size).toBeLessThan(.081);expect(Math.max(...large)).toBeLessThanOrEqual(16.1);expect(deficits.filter(n=>Math.abs(n)<=4.1).length/f.size).toBeGreaterThan(.91);
},60000);
it('refreshes stale coverage and reconciles person, country, overview and leakage actuals',()=>{
 seaHistoryBaseline.set([{id:'baseline',asOf:'2025-01-01T00:00:00Z'}]);expect(actualsAsOf()).toBe('2026-11-15');
 const d=getSeaData(),p=d.practitioners.find(p=>p.id==='SEA-100003');if(!p)throw Error('Missing person');const s=personSnapshot(p.id,now);if(!s)throw Error('Missing snapshot');expect(s.ytd.total.values['actual']).toBeGreaterThan(0);expect(s.report.total.values['actualPct']).toBeGreaterThan(0);expect(s.actuals.week.total.values['actual']).toBeNull();
 const ranges=seaActualRanges(now),r=runSeaReport('utilisation',ranges.period,{employee:[p.id]},'employee',[],now);expect(s.report.total.values).toEqual(r.total.values);
 const leaked=allLeakageRows().filter(a=>a.employeeId===p.id&&a.week>=ranges.period.from&&a.week<=ranges.period.to);expect(r.total.values['actual']).toBeCloseTo(leaked.reduce((n,a)=>n+a.actual,0),0);
 const y=ytd(actualSeries(new Set([p.id]),'country'));expect(y.actualPct).toBe(s.ytd.total.values['actualPct']);
 const e=quickEvidence('Compare countries',{country:['Singapore']},now);expect(e.asOf).toContain('Actuals as of 2026-11-15');expect(e.tables.find(t=>t.title==='Country comparison')?.rows[0]?.[3]).toBeGreaterThan(0);
},60000);
it('invalidates Reports and Leakage after same-row-count timesheet corrections',()=>{
 const original=getSeaActuals().find(a=>a.actualHours>20);if(!original)throw Error('Missing actual');const range={from:original.week,to:original.week,label:'Test week'},filters={employee:[original.employeeId]};const before=runSeaReport('utilisation',range,filters,'employee',[],now).total.values['actual']??0;allLeakageRows();saveSeaActuals([{...original,actualHours:original.actualHours-4}]);expect(runSeaReport('utilisation',range,filters,'employee',[],now).total.values['actual']).toBeCloseTo(before-4,1);expect(allLeakageRows().find(a=>a.employeeId===original.employeeId&&a.engagementCode===original.engagementCode&&a.week===original.week)?.actual).toBe(original.actualHours-4);
},60000);

it('typical engaged grade utilisation stays within the requested bands',()=>{
 const ranges=seaActualRanges(now),d=getSeaData(),report=runSeaReport('utilisation',ranges.ytd,{},'employee',[],now),bands:[string,number,number][]=[['Consultant',78,90],['Senior Consultant',75,88],['Manager',65,80],['Senior Manager',50,70]];
 for(const [level,min,max] of bands){const values=report.rows.filter(r=>d.practitioners.find(p=>p.id===r.key)?.levelBand===level).filter(r=>{const person=d.practitioners.find(p=>p.id===r.key);if(!person)return false;const lines=d.allocations.filter(b=>b.practitionerId===person.id&&b.startWeek<0);return lines.reduce((n,b)=>n+(b.hoursPerWeek??0),0)>=person.contractedFte*40;}).map(r=>r.values['actualPct']??0).filter(v=>v>40).sort((a,b)=>a-b),median=values[Math.floor(values.length/2)];expect(median).toBeGreaterThanOrEqual(min);expect(median).toBeLessThanOrEqual(max);}
},60000);
it('preserves billable and non-billable actuals when two bookings share one project',()=>{
 const d=generateSeaData(now,'demo'),person=d.practitioners.find(p=>p.id==='SEA-100003'),bookings=d.allocations.filter(b=>b.practitionerId===person?.id);const first=bookings[0],second=bookings[1];if(!person||!first||!second)throw Error('Missing activity fixture');second.startWeek=first.startWeek;second.endWeek=first.endWeek;second.hoursByWeek={...first.hoursByWeek};second.activityType='Firm initiative';second.engagementCode=first.engagementCode;second.engagementId=first.engagementId;
 const h=generateSeaHistory(d,now),rows=h.actuals.filter(a=>a.employeeId===person.id&&a.engagementCode===first.engagementCode);expect(rows.some(a=>(a.activityHours?.['Billable']??0)>0&&(a.activityHours?.['Firm initiative']??0)>0)).toBe(true);for(const row of rows)expect(Object.values(row.activityHours??{}).reduce((n,h)=>n+h,0)).toBeCloseTo(row.actualHours,2);
},60000);
