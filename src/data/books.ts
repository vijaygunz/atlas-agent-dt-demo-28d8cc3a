/** Demo ownership selectors, not authentication or production access enforcement.
 * Independent of legacy resourceManager enrichment and scheduling story arrays.
 */
import { getApWorkforce } from './ap-workforce';
import type { LevelBand, LevelGroup, Practitioner, WorkingDay } from './types';
import { addedCovers, editedBooks } from './ownership-store';

export interface BookScopeRules {
  portfolioIds?: string[];
  offeringIds?: string[];
  subOfferingIds?: string[];
  countries?: string[];
  cities?: string[];
  locations?: Practitioner['location'][];
  levelBands?: LevelBand[];
  levelGroups?: LevelGroup[];
}
export interface Book {
  id: string;
  name: string;
  scopeRules: BookScopeRules;
  manualIncludes: string[];
  manualExcludes: string[];
}
export interface BookAssignment {
  bookId: string;
  rmId: string;
  role: 'primary' | 'shared';
  daysOfWeek: WorkingDay[];
  startDate: string;
  endDate: string | null;
}
export interface CoverArrangement {
  id: string;
  coveringRmId: string;
  coveredRmId: string;
  bookIds: string[];
  from: string;
  to: string;
  reason: 'leave' | 'sick' | 'other';
  access: 'view' | 'act';
}
export interface OwnershipUser {
  id: string;
  name: string;
  country: string;
  role: 'rm' | 'floating-rm' | 'rm-lead-director';
  portfolioIds: string[];
}
export const ownershipUsers: OwnershipUser[] = [
  { id: 'rm-natasha', name: 'Natasha Reid', country: 'Australia', role: 'rm', portfolioIds: [] },
  { id: 'rm-grace', name: 'Grace Ong', country: 'Singapore', role: 'rm', portfolioIds: [] },
  { id: 'rm-floating-au', name: 'Floating RM — Australia', country: 'Australia', role: 'floating-rm', portfolioIds: [] },
  { id: 'rm-floating-sg', name: 'Floating RM — Singapore', country: 'Singapore', role: 'floating-rm', portfolioIds: [] },
  { id: 'rm-helen', name: 'Helen Park', country: 'Australia', role: 'rm-lead-director', portfolioIds: ['op-tt'] },
];
export const bookAssignments: BookAssignment[] = [
  { bookId: 'book-sap', rmId: 'rm-natasha', role: 'primary', daysOfWeek: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], startDate: '2026-06-01', endDate: null },
  { bookId: 'book-finance-supply', rmId: 'rm-grace', role: 'shared', daysOfWeek: ['Mon', 'Tue', 'Wed'], startDate: '2026-06-01', endDate: null },
  { bookId: 'book-finance-supply', rmId: 'rm-natasha', role: 'shared', daysOfWeek: ['Thu', 'Fri'], startDate: '2026-06-01', endDate: null },
];
/** Dated example cover; no book is permanently assigned to either floating RM. */
export const coverArrangements: CoverArrangement[] = [
  { id: 'cover-natasha-leave', coveringRmId: 'rm-floating-au', coveredRmId: 'rm-natasha', bookIds: ['book-sap', 'book-finance-supply'], from: '2026-11-09', to: '2026-11-13', reason: 'leave', access: 'act' },
  { id: 'cover-grace-other', coveringRmId: 'rm-floating-sg', coveredRmId: 'rm-grace', bookIds: ['book-finance-supply'], from: '2026-11-09', to: '2026-11-11', reason: 'other', access: 'view' },
];

/** AND between populated filters; OR within each filter. Exclusion wins over inclusion. */
export function matchesBookScope(p: Practitioner, rules: BookScopeRules): boolean {
  const matches = <T,>(values: T[] | undefined, value: T) => values === undefined || values.includes(value);
  return matches(rules.portfolioIds, p.offeringPortfolioId)
    && matches(rules.offeringIds, p.offeringId)
    && matches(rules.subOfferingIds, p.subOfferingId)
    && matches(rules.countries, p.country)
    && matches(rules.cities, p.city)
    && matches(rules.locations, p.location)
    && matches(rules.levelBands, p.levelBand)
    && matches(rules.levelGroups, p.levelGroup);
}
export function getBookMembers(book: Book, roster: readonly Practitioner[] = getApWorkforce()): Practitioner[] {
  const includes = new Set(book.manualIncludes);
  const excludes = new Set(book.manualExcludes);
  const seen = new Set<string>();
  return roster.filter(p => {
    if (seen.has(p.id) || excludes.has(p.id) || (!includes.has(p.id) && !matchesBookScope(p, book.scopeRules))) return false;
    seen.add(p.id);
    return true;
  });
}

/** Lazy seed: SAP's natural AP scope is 265; manual shared-book exclusions cap it at 500.
 * These are AP books managed from Australia/Singapore, not Australia-only rosters.
 * No practitioners, org paths, or legacy manager fields are changed.
 */
