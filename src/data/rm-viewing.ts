/** Shared browser-local demo viewing state. Not a production permission boundary. */
import { useEffect, useState } from 'react';
import { createLocalList } from './local-store';
import { addedCovers, editedBooks, bookChanges } from './ownership-store';
import { bookAssignments, getActiveCover, getBookMembers, getBooksForUser, getOwnershipBooks, ownershipUsers, type BookAccess, type CoverArrangement } from './books';
import { getApWorkforce } from './ap-workforce';
import { DEMO_RESOURCE_MANAGER } from './rm-fields';
import { auditEvents, practitioners } from './seed';
import { getPersonaId, getPersona, useSession } from './session';
import { getActiveRegion } from '@/config/regions';
import { SEA_PERSONAS, getSeaData } from './sea-seed';
import type { Practitioner } from './types';
import type { PractitionerFilter } from './selectors';
import { registerRmAuditContext } from './rm-audit-context';
import { POD_LEADER, podPeople } from './rm-dashboard-metrics';
import { filterPeople,getGlobalFilters,useGlobalFilterVersion } from './rm-global-filters';
import { useTaxonomyVersion } from './skill-taxonomy';
import { registerPolicyIdentity, assertAdmin, canSeeField, hasPermission, currentRole } from './admin-policy';
import { holidayStore, calendarSettings } from './admin-calendar';
import { workforceSettings } from './workforce-settings';

export type Viewing = 'today' | 'all' | string;
interface Selection { id: string; userId: string; viewing: Viewing; drilldown?: { rmId: string; bookId: string } }
const selections = createLocalList<Selection>('atlas-rm-viewing');
export const claims = createLocalList<{ id: string; userId: string; at: string }>('atlas-rm-claims');
export const rmUsers: {id:string;name:string;country:string;role:'rm'|'floating-rm'|'rm-lead-director'|'pod-leader'|'national-rm-admin';portfolioIds:string[]}[] = [{ id: 'rm-lisa', name: 'Lisa', country: 'Singapore', role: 'rm', portfolioIds: [] }, {id:'rm-rajesh',name:'Rajesh Kumar',country:'Singapore',role:'rm',portfolioIds:[]}, {id:'rm-hannah',name:'Hannah Lee',country:'Singapore',role:'rm',portfolioIds:[]}, ...['Siti Rahman','Andre Santos','Olivia Grant','Arjun Mehta'].map((name,i)=>({id:`rm-source-${i}`,name,country:'Singapore',role:'rm' as const,portfolioIds:[]})), ...ownershipUsers, POD_LEADER, {id:'rm-national-admin',name:'National RM Admin',country:'Australia',role:'national-rm-admin',portfolioIds:[]}];
registerPolicyIdentity(()=>{const u=rmUsers.find(u=>u.id===getViewingSelection().userId);return {role:u?.role??'rm',name:u?.name??'Lisa'};});
export const todayIso = () => new Date().toISOString().slice(0, 10);
export function getViewingSelection(): Selection {
  if(getActiveRegion()==='SEA')return {id:'sea-current',userId:getPersona()?.profileId??'sea-scheduler',viewing:'all'};
  return selections.all()[0] ?? { id: 'current', userId: 'rm-lisa', viewing: 'today' };
}
export function setRmUser(userId: string) {
  if (!rmUsers.some(u => u.id === userId)) return;
  selections.set([{ id: 'current', userId, viewing: 'today' }]);
}
export function setViewing(viewing: Viewing) { selections.set([{ ...getViewingSelection(), viewing }]); }
export function openLeadershipView(rmId: string, bookId: string) {
 const s=getViewingSelection(); const director=rmUsers.find(u=>u.id===s.userId);
 const allowed=getOwnershipBooks().some(b=>b.id===bookId && b.scopeRules.portfolioIds?.every(id=>director?.portfolioIds.includes(id)));
 if(director?.role!=='rm-lead-director' || !allowed) return;
 selections.set([{...s,drilldown:{rmId,bookId}}]);
}
export function closeLeadershipView() { const {drilldown,...s}=getViewingSelection(); selections.set([s]); }

