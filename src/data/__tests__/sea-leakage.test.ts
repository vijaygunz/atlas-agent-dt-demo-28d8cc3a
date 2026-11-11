import { beforeEach, afterEach, it, expect } from 'vitest';
import { switchRegion, signIn } from '../session';
import { auditEvents } from '../seed';
import { leakageMath, draftFollowUps, logFollowUp, leakageFollowUps, leakageRows, leakageRange, leakageTiles, type LeakageRow } from '../sea-leakage';
beforeEach(() => { switchRegion('SEA'); signIn('sea-scheduler'); leakageFollowUps.set([]); });
afterEach(() => switchRegion('AP'));
it('forecast 40h, actual 20h gives shortfall 20h and variance -50%; no % when forecast is 0', () => {
  expect(leakageMath(40, 20)).toEqual({ shortfall: 20, variancePct: -50 });
  expect(leakageMath(0, 4).variancePct).toBeNull();
});
const row = (id: string, name: string, week: string, f: number, a: number): LeakageRow => ({ id: `${id}:${week}`, employeeId: id, name, level: 'Consultant', country: 'Singapore', engagementCode: 'ENG-1', engagement: 'Core banking', week, forecast: f, actual: a, ...leakageMath(f, a) });
it('drafts for 5 people carry the right numbers', () => {
  const rows = [1, 2, 3, 4, 5].flatMap(i => [row(`E${i}`, `Person${i} X`, '2026-10-05', 40, 40 - i * 4), row(`E${i}`, `Person${i} X`, '2026-10-12', 32, 30)]);
  const drafts = draftFollowUps(rows);
  expect(drafts).toHaveLength(5);
  drafts.forEach((d, k) => { const i = k + 1; expect(d.forecast).toBe(72); expect(d.actual).toBe(70 - i * 4); expect(d.shortfall).toBe(2 + i * 4);
    expect(d.body).toContain(`Total: forecast 72h, actual ${70 - i * 4}h, shortfall ${2 + i * 4}h`); expect(d.body).toContain(`forecast 40h, actual ${40 - i * 4}h, shortfall ${i * 4}h`); expect(d.body).toContain('Core banking'); });
  const before = auditEvents.length; logFollowUp('E1', drafts[0]!.rowIds, 'copy');
  expect(leakageFollowUps.all()[0]?.rowIds).toEqual(['E1:2026-10-05', 'E1:2026-10-12']); expect(auditEvents.length).toBe(before + 1);
});
it('seeded rows are sorted by largest shortfall and tiles add up', () => {
  const rows = leakageRows(leakageRange('ytd'));
  expect(rows.length).toBeGreaterThan(0);
  for (let i = 1; i < rows.length; i++) expect(rows[i - 1]!.shortfall).toBeGreaterThanOrEqual(rows[i]!.shortfall);
  expect(leakageTiles(rows).shortfallHours).toBeCloseTo(rows.reduce((s, r) => s + r.shortfall, 0), 0);
}, 60000);