export function getOwnershipBooks(): Book[] {
  const sharedScope = { portfolioIds: ['op-tt'], offeringIds: ['off-finance', 'off-supply'] };
  const shared = getApWorkforce().filter(p => matchesBookScope(p, sharedScope)).sort((a, b) => a.id.localeCompare(b.id));
  return [
    { id: 'book-sap', name: 'SAP', scopeRules: { portfolioIds: ['op-tt'], offeringIds: ['off-sap'] }, manualIncludes: [], manualExcludes: [] },
    { id: 'book-finance-supply', name: 'Finance Transformation + Supply Chain', scopeRules: sharedScope, manualIncludes: [], manualExcludes: shared.slice(500).map(p => p.id) },
  ].map(book => editedBooks.all().find(b => b.id === book.id) ?? book);
}

/** ISO date-only or Date input; evaluate weekdays in UTC, endpoints inclusive. */
function ownershipDay(date: string | Date) {
  const value = date instanceof Date ? date.toISOString().slice(0, 10) : date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Expected an ISO date (YYYY-MM-DD)');
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error('Invalid ownership date');
  const days: (WorkingDay | undefined)[] = [undefined, 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', undefined];
  return { value, weekday: days[parsed.getUTCDay()] };
}
export function isAssignmentActive(assignment: BookAssignment, date: string | Date): boolean {
  const { value, weekday } = ownershipDay(date);
  return weekday !== undefined && assignment.daysOfWeek.includes(weekday)
    && value >= assignment.startDate && (assignment.endDate === null || value <= assignment.endDate);
}
/** Includes incoming and outgoing cover, even on a non-working day within its date range. */
export function getActiveCover(userId: string, date: string | Date): CoverArrangement[] {
  const { value } = ownershipDay(date);
  return [...coverArrangements, ...addedCovers.all()].filter(c => (c.coveringRmId === userId || c.coveredRmId === userId) && c.from <= value && value <= c.to);
}
export interface BookAccess {
  book: Book;
  access: 'view' | 'act';
  sources: ('assignment' | 'cover' | 'director')[];
  assignments: BookAssignment[];
  covers: CoverArrangement[];
}
function overseesBook(user: OwnershipUser, book: Book): boolean {
  return user.role === 'rm-lead-director' && (book.scopeRules.portfolioIds?.length ?? 0) > 0
    && (book.scopeRules.portfolioIds ?? []).every(id => user.portfolioIds.includes(id));
}
/** Direct weekday ownership, one-hop temporary cover, or read-only director oversight.
 * Cover never broadens the covered RM's own active book/day scope or chains onward.
 */
export function getBooksForUser(userId: string, date: string | Date): BookAccess[] {
  ownershipDay(date);
  const user = ownershipUsers.find(u => u.id === userId);
  if (!user) return [];
  const incoming = getActiveCover(userId, date).filter(c => c.coveringRmId === userId);
  return getOwnershipBooks().flatMap(book => {
    const assignments = bookAssignments.filter(a => a.bookId === book.id && a.rmId === userId && isAssignmentActive(a, date));
    const covers = incoming.filter(c => c.bookIds.includes(book.id) && bookAssignments.some(a => a.bookId === book.id && a.rmId === c.coveredRmId && isAssignmentActive(a, date)));
    const director = overseesBook(user, book);
    if (!assignments.length && !covers.length && !director) return [];
    const sources: BookAccess['sources'] = [];
    if (assignments.length) sources.push('assignment');
    if (covers.length) sources.push('cover');
    if (director) sources.push('director');
    const access: BookAccess['access'] = assignments.length || covers.some(c => c.access === 'act') ? 'act' : 'view';
    return [{ book, access, sources, assignments, covers }];
  });
}
/** Deduplicated operational book, including act cover but not view-only cover/oversight. */
export function getMyBook(rmId: string, date: string | Date): Practitioner[] {
  const roster = getApWorkforce();
  const ids = new Set(getBooksForUser(rmId, date).filter(b => b.access === 'act').flatMap(b => getBookMembers(b.book, roster).map(p => p.id)));
  return roster.filter(p => ids.has(p.id));
}
/** Structural rollup across all overseen books, not restricted to today's weekday. */
export function getRollup(directorId: string) {
  const director = ownershipUsers.find(u => u.id === directorId);
  const roster = getApWorkforce();
  const books = getOwnershipBooks().filter(b => director !== undefined && overseesBook(director, b)).map(book => {
    const members = getBookMembers(book, roster);
    return { book, headcount: members.length, contractedFte: members.reduce((sum, p) => sum + p.contractedFte, 0), assignments: bookAssignments.filter(a => a.bookId === book.id) };
  });
  const ids = new Set(books.flatMap(b => getBookMembers(b.book, roster).map(p => p.id)));
  const members = roster.filter(p => ids.has(p.id));
  return { directorId, books, bookCount: books.length, headcount: members.length, contractedFte: members.reduce((sum, p) => sum + p.contractedFte, 0), rmIds: [...new Set(books.flatMap(b => b.assignments.map(a => a.rmId)))] };
}