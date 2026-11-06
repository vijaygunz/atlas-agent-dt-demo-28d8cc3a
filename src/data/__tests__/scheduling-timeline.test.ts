import { describe, expect, it } from 'vitest';
import { practitioners } from '../seed';
import { bookedPercentOnDate, rangeUtilisation, stackBars, timelineBars, type TimelineBar } from '../scheduling-timeline';
import type { Allocation } from '../types';

const seedPerson = practitioners[0];
if (!seedPerson) throw Error('Missing fixture');
const p = { ...seedPerson, id: 'timeline-person', contractedFte: 0.6 as const, workingDays: ['Mon', 'Tue', 'Wed'] as ('Mon'|'Tue'|'Wed')[], startDate: '2020-01-01', status: 'active' as const, onLeave: [] };
delete p.leavingDate;
delete p.contractEndDate;
const from = new Date('2026-11-06T00:00:00Z');
const own: Allocation[] = [{ id: 'booking', practitionerId: p.id, engagementId: 'example', startWeek: 0, endWeek: 0, percent: 100, status: 'confirmed' }];
describe('read-only scheduling timeline', () => {
  it('a 0.6 FTE person booked for their three working days is 100% utilised', () => expect(rangeUtilisation(p, own, '2026-11-02', '2026-11-08', from)).toBe(100));
  it('anchors bookings to the current week rather than the selected range', () => { const b = timelineBars(p, own, from).find(b => b.id === 'booking'); expect(b?.start).toBe('2026-11-02'); expect(b?.end).toBe('2026-11-08'); expect(rangeUtilisation(p, own, '2026-11-09', '2026-11-15', from)).toBe(0); });
  it('overlapping bookings stack and non-overlapping bookings reuse lanes', () => { const base: TimelineBar = { id: 'a', kind: 'confirmed', title: '', start: '2026-11-02', end: '2026-11-08', percent: 100, lane: 0 }; expect(stackBars([base, { ...base, id: 'b' }, { ...base, id: 'c', start: '2026-11-09', end: '2026-11-15' }]).map(b => b.lane)).toEqual([0, 1, 0]); });
  it('flags over 100% only on working days and excludes proposals and pursuit holds', () => { const bars = timelineBars(p, own, from); const b = bars.find(b => b.id === 'booking'); if (!b) throw Error('Missing booking'); const overlapping = [...bars, { ...b, id: 'second', percent: 50 }, { ...b, id: 'proposal', kind: 'proposed' as const, percent: 100 }, { ...b, id: 'pursuit', kind: 'pursuit' as const, percent: 100 }]; expect(bookedPercentOnDate(p, overlapping, '2026-11-02')).toBe(150); expect(bookedPercentOnDate(p, overlapping, '2026-11-05')).toBe(0); expect(bookedPercentOnDate(p, overlapping, '2026-11-07')).toBe(0); });
  it('clips employment capacity and does not mutate allocations', () => { const before = JSON.stringify(own); expect(rangeUtilisation({ ...p, startDate: '2026-11-04' }, own, '2026-11-02', '2026-11-08', from)).toBe(100); timelineBars(p, own, from); expect(JSON.stringify(own)).toBe(before); });
});