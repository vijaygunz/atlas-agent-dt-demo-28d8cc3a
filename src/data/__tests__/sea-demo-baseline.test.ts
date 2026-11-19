// Demo (500) must keep every SEA item recorded in docs/data-baseline.md.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { switchRegion, signIn } from '../session';
import { generateSeaData, getSeaData, SEA_NAMED_PEOPLE, getSeaDataSize, setSeaDataSize } from '../sea-seed';
import { getSeaAlerts } from '../sea-alerts';
import { getOpenSeaAlerts, seaAlertStates } from '../sea-alert-queue';
import { SEA_ALERT_IDS } from '../sea-alert-rules';
import { seaSkillProfile, SEA_LANGUAGES } from '../sea-skill-search';
import { SEA_ACTIVITIES, SEA_BOOKING_STATUSES } from '../sea-bookings';
import { SEA_COUNTRIES } from '@/config/regions';
import { walkthroughPeople } from '../sea-walkthrough';

const asOf = new Date();
setSeaDataSize('demo', false);
beforeEach(() => { switchRegion('SEA'); signIn('sea-scheduler'); seaAlertStates.set([]); });
afterEach(() => switchRegion('AP'));

it('defaults to Demo with about 500 people and 40–60 engagements', () => {
  expect(getSeaDataSize()).toBe('demo');
  const d = getSeaData();
  expect(d.practitioners.length).toBeGreaterThanOrEqual(450); expect(d.practitioners.length).toBeLessThanOrEqual(520);
  expect(d.engagements.length).toBeGreaterThanOrEqual(40); expect(d.engagements.length).toBeLessThanOrEqual(60);
  expect(d.opportunities.length).toBe(d.engagements.length);
}, 60000);

it('keeps every skill, language, level, country, offering, activity type and win band', () => {
  const demo = generateSeaData(asOf, 'demo'), full = generateSeaData(asOf, 'scale');
  const set = (a: string[]) => new Set(a);
  expect(set(demo.practitioners.flatMap(p => p.skills))).toEqual(set(full.practitioners.flatMap(p => p.skills)));
  expect(set(demo.practitioners.map(p => p.subOfferingId))).toEqual(set(full.practitioners.map(p => p.subOfferingId)));
  expect(set(demo.practitioners.map(p => p.levelBand))).toEqual(set(['Analyst', 'Consultant', 'Senior Consultant', 'Manager', 'Senior Manager', 'Director']));
  expect(set(demo.practitioners.map(p => p.country))).toEqual(set([...SEA_COUNTRIES]));
  expect(set(demo.allocations.map(b => b.activityType))).toEqual(set([...SEA_ACTIVITIES]));
  expect(set(demo.opportunities.map(o => o.winBand))).toEqual(set([...SEA_BOOKING_STATUSES]));
  const langs = set(getSeaData().practitioners.flatMap(p => seaSkillProfile(p.employeeId)?.languages ?? []));
  for (const l of SEA_LANGUAGES.filter(l => l !== 'Cantonese' && l !== 'Korean')) expect(langs.has(l)).toBe(true);
}, 60000);

it('named baseline people keep exactly the same bookings as Scale test', () => {
  const demo = generateSeaData(asOf, 'demo'), full = generateSeaData(asOf, 'scale');
  for (const id of SEA_NAMED_PEOPLE) {
    expect(demo.practitioners.find(p => p.employeeId === id)?.name).toBe(full.practitioners.find(p => p.employeeId === id)?.name);
    expect(demo.allocations.filter(b => b.practitionerId === id)).toEqual(full.allocations.filter(b => b.practitionerId === id));
  }
  expect(demo.practitioners.find(p => p.employeeId === 'SEA-102405')).toBeUndefined();
  for (const e of ['ENG-26-1042', 'ENG-26-1060', 'ENG-26-1107']) expect(demo.engagements.some(x => x.engagementCode === e)).toBe(true);
}, 60000);

it('keeps every edge case', () => {
  const d = getSeaData(), idx = (id: string) => Number(id.slice(4)) - 100001;
  const weekly = new Map<string, number[]>();
  for (const b of d.allocations) for (const h of Object.values(b.hoursByWeek)) (weekly.get(b.practitionerId) ?? weekly.set(b.practitionerId, []).get(b.practitionerId)!).push(h);
  expect(d.practitioners.some(p => p.contractedFte === 0.6)).toBe(true);
  expect(d.practitioners.some(p => p.contractedFte === 0.8)).toBe(true);
  expect(d.practitioners.some(p => new Set(d.allocations.filter(b => b.practitionerId === p.id).map(b => b.engagementId)).size >= 3)).toBe(true);
  expect([...weekly.values()].some(h => h.some(x => x > 0 && x < 4))).toBe(true);
  for (let age = 1; age <= 10; age++) expect(d.practitioners.some(p => idx(p.employeeId) % 8 === 0 && 1 + Math.floor(idx(p.employeeId) / 8) % 10 === age)).toBe(true);
  expect(d.practitioners.some(p => p.employmentType === 'contractor')).toBe(true);
  expect(d.practitioners.some(p => p.seaLeaveByDay)).toBe(true);
  const wp = walkthroughPeople();
  expect(wp).toEqual({ over: 'SEA-100150', holiday: 'SEA-100008', paste: 'SEA-100005', bench: 'SEA-100081', project: 'SEA-ENG-1060' });
}, 60000);

it('raises one alert per subject, rule and engagement; recalculated for the mixed forecast, every rule hit', () => {
  const alerts = getSeaAlerts(), open = getOpenSeaAlerts(undefined, Date.now(), alerts);
  expect(open.length).toBe(alerts.length);
  expect(open.length).toBeGreaterThanOrEqual(24); expect(open.length).toBeLessThanOrEqual(250);
  expect(new Set(alerts.map(a => a.id)).size).toBe(alerts.length);
  for (const r of SEA_ALERT_IDS) expect(alerts.filter(a => a.ruleId === r).length).toBeGreaterThanOrEqual(2);
  for (const a of alerts) expect(a.week).toBeLessThan(12);
}, 60000);

it('the SAP BTP starter excludes the deleted employee and keeps a Skill Search link', async () => {
  const { parseSeaAsk, executeSeaAsk } = await import('../sea-ask');
  const ev = executeSeaAsk(parseSeaAsk('Who has SAP BTP and is free 16h a week in December in Vietnam?')!);
  expect(ev.tables[0]?.rows.map(r => r[0]) ?? []).not.toContain('[[SEA-102405]]');
  expect(ev.sources[0]?.page).toBe('skill-search');
}, 60000);
