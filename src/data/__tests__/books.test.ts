import { describe, expect, it } from 'vitest';
import { getApWorkforce } from '../ap-workforce';
import { practitioners, allocations, engagements, opportunities } from '../seed';
import { bookAssignments, coverArrangements, getActiveCover, getBookMembers, getBooksForUser, getMyBook, getOwnershipBooks, getRollup, isAssignmentActive, matchesBookScope, ownershipUsers, type Book } from '../books';

describe('ownership book seed', () => {
  it('seeds Natasha Reid in Australia and Grace Ong with the specified ownership', () => {
    expect(ownershipUsers.find(u => u.id === 'rm-natasha')).toMatchObject({ name: 'Natasha Reid', country: 'Australia' });
    expect(ownershipUsers.find(u => u.id === 'rm-grace')?.name).toBe('Grace Ong');
    expect(bookAssignments.find(a => a.bookId === 'book-sap')).toMatchObject({ rmId: 'rm-natasha', role: 'primary', daysOfWeek: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] });
    expect(bookAssignments.find(a => a.bookId === 'book-finance-supply' && a.rmId === 'rm-grace')).toMatchObject({ role: 'shared', daysOfWeek: ['Mon', 'Tue', 'Wed'] });
    expect(bookAssignments.find(a => a.bookId === 'book-finance-supply' && a.rmId === 'rm-natasha')).toMatchObject({ role: 'shared', daysOfWeek: ['Thu', 'Fri'] });
  });
  it('gives each of the two books 250-500 unique people without diluting offering scope', () => {
    const books = getOwnershipBooks();
    expect(books).toHaveLength(2);
    for (const book of books) {
      const members = getBookMembers(book);
      expect(members.length).toBeGreaterThanOrEqual(250);
      expect(members.length).toBeLessThanOrEqual(500);
      expect(new Set(members.map(p => p.id)).size).toBe(members.length);
      expect(members.every(p => book.scopeRules.offeringIds?.includes(p.offeringId))).toBe(true);
    }
    expect(getBookMembers(books.find(b => b.id === 'book-finance-supply') as Book)).toHaveLength(500);
  });
  it('preserves legacy stories, ownership fields and the full 3500-person roster', () => {
    const before = JSON.stringify({ practitioners, allocations, engagements, opportunities });
    getMyBook('rm-natasha', '2026-11-05');
    getRollup('rm-helen');
    expect(JSON.stringify({ practitioners, allocations, engagements, opportunities })).toBe(before);
    expect(getApWorkforce()).toHaveLength(3500);
    expect(getOwnershipBooks()).toEqual(getOwnershipBooks());
  });
});

describe('scope filters and overrides', () => {
  it('intersects portfolio, offering, sub-offering, location and level filters', () => {
    const p = getApWorkforce()[0];
    if (!p) throw new Error('Missing scope fixture');
    const rules = { portfolioIds: [p.offeringPortfolioId], offeringIds: [p.offeringId], subOfferingIds: [p.subOfferingId], countries: [p.country], cities: [p.city], locations: [p.location], levelBands: [p.levelBand], levelGroups: [p.levelGroup] };
    expect(matchesBookScope(p, rules)).toBe(true);
    for (const key of Object.keys(rules)) expect(matchesBookScope(p, { ...rules, [key]: [] })).toBe(false);
    expect(matchesBookScope(p, { countries: ['Not a country', p.country] })).toBe(true);
  });
  it('allows manual includes outside scope, exclusion wins and duplicates never count twice', () => {
    const [a, b] = getApWorkforce();
    if (!a || !b) throw new Error('Missing manual override fixtures');
    const book: Book = { id: 'test', name: 'test', scopeRules: { offeringIds: [] }, manualIncludes: [a.id, b.id], manualExcludes: [b.id] };
    expect(getBookMembers(book, [a, a, b]).map(p => p.id)).toEqual([a.id]);
  });
});

