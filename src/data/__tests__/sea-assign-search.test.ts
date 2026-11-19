import { describe, it, expect } from 'vitest';
import { getSeaData } from '../sea-seed';
import { getSeaOpportunities } from '../sea-opportunities';
import { seaAssignCandidates } from '../sea-pipeline';

describe('SEA assign panel search', () => {
  const roles = () => getSeaOpportunities().flatMap(o => o.roles).filter(r => r.status === 'open');
  it('seeded names are unique and carry no numbers', () => {
    const names = getSeaData().practitioners.map(p => p.name);
    expect(names.filter(n => /\d/.test(n))).toEqual([]);
    expect(new Set(names).size).toBe(names.length);
  });
  it('an Analyst role shows Analyst and Analyst candidates first', () => {
    const role = roles().find(r => r.level === 'Analyst');
    if (!role) throw Error('Missing Analyst role');
    const c = seaAssignCandidates(role);
    expect(c.length).toBeGreaterThan(0);
    expect(c.slice(0, 10).every(x => ['Analyst', 'Consultant'].includes(x.person.levelBand))).toBe(true);
    expect(c[0]?.person.levelBand).toBe('Analyst');
  });
  it('finds a poor fit by partial name or employee ID under a second, with reasons', () => {
    const role = roles().find(r => r.level === 'Analyst');
    if (!role) throw Error('Missing Analyst role');
    const sm = getSeaData().practitioners.find(p => p.levelBand === 'Senior Manager');
    if (!sm) throw Error('Missing Senior Manager');
    const t = performance.now();
    const byId = seaAssignCandidates(role, { query: sm.employeeId.slice(-6), levels: ['Analyst', 'Consultant'] });
    const byName = seaAssignCandidates(role, { query: sm.name.slice(0, -2).toLowerCase() });
    expect(performance.now() - t).toBeLessThan(1000);
    expect(byId.map(x => x.person.employeeId)).toContain(sm.employeeId);
    expect(byName.map(x => x.person.employeeId)).toContain(sm.employeeId);
    expect(byId.find(x => x.person.employeeId === sm.employeeId)?.reasons.some(r=>r.startsWith('Level differs: Senior Manager for an Analyst role'))).toBe(true);
    const smHit=byId.find(x => x.person.employeeId === sm.employeeId);
    if (!smHit) throw Error('Missing search result');
    expect(smHit.score).toBeLessThanOrEqual(25);
  });
});
