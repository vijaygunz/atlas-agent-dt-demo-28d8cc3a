import { it, expect, beforeEach, afterEach } from 'vitest';
import { switchRegion, signIn } from '../session';
import { overviewSummary, ageBand, alertsByTypeAge, type OverviewNumbers } from '../sea-overview';
beforeEach(() => { switchRegion('SEA'); signIn('sea-rm-lead'); });
afterEach(() => switchRegion('AP'));
const n: OverviewNumbers = { ytdActualPct: 70.4, ytdForecastPct: 72.5, ytdFrom: '2026-05-11', next12Pct: 60, benchPct: 10, availableFte: 50, benchOver: 14, openSoldRoles: 3, openAlerts: 20, alertsOver5: 4, focus: { key: 'Thailand Consultants', gapPts: -6 }, focusSplit: 'country' };
it('summary uses fixed templates with the numbers', () => {
  const s = overviewSummary(n);
  expect(s[0]).toBe('Utilisation is 2.1 points below forecast, mainly Thailand Consultants.');
  expect(s).toContain('14 people have been on bench over 4 weeks.');
  expect(s).toContain('4 of 20 open alerts are older than 5 days.');
});
it('alert age bands and counts by type', () => {
  expect([0, 3, 6, 11].map(ageBand)).toEqual(['0–2 days', '3–5 days', '6–10 days', 'Over 10 days']);
  const rows = alertsByTypeAge([{ ruleId: 'overallocated' }, { ruleId: 'overallocated' }] as never, () => 7);
  expect(rows[0]).toMatchObject({ type: 'Overallocated', '6–10 days': 2 });
});
