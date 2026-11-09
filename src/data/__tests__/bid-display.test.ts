import { describe, expect, it } from 'vitest';
import { benchAgeWeeks, skillFitFor, partnerPeople, bidDefaults } from '../partner';
import { pricingRoleLabel } from '../pricing-demand';
import type { Allocation } from '../types';

describe('bid help values', () => {
  it('bench age is weeks since last booking ended, seeded 1–10 otherwise', () => {
    const p = partnerPeople()[0]!;
    const past: Allocation = { id: 'x', practitionerId: p.id, engagementId: 'E', startWeek: -8, endWeek: -3, percent: 100, status: 'confirmed' };
    expect(benchAgeWeeks(p, [past])).toBe(3);
    const ages = partnerPeople().map(x => benchAgeWeeks(x, []));
    expect(Math.min(...ages)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...ages)).toBeLessThanOrEqual(10);
    expect(new Set(ages).size).toBeGreaterThan(3);
  });
  it('skill fit compares requested skills to the person', () => {
    expect(skillFitFor(['Oracle Fusion', 'IFRS 17'], ['Oracle Fusion'])).toBe(0.5);
    const req = bidDefaults().skills;
    expect(req.length).toBeGreaterThan(0);
    expect(new Set(partnerPeople().map(p => skillFitFor(req, p.skills))).size).toBeGreaterThan(1);
  });
  it('pricing roles display as name · workstream', () => {
    expect(pricingRoleLabel('integration developer', 'delivery')).toBe('Integration developer · Delivery');
  });
});
