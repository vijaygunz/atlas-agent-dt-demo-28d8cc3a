import { beforeEach, afterEach, it, expect } from 'vitest';
import { switchRegion, signIn } from '../session';
import { nextRunAt, saveReportSchedule, seaReportSchedules, seaSentReports, buildRecipientPreviews, runScheduleNow, processDueReportRuns, runSeaReport, relativeRange, periodRange, fyStartFor, parseRecipients } from '../sea-reports';
beforeEach(() => { switchRegion('SEA'); signIn('sea-scheduler'); seaReportSchedules.set([]); seaSentReports.set([]); });
afterEach(() => switchRegion('AP'));
it('weekly schedule: next run is the next chosen weekday and time in Singapore time', () => {
  // Thu 12 Nov 2026 07:43 SGT -> Monday 08:00 SGT = Mon 16 Nov 00:00 UTC
  expect(nextRunAt({ frequency: 'weekly', day: 1, time: '08:00' }, new Date('2026-11-11T23:43:00Z')).toISOString()).toBe('2026-11-16T00:00:00.000Z');
  // same day, later time
  expect(nextRunAt({ frequency: 'weekly', day: 4, time: '09:00' }, new Date('2026-11-11T23:43:00Z')).toISOString()).toBe('2026-11-12T01:00:00.000Z');
  expect(nextRunAt({ frequency: 'monthly', day: 1, time: '08:00' }, new Date('2026-11-11T23:43:00Z')).toISOString()).toBe('2026-12-01T00:00:00.000Z');
});
it('financial year starts from the Admin setting (1 June by default)', () => {
  expect(fyStartFor('2026-11-12')).toBe('2026-06-01'); expect(fyStartFor('2026-05-31')).toBe('2025-06-01'); expect(fyStartFor('2026-11-12', '04-01')).toBe('2026-04-01');
  expect(periodRange('fy', '2026-06-01').to).toBe('2027-05-31');
});
it('rejects invalid recipients', () => { expect(parseRecipients('a@x.com, bad, b@y.org')).toEqual({ valid: ['a@x.com', 'b@y.org'], invalid: ['bad'] }); });
it('scheduled weekly utilisation report previews one email per recipient and records sent runs', () => {
  const s = saveReportSchedule({ name: 'Weekly utilisation', report: 'utilisation', dim: 'country', period: 'previous-week', filters: {}, frequency: 'weekly', day: 1, time: '08:00', recipients: ['mei.lin@example.com', 'kevin@example.com'] });
  const t0 = performance.now(), p = buildRecipientPreviews(s); const ms = performance.now() - t0;
  expect(p.recipients.map(r => r.email)).toEqual(['mei.lin@example.com', 'kevin@example.com']);
  expect(p.recipients[0]!.body).toContain('Hi Mei'); expect(p.recipients[0]!.rows.length).toBeGreaterThan(0);
  expect(runScheduleNow(s.id).recipients).toHaveLength(2);
  const later = processDueReportRuns(new Date(Date.now() + 8 * 86400000));
  expect(later.length).toBeGreaterThanOrEqual(1); expect(seaSentReports.all().length).toBe(1 + later.length);
  console.log('preview ms', Math.round(ms));
}, 60000);
it('drill-down rows add up to the parent total', () => {
  const range = relativeRange('previous-week'), top = runSeaReport('forecast-actual', range, {}, 'country');
  const sg = top.rows.find(r => r.key === 'Singapore')!, down = runSeaReport('forecast-actual', range, {}, 'employee', [{ dim: 'country', key: 'Singapore', label: 'Singapore' }]);
  expect(down.total.values['forecast']).toBeCloseTo(sg.values['forecast']!, 0);
  const t0 = performance.now(); runSeaReport('availability', periodRange('fy', fyStartFor(new Date().toISOString().slice(0, 10))), {}, 'country'); console.log('fy availability ms', Math.round(performance.now() - t0));
}, 60000);
