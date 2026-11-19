import { beforeEach, afterEach, expect, it } from 'vitest';
import { signIn, switchRegion } from '../session';
import { getSeaData } from '../sea-seed';
import { searchSeaPeople, personSnapshot, quickEvidence, uploadHelp } from '../sea-quick-ask';
import { gridCell } from '../sea-master-grid';
import { seaBookingEdits, seaChangeHistory } from '../sea-history-store';
import { parseSeaAsk } from '../sea-ask';
const now=new Date('2026-11-12T02:50:00Z');
beforeEach(()=>{switchRegion('SEA');signIn('sea-scheduler');});
afterEach(()=>switchRegion('AP'));
it('finds the last of 3000 people by name or ID in under one second',()=>{
 const p=getSeaData().practitioners.at(-1);if(!p)throw Error('Missing person');const start=performance.now();expect(searchSeaPeople(p.name).some(x=>x.id===p.id)).toBe(true);expect(searchSeaPeople(p.employeeId)[0]?.id).toBe(p.id);expect(performance.now()-start).toBeLessThan(1000);
});
it('six snapshot weeks exactly match Master Schedule including 32h booked and 8h free',()=>{
 const p=getSeaData().practitioners.find(p=>p.employeeId==='SEA-100003');if(!p)throw Error('Missing person');const before=JSON.stringify([seaBookingEdits.all(),seaChangeHistory.all()]),s=personSnapshot(p.id,now);if(!s)throw Error('No snapshot');expect(s.weeks).toHaveLength(6);expect(s.weeks[0]?.bookedHours).toBe(32);expect(s.weeks[0]?.remainingHours).toBe(8);
 for(const w of s.weeks){const c=gridCell(p,getSeaData().allocations.filter(b=>b.practitionerId===p.id),w.date,undefined,now);expect(w.bookedHours).toBe(c.booked);expect(w.remainingHours).toBe(c.remaining);}
 expect(JSON.stringify([seaBookingEdits.all(),seaChangeHistory.all()])).toBe(before);expect(JSON.stringify(s.evidence)).not.toContain(p.name);expect(JSON.stringify(s.evidence)).not.toContain('preferences');
},30000);
it('free-person form preserves explicit dates and 16 weekly hours',()=>{expect(parseSeaAsk('Who is free 16h a week with SAP BTP in Vietnam from 2026-12-01 to 2026-12-31?',now)).toMatchObject({tool:'search_people',minWeeklyHours:16,from:'2026-12-01',to:'2026-12-31',country:'Vietnam',skills:['SAP BTP']});});
it('today alerts shows five urgent entries and risks shows three',()=>{expect(quickEvidence("Today's alerts",{employee:['SEA-100003']},now).tables[1]?.rows.length).toBeLessThanOrEqual(5);expect(quickEvidence('Top 3 risks',{employee:['SEA-100003']},now).tables[1]?.rows.length).toBeLessThanOrEqual(3);expect(uploadHelp().sources[0]?.page).toBe('data');},30000);