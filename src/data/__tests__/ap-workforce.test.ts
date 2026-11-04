import { describe, expect, it } from 'vitest';
import { AP_WORKFORCE_COUNTRIES, generateApWorkforce, getApWorkforce, maskWorkforceRestrictedFields } from '../ap-workforce';
import { practitioners, allocations, engagements, opportunities } from '../seed';
import { subOfferings, workforceOfferings, offeringPortfolios } from '../workforce-org';
import { LEVEL_BANDS, LEVEL_GROUPS, CONTRACTED_FTES } from '../workforce-fields';
import { buildWeeks, weekAt, financialWeekNumber, weeks } from '../calendar';
import { getAvailabilityForecast } from '../profile';
import { rowToPractitioner, practitionerToRow, rowToSnapshot, snapshotToRow } from '../remote/mappers';
import { weeklySnapshots } from '../history';

describe('AP workforce extension', () => {
  it('contains 3500 people across exactly the 13 requested markets', () => {
    const full = getApWorkforce();
    expect(full).toHaveLength(3500);
    expect(new Set(full.map(p => p.country))).toEqual(new Set(AP_WORKFORCE_COUNTRIES));
    expect(new Set(full.map(p => p.id)).size).toBe(3500);
  });
  it('is deterministic and preserves every existing story record and the AI & Data practice', () => {
    const before = JSON.stringify({ practitioners, allocations, engagements, opportunities });
    const first = generateApWorkforce();
    expect(generateApWorkforce()).toEqual(first);
    expect(JSON.stringify({ practitioners, allocations, engagements, opportunities })).toBe(before);
    expect(first.filter(p => p.capability === 'AI & Data')).toEqual(practitioners.filter(p => p.capability === 'AI & Data' && p.country !== 'India'));
    expect(practitioners.filter(p => p.country === 'Singapore')).toHaveLength(120);
    for (const p of practitioners.filter(p => p.country !== 'India')) expect(first.find(x => x.id === p.id)).toBe(p);
  });
  it('assigns exactly one valid SubOffering > Offering > OfferingPortfolio path', () => {
    for (const p of getApWorkforce()) {
      const sub = subOfferings.find(s => s.id === p.subOfferingId);
      expect(sub?.offeringId).toBe(p.offeringId);
      const off = workforceOfferings.find(o => o.id === p.offeringId);
      expect(off?.offeringPortfolioId).toBe(p.offeringPortfolioId);
      expect(offeringPortfolios.find(o => o.id === p.offeringPortfolioId)?.name).toBe(p.offeringPortfolio);
    }
    expect(workforceOfferings.filter(o => o.offeringPortfolioId === 'op-tt').map(o => o.name)).toEqual(expect.arrayContaining(['SAP', 'Finance Transformation', 'Supply Chain', 'AI & Data', 'Cloud']));
    expect(workforceOfferings.filter(o => o.offeringPortfolioId === 'op-hc').length).toBeGreaterThan(0);
  });
  it('covers all seven level bands and four level groups', () => {
    const full = getApWorkforce();
    expect(new Set(full.map(p => p.levelBand))).toEqual(new Set(LEVEL_BANDS));
    expect(new Set(full.map(p => p.levelGroup))).toEqual(new Set(LEVEL_GROUPS));
    for (const p of full) expect(p.levelGroup).toBe(['Graduate', 'Analyst'].includes(p.levelBand) ? 'Junior' : ['Consultant', 'Senior Consultant'].includes(p.levelBand) ? 'Mid' : ['Manager', 'Senior Manager'].includes(p.levelBand) ? 'Senior' : 'Leadership');
  });
  it('covers employment types, lifecycle statuses, contracted FTE and valid working patterns', () => {
    const full = getApWorkforce();
    expect(new Set(full.map(p => p.employmentType))).toEqual(new Set(['permanent', 'contractor', 'secondee']));
    expect(new Set(full.map(p => p.status))).toEqual(new Set(['active', 'starting', 'leaving', 'left']));
    expect(new Set(full.map(p => p.contractedFte))).toEqual(new Set(CONTRACTED_FTES));
    for (const p of full) {
      expect(p.workingDays.length).toBe(p.contractedFte * 5);
      expect(p.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (p.status === 'starting') expect(p.startDate > (weeks[0]?.startDate ?? '')).toBe(true);
      if (p.employmentType === 'contractor') expect(p.contractEndDate && p.contractEndDate > p.startDate).toBeTruthy();
      if (['leaving', 'left'].includes(p.status)) expect(p.leavingDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it('masks leaving date through the same permission as notice period', () => {
    const p = getApWorkforce().find(p => p.status === 'leaving');
    if (!p) throw new Error('Missing leaving fixture');
    expect(maskWorkforceRestrictedFields(p, false).leavingDate).toBeNull();
    expect(maskWorkforceRestrictedFields(p, false).noticePeriod).toBeNull();
    expect(maskWorkforceRestrictedFields(p, true).leavingDate).toBe(p.leavingDate);
  });
  it('re-enriches hosted legacy rows without changing part-time capacity', () => {
    const p = practitioners.find(p => p.baseFTE < 1);
    if (!p) throw new Error('Missing part-time fixture');
    const hydrated = rowToPractitioner(practitionerToRow(p));
    expect(hydrated.contractedFte).toBe(p.baseFTE);
    expect(hydrated.subOfferingId).toBe(p.subOfferingId);
    expect(hydrated.levelBand).toBe(p.grade);
  });
});

describe('dated ISO and June financial-year weeks', () => {
  it('keeps Monday commencement, correct ISO boundary and FY week on every rolling week', () => {
    const w = buildWeeks(new Date('2026-12-31T00:00:00Z'), 26);
    expect(w[0]?.weekCommencing).toBe('2026-12-28');
    expect(w[0]?.isoWeek).toBe(53);
    expect(w[1]?.isoWeek).toBe(1);
    expect(w.every(x => x.startDate === x.weekCommencing && new Date(x.weekCommencing).getUTCDay() === 1 && x.fyWeek > 0)).toBe(true);
  });
  it('resets FY weeks at the Monday-based week containing 1 June', () => {
    expect(financialWeekNumber(new Date('2026-06-01'))).toBe(1);
    expect(financialWeekNumber(new Date('2026-06-08'))).toBe(2);
    expect(financialWeekNumber(new Date('2026-05-25'))).toBe(53);
    expect(financialWeekNumber(new Date('2025-06-01'))).toBe(1);
    expect(financialWeekNumber(new Date('2027-06-01'))).toBe(1);
  });
  it('supplies all 26 profile weeks and historical/hydrated snapshots with calendar metadata', () => {
    const p = practitioners[0];
    if (!p) throw new Error('Missing practitioner fixture');
    expect(getAvailabilityForecast(p.id).map(x => x.weekCommencing)).toEqual(buildWeeks(new Date(weeks[0]?.startDate ?? ''), 26).map(x => x.weekCommencing));
    const s = weeklySnapshots[0];
    if (!s) throw new Error('Missing snapshot fixture');
    expect(rowToSnapshot(snapshotToRow(s)).weekCommencing).toBe(s.weekStart);
    expect(s.isoWeek).toBe(weekAt(0, new Date(s.weekStart)).isoWeek);
    expect(s.fyWeek).toBe(financialWeekNumber(new Date(s.weekStart)));
  });
});