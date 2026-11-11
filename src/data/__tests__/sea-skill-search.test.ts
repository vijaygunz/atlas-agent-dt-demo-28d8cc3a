import { beforeEach, afterEach, it, expect } from 'vitest';
import { switchRegion, signIn } from '../session';
import { emptySeaSkillFilters, parseSkillList, runSeaSkillSearch, SEA_SKILL_CATALOGUE, seaSkillSearches, saveSeaSkillSearch } from '../sea-skill-search';
beforeEach(() => { switchRegion('SEA'); signIn('sea-scheduler'); seaSkillSearches.set([]); });
afterEach(() => switchRegion('AP'));
it('parses pasted lists with optional years', () => {
  expect(parseSkillList('Python 3\nSAP S/4HANA: 5y; Kafka (2+ yrs), Databricks, IFRS 17, ITIL 4 2')).toEqual([{ skill: 'Python', minYears: 3 }, { skill: 'SAP S/4HANA', minYears: 5 }, { skill: 'Kafka', minYears: 2 }, { skill: 'Databricks', minYears: 0 }, { skill: 'IFRS 17', minYears: 0 }, { skill: 'ITIL 4', minYears: 2 }]);
});
it('20-keyword search with years and language returns in under 1 second', () => {
  runSeaSkillSearch(emptySeaSkillFilters()); // build index
  const f = { ...emptySeaSkillFilters(), terms: SEA_SKILL_CATALOGUE.slice(0, 20).map((skill, i) => ({ skill, minYears: i % 3 })), languages: ['Thai'], mode: 'any' as const };
  const t = performance.now(), r = runSeaSkillSearch(f);
  expect(performance.now() - t).toBeLessThan(1000);
  expect(r.results.length).toBeGreaterThan(0);
  expect(r.results.every(x => x.languages.includes('Thai') && x.matched.every(m => m.years >= m.minYears))).toBe(true);
}, 60000);
it('All / At least N modes enforce counts and searches save', () => {
  const terms = SEA_SKILL_CATALOGUE.slice(0, 6).map(skill => ({ skill, minYears: 0 }));
  const n = runSeaSkillSearch({ ...emptySeaSkillFilters(), terms, mode: 'atLeast', atLeast: 2 }).results;
  expect(n.every(r => r.matched.length >= 2)).toBe(true);
  expect(runSeaSkillSearch({ ...emptySeaSkillFilters(), terms, mode: 'all' }).results.every(r => r.matched.length === 6)).toBe(true);
  saveSeaSkillSearch('BD bid', { ...emptySeaSkillFilters(), terms });
  expect(seaSkillSearches.all()[0]?.filters.terms).toHaveLength(6);
}, 60000);
