import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { generateSeaData, getSeaData } from '../sea-seed';
import { generateSeaHistory, getSeaActuals, getSeaForecastSnapshots, getSeaHistory, saveSeaBookingBatch, transferSeaEmployee, seaEmployeeHistory, getSeaUtilisation, captureSeaForecast } from '../sea-history';
import { seaBookingEdits, seaChangeHistory, seaTransfers } from '../sea-history-store';
import { saveSeaRole, undoSeaRole, getSeaOpportunities, seaRoleBatches, seaRoleEdits } from '../sea-opportunities';
import { seaActualEdits, seaForecastSnapshots } from '../sea-history';
import { saveSeaActuals } from '../sea-history';
import { startOfWeek } from '../calendar';
import { switchRegion, signIn } from '../session';
const asOf=new Date('2026-11-09T12:00:00Z');
beforeEach(()=>{switchRegion('SEA');signIn('sea-scheduler');seaChangeHistory.set([]);seaBookingEdits.set([]);seaTransfers.set([]);seaRoleEdits.set([]);seaRoleBatches.set([]);seaActualEdits.set([]);seaForecastSnapshots.set([]);});
afterEach(()=>switchRegion('AP'));
describe('SEA actuals and continuity',()=>{
  it('seeds 26 completed weeks with about 8% of employee-weeks at least 4 hours below forecast',()=>{
    const d=generateSeaData(asOf),h=generateSeaHistory(d,asOf),forecast=new Map<string,number>(),actual=new Map<string,number>();
    for(const r of h.snapshots)if(r.week<'2026-11-09')forecast.set(`${r.employeeId}:${r.week}`,(forecast.get(`${r.employeeId}:${r.week}`)??0)+r.forecastHours);
    for(const r of h.actuals)actual.set(`${r.employeeId}:${r.week}`,(actual.get(`${r.employeeId}:${r.week}`)??0)+r.actualHours);
    expect(new Set(h.actuals.filter(r=>r.week<'2026-11-09').map(r=>r.week)).size).toBe(26);
    expect(forecast.size).toBe(getSeaData().practitioners.length*26);
    const below=[...forecast].filter(([key,hours])=>hours-(actual.get(key)??0)>=3.99).length/forecast.size;
    expect(below).toBeGreaterThan(0.079);expect(below).toBeLessThan(0.081);
    expect(d.practitioners.every(p=>p.employeeId===p.id)).toBe(true);
  },30000);
  it('keeps one profile and full booking/actual/forecast history after an office transfer',()=>{
    getSeaHistory();const p=getSeaData().practitioners.find(p=>p.employeeId==='SEA-100003');if(!p)throw Error('Missing employee');
    const before=seaEmployeeHistory(p.employeeId),bookingIds=before.bookings.map(b=>b.id).sort(),priorOffice=before.profile?.office;
    transferSeaEmployee({employeeId:p.employeeId,toEntity:'SEA Singapore',toOffice:'Singapore · North office',toCountry:'Singapore',date:new Date().toISOString().slice(0,10)});
    const after=seaEmployeeHistory(p.employeeId);
    expect(getSeaData().practitioners.filter(x=>x.employeeId===p.employeeId)).toHaveLength(1);
    expect(after.profile?.office).toBe('Singapore · North office');expect(after.profile?.id).toBe(p.id);
    expect(after.bookings.map(b=>b.id).sort()).toEqual(bookingIds);expect(after.actuals).toEqual(before.actuals);expect(after.forecasts).toEqual(before.forecasts);
    expect(after.transfers.at(-1)?.fromOffice).toBe(priorOffice);
  });
  it('records previous/new booking values, actor, time and all three sources without rewriting forecasts',()=>{
    getSeaHistory();const b=getSeaData().allocations[0];if(!b)throw Error('Missing booking');const frozen=getSeaForecastSnapshots().filter(r=>r.employeeId===b.practitionerId);
    for(const [i,source] of (['grid edit','upload batch','mass update'] as const).entries()){
      const current=getSeaData().allocations.find(a=>a.id===b.id);if(!current)throw Error('Missing booking');
      saveSeaBookingBatch([{id:b.id,value:{...current,remarks:`revision ${i}`}}],source);
    }
    expect(seaChangeHistory.all().map(c=>c.source)).toEqual(['grid edit','upload batch','mass update']);
    expect(seaChangeHistory.all()[0]?.previousValue?.remarks).toBe(b.remarks);expect(seaChangeHistory.all()[0]?.newValue?.remarks).toBe('revision 0');
    expect(seaChangeHistory.all().every(c=>c.user==='Mei Ling Tan'&&Number.isFinite(Date.parse(c.time))&&c.employeeId===b.practitionerId)).toBe(true);
    expect(getSeaForecastSnapshots().filter(r=>r.employeeId===b.practitionerId)).toEqual(frozen);
  });
  it('records role edits and undo with full before/after values',()=>{
    const r=getSeaOpportunities().flatMap(o=>o.roles).find(r=>r.status==='open');if(!r)throw Error('Missing role');saveSeaRole({...r,hoursPerWeek:2},'upload batch');const batch=seaRoleBatches.all()[0];if(!batch)throw Error('Missing batch');undoSeaRole(batch.id);
    expect(seaChangeHistory.all()).toHaveLength(2);expect(seaChangeHistory.all()[0]?.previousValue).toEqual(r);expect(seaChangeHistory.all()[1]?.newValue).toEqual(r);
  });
  it('captures 12 future weeks immutably and does not duplicate a weekly capture',()=>{
    const first=captureSeaForecast();expect(new Set(first.map(r=>r.week)).size).toBe(11); // current baseline already captured in seed
    expect(captureSeaForecast()).toHaveLength(0);
    expect(new Set(getSeaForecastSnapshots().filter(r=>r.capturedWeek===first[0]?.capturedWeek).map(r=>r.week)).size).toBe(12);
  });
  it('groups actual YTD/PTD/WTD and 12-week forecasts by country and level with explicit coverage',()=>{
    for(const period of ['year to date','period to date','week to date','next 12 weeks'] as const){const result=getSeaUtilisation(period);expect(result.rows.length).toBeGreaterThan(6);expect(result.rows.every(r=>r.capacityHours>=0&&Number.isFinite(r.utilisationPct))).toBe(true);}
    expect(getSeaUtilisation('year to date').partialCoverage).toBe(true);
    const result=getSeaUtilisation('next 12 weeks');const total=result.rows.reduce((s,r)=>s+r.hours,0);
    expect(total).toBeGreaterThan(0);expect(getSeaActuals().length).toBeGreaterThan(getSeaData().practitioners.length*26);
  },30000);
  it('uses actual hours rather than forecast in week-to-date utilisation',()=>{
    getSeaHistory();const p=getSeaData().practitioners.find(p=>p.employeeId==='SEA-100003'),e=getSeaData().engagements.find(e=>e.country==='Singapore');if(!p||!e?.engagementCode)throw Error('Missing actual example');
    const now=new Date(),week=startOfWeek(now).toISOString().slice(0,10),group=getSeaUtilisation('week to date',now).rows.find(r=>r.country===p.homeCountry&&r.level===p.levelBand);if(!group)throw Error('Missing group');
    const before=getSeaActuals().filter(r=>r.employeeId===p.employeeId&&r.week===week),old=before.reduce((s,r)=>s+r.actualHours,0);
    saveSeaActuals([...before.map(r=>({...r,actualHours:0})),{employeeId:p.employeeId,engagementCode:e.engagementCode,week,actualHours:8}]);
    const updated=getSeaUtilisation('week to date',now).rows.find(r=>r.country===p.homeCountry&&r.level===p.levelBand);
    expect(updated?.hours).toBeCloseTo(group.hours-old+8,1);expect(updated?.capacityHours).toBe(group.capacityHours);
  },30000);
});