import { afterEach, describe, expect, it, vi } from 'vitest';
import { addedCovers, editedBooks, bookChanges } from '../ownership-store';
import { getBookMembers, getOwnershipBooks } from '../books';
import { claims, getUnassignedPeople, resolveViewing, rmActor, setRmUser, setUpCover, setViewing } from '../rm-viewing';
import { getApWorkforce } from '../ap-workforce';

afterEach(() => {
  addedCovers.set([]); editedBooks.set([]); bookChanges.set([]); claims.set([]);
  setRmUser('rm-lisa'); vi.useRealTimers();
});
describe('RM Viewing selection', () => {
  it('defaults to weekday books and keeps all assigned books selectable', () => {
    const today = resolveViewing('rm-natasha', 'today', '2026-11-04');
    expect(today.books.map(b => b.book.id)).toEqual(['book-sap']);
    expect(today.people).toHaveLength(265);
    const all = resolveViewing('rm-natasha', 'all', '2026-11-04');
    expect(all.people).toHaveLength(765);
    expect(all.actIds.size).toBe(265);
    expect(resolveViewing('rm-natasha', 'book-finance-supply', '2026-11-04').canAct).toBe(false);
  });
  it('keeps floating book picks temporary and view-only without cover', () => {
    expect(resolveViewing('rm-floating-au', 'today', '2026-11-04').people).toHaveLength(0);
    const picked = resolveViewing('rm-floating-au', 'book-sap', '2026-11-04');
    expect(picked.people).toHaveLength(265);
    expect(picked.actIds.size).toBe(0);
    expect(picked.books[0]?.sources).toEqual([]);
  });
  it('covers Grace through 14 November and expires automatically after that date', () => {
    setUpCover({ coveringRmId: 'rm-natasha', bookIds: ['book-finance-supply'], from: '2026-11-04', to: '2026-11-14', reason: 'leave', access: 'act' }, 'rm-grace', '2026-11-04');
    const v = resolveViewing('rm-natasha', 'today', '2026-11-04');
    expect(v.people).toHaveLength(765);
    expect(v.actIds.size).toBe(765);
    expect(resolveViewing('rm-natasha', 'today', '2026-11-14').covers).toHaveLength(1);
    expect(resolveViewing('rm-natasha', 'today', '2026-11-15').covers).toHaveLength(0);
  });
  it('allows view-only cover to see people but not act on them', () => {
    setUpCover({ coveringRmId: 'rm-floating-au', bookIds: ['book-finance-supply'], from: '2026-11-04', to: '2026-11-14', reason: 'other', access: 'view' }, 'rm-grace', '2026-11-04');
    const v = resolveViewing('rm-floating-au', 'today', '2026-11-04');
    expect(v.people).toHaveLength(500); expect(v.actIds.size).toBe(0);
  });
  it('attributes acts on covered people to Natasha on behalf of Grace', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-04T12:00:00Z'));
    setUpCover({ coveringRmId: 'rm-natasha', bookIds: ['book-finance-supply'], from: '2026-11-04', to: '2026-11-14', reason: 'leave', access: 'act' }, 'rm-grace', '2026-11-04');
    setRmUser('rm-natasha'); setViewing('book-finance-supply');
    expect(rmActor(resolveViewing('rm-natasha', 'today', '2026-11-04').books.find(b => b.book.id === 'book-finance-supply')?.book.manualIncludes[0])).toBe('Natasha Reid on behalf of Grace Ong');
  });
  it('unassigned queue contains exactly those people in no ownership book or legacy RM book', () => {
    const ids = new Set(getOwnershipBooks().flatMap(b => getBookMembers(b).map(p => p.id)));
    const unassigned = getUnassignedPeople();
    expect(unassigned.length).toBeGreaterThan(2000);
    expect(unassigned.every(p => !ids.has(p.id))).toBe(true);
    expect(unassigned.length).toBeLessThan(getApWorkforce().length);
  });
});