function legacyBook(): BookAccess {
  return { book: { id: 'book-lisa', name: 'Lisa’s cross-practice book', scopeRules: {}, manualIncludes: practitioners.filter(p => p.resourceManager === DEMO_RESOURCE_MANAGER).map(p => p.id), manualExcludes: [] }, access: 'act', sources: ['assignment'], assignments: [], covers: [] };
}
export function visibleBooks(userId: string, date: string): BookAccess[] {
  const rm=rmUsers.find(u=>u.id===userId);const hc=getApWorkforce().filter(p=>p.country==='Singapore'&&(p.subOfferingId==='sub-hc-owt'||p.offeringId==='off-finance')&&p.resourceManager===rm?.name);const hcBook:BookAccess={book:{id:`book-hc-${userId}`,name:'Cross-practice ownership book',scopeRules:{},manualIncludes:hc.map(p=>p.id),manualExcludes:[]},access:'act',sources:['assignment'],assignments:[],covers:[]};
  if (userId === 'rm-lisa') return [legacyBook(),...(hc.length?[hcBook]:[])];
  if(['rm-rajesh','rm-hannah'].includes(userId))return [hcBook];
  if (userId === POD_LEADER.id) return [{book:{id:'book-pods',name:'GenAI + Databricks pods',scopeRules:{},manualIncludes:podPeople().map(p=>p.id),manualExcludes:[]},access:'view',sources:['assignment'],assignments:[],covers:[]}];
  const today = [...getBooksForUser(userId, date)];
  const user = rmUsers.find(u => u.id === userId);
  const all = getOwnershipBooks();
  for (const book of all) {
    if (today.some(b => b.book.id === book.id)) continue;
    const assignments = bookAssignments.filter(a => a.rmId === userId && a.bookId === book.id && a.startDate <= date && (!a.endDate || a.endDate >= date));
    if (assignments.length || user?.role === 'floating-rm') today.push({ book, access: 'view', sources: assignments.length ? ['assignment'] : [], assignments, covers: [] });
  }
  return today;
}
export function resolveViewing(userId: string, viewing: Viewing, date: string) {
  if(getActiveRegion()==='SEA'){
    const profile=SEA_PERSONAS.find(p=>p.profileId===userId)??SEA_PERSONAS[0];
    const people=getSeaData().practitioners,ids=new Set(people.map(p=>p.id));
    const user={id:profile.profileId,name:profile.name,country:'Singapore',role:profile.profileId==='sea-rm-lead'?'rm-lead-director' as const:profile.profileId==='sea-admin'?'national-rm-admin' as const:'rm' as const,portfolioIds:[]};
    const book:BookAccess={book:{id:'sea-central',name:'SEA central scheduling',scopeRules:{},manualIncludes:[...ids],manualExcludes:[]},access:'act',sources:['assignment'],assignments:[],covers:[]};
    return {user,available:[book],books:[book],people,ids,actIds:ids,date,viewing,userId,covers:[],canAct:true};
  }
  const user = rmUsers.find(u => u.id === userId) ?? rmUsers[0];
  const available = visibleBooks(userId, date);
  const dailyIds = new Set(getBooksForUser(userId, date).map(b => b.book.id));
  if (userId === 'rm-lisa') dailyIds.add('book-lisa');
  if(['rm-lisa','rm-rajesh','rm-hannah'].includes(userId))dailyIds.add(`book-hc-${userId}`);
  if (userId === POD_LEADER.id) dailyIds.add('book-pods');
  const books = available.filter(b => viewing === 'today' ? dailyIds.has(b.book.id) : viewing === 'all' ? b.sources.length > 0 : b.book.id === viewing);
  const roster = getApWorkforce();
  const membersOf = (b: BookAccess) => (['book-lisa','book-pods'].includes(b.book.id)||b.book.id.startsWith('book-hc-')) ? roster.filter(p => b.book.manualIncludes.includes(p.id)) : getBookMembers(b.book, roster);
  const ids = new Set(books.flatMap(b => membersOf(b).map(p => p.id)));
  const actIds = new Set(books.filter(b => b.access === 'act').flatMap(b => membersOf(b).map(p => p.id)));
  return { user, available, books, people: roster.filter(p => ids.has(p.id)), ids, actIds, date, viewing, userId,
    covers: getActiveCover(userId, date).filter(c => c.coveringRmId === userId),
    canAct: books.some(b => b.access === 'act') };
}
export function getRmView() {
  const s = getViewingSelection();
  return resolveSelection(s,todayIso());
}
function resolveSelection(s: Selection,date: string) {
 const v=resolveViewing(s.drilldown?.rmId ?? s.userId,s.drilldown?.bookId ?? s.viewing,date);
 const filtered=filterPeople(v.people,getGlobalFilters(),date,canSeeField('perf util %'));
 const ids=new Set(filtered.people.map(p=>p.id));
 return {...v,basePeople:v.people,people:filtered.people,ids,removedBy:filtered.removedBy,scopeKey:[...ids].join(','),readOnly:!!s.drilldown,leaderId:s.drilldown?s.userId:undefined,actIds:s.drilldown?new Set<string>():new Set([...v.actIds].filter(id=>ids.has(id))),canAct:s.drilldown?false:[...v.actIds].some(id=>ids.has(id))};
}
export function rmScopeFilter(): PractitionerFilter {
  const v = getRmView();
  return { roster: v.people, practitionerIds: [...v.ids], countries: [...new Set(v.people.map(p => p.country))] };
}
export function opportunityInView(o: { country: string; capability: string }) {
  return getRmView().people.some(p => p.country === o.country && p.capability === o.capability);
}
export function useRmViewing() {
  workforceSettings.useVersion(); holidayStore.useVersion(); calendarSettings.useVersion();
  const session = useSession();
  useGlobalFilterVersion();useTaxonomyVersion();
  selections.useVersion(); addedCovers.useVersion(); editedBooks.useVersion(); bookChanges.useVersion(); claims.useVersion();
  const [date, setDate] = useState(todayIso);
  useEffect(() => { const timer = window.setInterval(() => setDate(todayIso()), 30000); return () => window.clearInterval(timer); }, []);
  const s = getViewingSelection();
  return { ...resolveSelection(s,date), isRm: session?.id === 'resource-manager' };
}
export function rmActor(practitionerId?: string): string {
  if(getActiveRegion()==='SEA')return getPersona()?.name??'SEA Scheduler';
  // The actor is whoever took the action; only Resource Managers act through books and covers.
  if(getPersona()&&getPersona()?.id!=='resource-manager')return getPersona()!.name;
  const v = getRmView();
  const directlyOwned = v.books.some(b => b.access === 'act' && b.sources.includes('assignment') && (!practitionerId || getBookMembers(b.book).some(p => p.id === practitionerId)));
  if (directlyOwned) return v.user?.name ?? 'Resource Manager';
  const cover = v.books.flatMap(b => b.covers.filter(c => c.access === 'act').map(c => ({ c, b })))
    .find(({ b }) => !practitionerId || getBookMembers(b.book).some(p => p.id === practitionerId))?.c;
  const covered = rmUsers.find(u => u.id === cover?.coveredRmId);
  return `${v.user?.name ?? 'Resource Manager'}${covered ? ` on behalf of ${covered.name}` : ''}`;
}
registerRmAuditContext(event => {
  if (getPersonaId() !== 'resource-manager') return event;
  const pid = event.dataAccessed.find(x => x.startsWith('practitioner:'))?.slice('practitioner:'.length);
  return { ...event, agent: rmActor(pid) };
});
export function assertRmAction(practitionerId?: string) {
  if (getPersonaId() !== 'resource-manager') return;
  if(!hasPermission(currentRole(),'edit bookings'))throw Error('Your role cannot edit bookings.');
  const v = getRmView();
  if (practitionerId ? !v.actIds.has(practitionerId) : !v.canAct) throw new Error('This book is view-only. Ask its owner for act cover.');
}
export function logRmAction(action: string, subject?: string) {
  auditEvents.push({ id: `aud-rm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, timestamp: new Date().toISOString(), agent: rmActor(subject), action, dataAccessed: subject ? [`practitioner:${subject}`] : ['ownership.books'], outcome: 'Recorded in-platform', humanOverride: true });
}
export function setUpCover(input: Omit<CoverArrangement, 'id' | 'coveredRmId'>, userId = getViewingSelection().userId, date = todayIso()) {
  if(getRmView().readOnly) throw new Error('Leadership drill-down is read-only.');
  if (input.from < date || input.to < input.from) throw new Error('Choose a current or future date range with the end on or after the start.');
  if ([input.from, input.to].some(d => { const parsed = new Date(`${d}T00:00:00Z`); return !/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== d; })) throw new Error('Choose valid cover dates.');
  if (input.coveringRmId === userId || !ownershipUsers.some(u => u.id === input.coveringRmId && u.role !== 'rm-lead-director')) throw new Error('Choose another Resource Manager.');
  if (!input.bookIds.length || input.bookIds.some(id => !bookAssignments.some(a => a.bookId === id && a.rmId === userId && a.startDate <= input.from && (!a.endDate || a.endDate >= input.to)))) throw new Error('Cover can only be granted for your own assigned books.');
  const record = { ...input, id: `cover-${Date.now()}`, coveredRmId: userId };
  addedCovers.set([record, ...addedCovers.all()]);
  logRmAction(`Cover arranged: ${rmUsers.find(u => u.id === input.coveringRmId)?.name}, ${input.access}, ${input.from}–${input.to}`);
  return record;
}
export function getUnassignedPeople(): Practitioner[] {
  const roster = getApWorkforce();
  const assigned = new Set([...getOwnershipBooks().flatMap(b => getBookMembers(b, roster).map(p => p.id)), ...legacyBook().book.manualIncludes]);
  return roster.filter(p => !assigned.has(p.id));
}
export function saveBookOverrides(bookId: string, manualIncludes: string[], manualExcludes: string[], why: string) {
  assertAdmin();
  const v = getRmView();
  if(v.readOnly) throw new Error('Leadership drill-down is read-only.');
  const book = getOwnershipBooks().find(b => b.id === bookId);
  if (!book || !why.trim()) throw new Error('A reason is required.');
  if (v.user?.role !== 'national-rm-admin' && v.user?.role !== 'rm-lead-director') throw new Error('Only an assigned RM or RM Lead can change this book.');
  const ids = new Set(getApWorkforce().map(p => p.id));
  if ([...manualIncludes, ...manualExcludes].some(id => !ids.has(id))) throw new Error('One or more practitioner IDs were not found.');
  editedBooks.set([{ ...book, manualIncludes: [...new Set(manualIncludes)], manualExcludes: [...new Set(manualExcludes)] }, ...editedBooks.all().filter(b => b.id !== bookId)]);
  bookChanges.set([{ id: `bc-${Date.now()}`, bookId, who: v.user?.name ?? '', when: new Date().toISOString(), why: why.trim(), detail: `Manual membership updated: ${manualIncludes.length} includes, ${manualExcludes.length} excludes` }, ...bookChanges.all()]);
  logRmAction(`Book changed: ${book.name}. ${why.trim()}`);
}
export function claimRmItem(id: string) {
  const v = getRmView();
  if(v.readOnly) throw new Error('Leadership drill-down is read-only.');
  if (claims.all().some(c => c.id === id)) throw new Error('This item is already picked up.');
  if (!v.canAct && v.user?.role !== 'floating-rm') throw new Error('Act access is required.');
  claims.set([{ id, userId: v.userId, at: new Date().toISOString() }, ...claims.all()]);
  logRmAction(`Needs action picked up: ${id}`);
}