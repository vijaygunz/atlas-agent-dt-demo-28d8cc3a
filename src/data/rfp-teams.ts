import { createLocalList } from './local-store';
import { pursuits, type Pursuit } from './pursuits';
import { upsertMember, teamFor } from './pursuit-holds';
import { allocations, auditEvents, practitioners } from './seed';
import { notifications } from './collab';
import { startOfWeek, weekAt, weeks } from './calendar';
import { getPersona, type PersonaId } from './session';
import type { TalentFilters } from './talent-search';
import { runTalentSearch } from './talent-search';
import { drilldownStatus } from './capability-query';

export const rfpPursuits = createLocalList<Pursuit>('atlas-rfp-pursuits');
interface RfpWatch { pursuitId: string; baseline: string[]; lastDigest?: string }
export const rfpWatches = createLocalList<RfpWatch>('atlas-rfp-watches');
const signature = (a: typeof allocations[number]) => `${a.id}:${a.startWeek}:${a.endWeek}:${a.percent}:${a.status}`;
export function restoreRfpPursuits() {
  for (const p of rfpPursuits.all()) if (!pursuits.some(x => x.id === p.id)) pursuits.push(p);
}
export function canViewRfpName(capability: string, persona: PersonaId | null = getPersona()?.id ?? null) {
  return persona !== 'pursuit-lead' || drilldownStatus(capability) === 'approved';
}
export function auditRfpNames(ids: string[]) {
  auditEvents.push({ id: `aud-rfp-names-${Date.now()}`, timestamp: new Date().toISOString(), agent: getPersona()?.name ?? 'Atlas', action: 'Viewed approved RFP candidate names', dataAccessed: ids.map(id => `practitioner:${id}`), outcome: 'Per-capability name drill-down approval checked', humanOverride: false });
}
export function saveRfpTeam(name: string, client: string, ids: string[], f: TalentFilters): Pursuit {
  const valid = new Set(runTalentSearch({...f,client}, getPersona()?.name, 5000).results.map(r => r.practitioner.id));
  const people = [...new Set(ids)].map(id => practitioners.find(p => p.id === id)).filter(p => !!p && valid.has(p.id));
  if (!name.trim() || !client.trim() || !people.length || f.availableFromWeek === null || f.availableFromWeek < 0 || f.availableFromWeek + f.forWeeks > 52) throw new Error('Choose a valid forecast window, client and matching people.');
  if (people.some(p => p && !canViewRfpName(p.capability))) throw new Error('Name drill-down approval is required before selecting people.');
  const base = new Date(weeks[0]?.startDate ?? '2026-11-02');
  const startDate = weekAt(f.availableFromWeek, base).startDate;
  const p: Pursuit = { id: `RFP-${Date.now()}`, name: name.trim(), client: client.trim(), country: people[0]?.country ?? 'Singapore', stage: 'Qualify', valueBand: '< S$250k', pursuitLeadId: getPersona()?.name ?? 'Atlas', submissionDate: startDate, capabilityQueries: [], proposedTeam: [], rfpOwner: getPersona()?.id ?? 'engagement-manager', rfpWindow: { startDate, endDate: weekAt(f.availableFromWeek + f.forWeeks - 1, base).startDate, startWeek: f.availableFromWeek, forWeeks: f.forWeeks, percent: f.atPercent } };
  rfpPursuits.set([p, ...rfpPursuits.all()]); pursuits.push(p);
  for (const person of people) if (person) upsertMember({ pursuitId: p.id, practitionerId: person.id, mode: 'indicative', hold: false, percent: f.atPercent });
  rfpWatches.set([{ pursuitId: p.id, baseline: allocations.filter(a => ids.includes(a.practitionerId)).map(signature) }, ...rfpWatches.all()]);
  auditEvents.push({ id: `aud-${p.id}`, timestamp: new Date().toISOString(), agent: getPersona()?.name ?? 'Atlas', action: 'Saved RFP team', dataAccessed: people.flatMap(p => p ? [p.id] : []), outcome: `${p.id}: indicative only; no holds or allocations`, humanOverride: true });
  return p;
}
/** Browser-local weekly delivery, evaluated after hydration and while the app is open. */
export function deliverRfpDigests(now = new Date()) {
  restoreRfpPursuits();
  const week = startOfWeek(now).toISOString().slice(0, 10);
  let sent = 0;
  rfpWatches.set(rfpWatches.all().map(w => {
    const p = pursuits.find(p => p.id === w.pursuitId);
    if (!p?.rfpWindow || p.rfpWindow.startDate <= now.toISOString().slice(0,10) || ['Won','Lost'].includes(p.stage) || w.lastDigest === week) return w;
    const ids = new Set(teamFor(p.id).filter(m => m.mode === 'indicative').map(m => m.practitionerId));
    const base = new Date(weeks[0]?.startDate ?? '2026-11-02');
    const changed = allocations.filter(a => ids.has(a.practitionerId) && a.status === 'confirmed' && !w.baseline.includes(signature(a)) && weekAt(a.startWeek,base).startDate < (p.rfpWindow?.startDate??'') && weekAt(a.endWeek,base).startDate >= week);
    const names = [...new Set(changed.map(a => practitioners.find(p => p.id === a.practitionerId)?.name ?? a.practitionerId))];
    const title = `Weekly RFP team digest · ${p.name}`;
    const body = names.length ? `${names.join(', ')} became booked before RFP start w/c ${p.rfpWindow.startDate}. Review the indicative team.` : `No new confirmed bookings for the indicative team before RFP start w/c ${p.rfpWindow.startDate}.`;
    const recipients = [...new Set<PersonaId>(['engagement-manager', p.rfpOwner as PersonaId])].filter(Boolean);
    notifications.set([...recipients.map(to => ({ id: `rfp-digest-${p.id}-${week}-${to}`, to, kind: 'update' as const, objKey: `pursuit:${p.id}`, objLabel: p.name, title, body: to === 'pursuit-lead' ? `${names.length} indicative members became booked; review approved name drill-downs. RFP start w/c ${p.rfpWindow?.startDate}.` : body, createdAt: now.toISOString(), read: false })), ...notifications.all()]);
    sent += 1;
    return { ...w, baseline: allocations.filter(a=>ids.has(a.practitionerId)).map(signature), lastDigest: week };
  }));
  return sent;
}