describe('dated assignment selectors', () => {
  it('switches the shared book from Grace Mon-Wed to Natasha Thu-Fri, with no weekend ownership', () => {
    for (const date of ['2026-11-02', '2026-11-03', '2026-11-04']) {
      expect(getBooksForUser('rm-grace', date).map(b => b.book.id)).toEqual(['book-finance-supply']);
      expect(getBooksForUser('rm-natasha', date).map(b => b.book.id)).toEqual(['book-sap']);
      expect(getMyBook('rm-grace', date)).toHaveLength(500);
    }
    for (const date of ['2026-11-05', '2026-11-06']) {
      expect(getBooksForUser('rm-grace', date)).toEqual([]);
      expect(getBooksForUser('rm-natasha', date).map(b => b.book.id)).toEqual(['book-sap', 'book-finance-supply']);
    }
    expect(getMyBook('rm-natasha', '2026-11-07')).toEqual([]);
    expect(getMyBook('rm-natasha', '2026-11-08')).toEqual([]);
  });
  it('uses inclusive assignment dates and UTC weekdays, rejecting invalid date input', () => {
    const a = { bookId: 'test', rmId: 'test', role: 'primary' as const, daysOfWeek: ['Mon', 'Tue', 'Wed'] as ('Mon' | 'Tue' | 'Wed')[], startDate: '2026-11-02', endDate: '2026-11-04' };
    expect(isAssignmentActive(a, '2026-11-02')).toBe(true);
    expect(isAssignmentActive(a, '2026-11-04')).toBe(true);
    expect(isAssignmentActive(a, '2026-11-05')).toBe(false);
    expect(isAssignmentActive(a, '2026-10-28')).toBe(false);
    expect(getMyBook('rm-natasha', '2026-05-29')).toEqual([]);
    expect(getMyBook('rm-natasha', new Date('2026-11-05T22:00:00Z'))).toEqual(getMyBook('rm-natasha', '2026-11-05'));
    expect(() => getBooksForUser('unknown', '2026-02-30')).toThrow('Invalid ownership date');
  });
});

describe('floating cover and director rollups', () => {
  it('seeds floating RMs without any direct assignments', () => {
    const floating = ownershipUsers.filter(u => u.role === 'floating-rm');
    expect(floating.length).toBeGreaterThanOrEqual(2);
    for (const rm of floating) {
      expect(bookAssignments.some(a => a.rmId === rm.id)).toBe(false);
      expect(getMyBook(rm.id, '2026-11-05')).toEqual([]);
    }
  });
  it('limits act cover to the covered RM active books and weekdays, inclusive dates', () => {
    expect(getActiveCover('rm-floating-au', '2026-11-09').map(c => c.id)).toContain('cover-natasha-leave');
    expect(getActiveCover('rm-natasha', '2026-11-13').map(c => c.id)).toContain('cover-natasha-leave');
    expect(getActiveCover('rm-floating-au', '2026-11-08')).toEqual([]);
    expect(getActiveCover('rm-floating-au', '2026-11-14')).toEqual([]);
    expect(getBooksForUser('rm-floating-au', '2026-11-09').map(b => b.book.id)).toEqual(['book-sap']);
    const covered = getBooksForUser('rm-floating-au', '2026-11-12');
    expect(covered.map(b => b.book.id)).toEqual(['book-sap', 'book-finance-supply']);
    expect(covered.every(b => b.access === 'act' && b.sources.includes('cover'))).toBe(true);
    expect(getMyBook('rm-floating-au', '2026-11-12')).toEqual(getMyBook('rm-natasha', '2026-11-12'));
  });
  it('keeps view-only cover visible but outside the operational book', () => {
    expect(getBooksForUser('rm-floating-sg', '2026-11-09')).toMatchObject([{ access: 'view', sources: ['cover'] }]);
    expect(getMyBook('rm-floating-sg', '2026-11-09')).toEqual([]);
    expect(getBooksForUser('rm-floating-sg', '2026-11-12')).toEqual([]);
  });
  it('does not chain cover access through another floating RM', () => {
    const c = { ...coverArrangements[0], id: 'test-chain', coveringRmId: 'rm-floating-sg', coveredRmId: 'rm-floating-au', bookIds: ['book-sap'], from: '2026-11-12', to: '2026-11-12', reason: 'sick' as const, access: 'act' as const };
    coverArrangements.push(c);
    try { expect(getBooksForUser('rm-floating-sg', '2026-11-12')).toEqual([]); }
    finally { coverArrangements.pop(); }
  });
  it('gives Helen Park oversight of all T&T books without ownership and deduplicates shared headcount', () => {
    expect(ownershipUsers.find(u => u.id === 'rm-helen')).toMatchObject({ name: 'Helen Park', role: 'rm-lead-director', portfolioIds: ['op-tt'] });
    const rollup = getRollup('rm-helen');
    expect(rollup.bookCount).toBe(2);
    expect(rollup.books.map(b => b.book.id)).toEqual(getOwnershipBooks().map(b => b.id));
    const members = getOwnershipBooks().flatMap(b => getBookMembers(b));
    expect(rollup.headcount).toBe(new Set(members.map(p => p.id)).size);
    expect(rollup.rmIds.sort()).toEqual(['rm-grace', 'rm-natasha']);
    expect(getBooksForUser('rm-helen', '2026-11-08').every(b => b.access === 'view')).toBe(true);
    expect(getMyBook('rm-helen', '2026-11-05')).toEqual([]);
    expect(getRollup('rm-grace').headcount).toBe(0);
  });
  it('returns no ownership, cover or rollup for unknown users', () => {
    expect(getBooksForUser('unknown', '2026-11-05')).toEqual([]);
    expect(getActiveCover('unknown', '2026-11-05')).toEqual([]);
    expect(getRollup('unknown').bookCount).toBe(0);
  });
});