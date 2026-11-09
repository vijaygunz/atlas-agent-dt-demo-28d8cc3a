import {currentRole,hasPermission} from './admin-policy';
import { createLocalList } from './local-store';
import { allocations, approvals, auditEvents, engagements, independenceFlags } from './seed';
import { getApWorkforce } from './ap-workforce';
import { bookingDetails, type BookingCheck } from './booking-details';
import { dateAfter, daysBetween, isWorkingDate, stackBars, type TimelineBar } from './scheduling-timeline';
import { startOfWeek, weekAt } from './calendar';
import { assertRmAction, rmActor } from './rm-viewing';
import { bookingDates, getBookingDates, setBookingDates, clearBookingDates } from './booking-dates';
import { registerEmitter, bumpAll } from './remote/bus';
import { withoutSync } from './remote/sync';
import { GRADE_RANK, type ChainStep, type InboxItem } from './approvals';
import { homeOfferingLead, isCrossBorder } from './cross-border';
import { getPersona } from './session';
import type { Allocation, Practitioner } from './types';
import {bookingCommercial,type BookingCommercial} from './commercial';
import { notify, postStatus } from './collab';
import { getRmView } from './rm-viewing';
import { getActiveRegion } from '@/config/regions';
import { saveSeaBookingBatch } from './sea-history';
import { getRegionProfile } from '@/config/regions';
import type { SeaBooking } from './sea-bookings';

export interface BookingSnapshot { personId: string; bar: TimelineBar; engagementId: string; roleId?: string | undefined; pattern?: string[] | undefined; commercial?: Partial<BookingCommercial> | undefined }
export interface BookingEdit { id: string; before: BookingSnapshot | null; after: BookingSnapshot | null; reason: string; groupId?:string; letterRequiresCr?:boolean }
export const shiftNotificationDrafts=createLocalList<{id:string;engagementId:string;text:string;status:'draft'}>('atlas-shift-client-drafts');
export interface SavedBookingEdit extends BookingEdit { savedAt: number; actor: string; state: 'applied'|'pending'|'rejected'|'reverted'; chain: ChainStep[]; original?: Allocation | undefined; result?: Allocation | undefined; priorDates?: { start: string; end: string } | undefined; }
export const savedBookingEdits = createLocalList<SavedBookingEdit>('atlas-scheduling-edits');
export const REVERSAL_WINDOW_MS = 24 * 60 * 60 * 1000;
export const newEditId = () => `schedule-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
export function snapshot(personId: string, bar: TimelineBar): BookingSnapshot {
 const a = allocations.find(a => a.id === bar.id);
 return { personId, bar: { ...bar }, engagementId: a?.engagementId ?? '', roleId: a?.demandRoleId,commercial:a?{...(a.workstreamCode?{workstreamCode:a.workstreamCode}:{}),...(a.billRate!==undefined?{billRate:a.billRate}:{}),...(a.costRate!==undefined?{costRate:a.costRate}:{})}:undefined };
}
export function needsApproval(edit: BookingEdit) { return edit.before?.bar.kind === 'confirmed' || edit.after?.bar.kind === 'confirmed'; }
export function shiftSnapshot(s: BookingSnapshot, days: number, personId = s.personId): BookingSnapshot { return { ...s, personId, bar: { ...s.bar, start: dateAfter(s.bar.start, days), end: dateAfter(s.bar.end, days) } }; }
export function stageEdit(list: BookingEdit[], edit: BookingEdit) {
 const id = edit.before?.bar.id ?? edit.after?.bar.id;
 const previous = list.find(e => (e.before?.bar.id ?? e.after?.bar.id) === id);
 const merged = previous ? { ...edit, id: previous.id, before: previous.before } : edit;
 return [...list.filter(e => e !== previous), merged].filter(e => e.before || e.after);
}
export function projectBars(personId: string, bars: TimelineBar[], edits: readonly BookingEdit[]) {
 let result = [...bars];
 for (const e of edits) {
  const id = e.before?.bar.id ?? e.after?.bar.id;
  result = result.filter(b => b.id !== id);
  if (e.after?.personId === personId) result.push({ ...e.after.bar, draft: true });
 }
 for (const e of savedBookingEdits.all().filter(e => e.state === 'pending')) {
  if (e.before?.personId === personId) result = result.map(b => b.id === e.before?.bar.id ? { ...b, pendingApproval: true } : b);
  if (e.after?.personId === personId) result.push({ ...e.after.bar, id: `pending-${e.id}`, kind: 'proposed', pendingApproval: true });
 }
 return stackBars(result);
}
export function validateEdit(edit: BookingEdit, p: Practitioner, bars: TimelineBar[]): BookingCheck[] {
 const s = edit.after ?? edit.before;
 if (!s) return [];
 const b = s.bar;
 const base = bookingDetails(p, b, bars, s);
 const engagement = engagements.find(e => e.id === s.engagementId);
 const red = independenceFlags.find(f => f.practitionerId === p.id && f.client === engagement?.client && f.status === 'red');
 const review = independenceFlags.find(f => f.practitionerId === p.id && f.client === engagement?.client && f.status !== 'green');
 // New bookings and reassignments must check the actual destination client, not the old allocation.
 const checks = base.checks;
 const over = base.checks.filter(c => c.label === 'Over-allocation' || c.label === 'Leave clash');
 let working = 0;
 if (Number.isFinite(Date.parse(b.start)) && Number.isFinite(Date.parse(b.end)) && daysBetween(b.start, b.end) <= 731) for (let d = b.start; d <= b.end; d = dateAfter(d, 1)) if (isWorkingDate(p, d)) working++;
 const patternFits = !s.pattern || s.pattern.every(day => (p.workingDays as string[]).includes(day));
 return [...over, { label: 'Independence', passed: engagement ? !red && !review : null, reason: red ? `Blocked: ${red.reason}` : review ? `Risk review: ${review.reason}` : engagement ? 'No red conflict recorded for this client.' : 'Choose a linked engagement.' }, ...checks.filter(c => c.label === 'Margin floor' || c.label === 'Client constraints'), { label: 'Part-time working days', passed: working > 0 && patternFits, reason: working > 0 && patternFits ? `${working} own working days; off-days carry no booked hours.` : 'No eligible working days, or pattern includes non-working days.' }];
}
export function blockingReason(edit: BookingEdit): string | null {
 const s = edit.after;
 if (!s) return null; // A release can resolve an existing conflict.
 const p = getApWorkforce().find(p => p.id === s.personId);
 const e = engagements.find(e => e.id === s.engagementId);
 if (!p || !e) return 'A valid practitioner and engagement are required.';
 const red = independenceFlags.find(f => f.practitionerId === p.id && f.client === e.client && f.status === 'red');
 if (red) return `Independence blocks saving: ${red.reason}`;
 const b = s.bar;
 if (!/^\d{4}-\d{2}-\d{2}$/.test(b.start) || !/^\d{4}-\d{2}-\d{2}$/.test(b.end) || !Number.isFinite(Date.parse(b.start)) || !Number.isFinite(Date.parse(b.end)) || b.start > b.end || daysBetween(b.start, b.end) > 731) return 'Choose valid ordered dates within two years.';
 if (b.percent === null || !Number.isFinite(b.percent) || b.percent <= 0 || b.percent > 100) return 'Allocation must be greater than 0% and at most 100%.';
 if (!['soft','confirmed'].includes(b.kind)) return 'Only staffing bookings can be saved.';
 if (s.roleId && !s.roleId.trim()) return 'Choose a role.';
 if (s.pattern && (s.pattern.length!==p.workingDays.length || !s.pattern.every(day=>(p.workingDays as string[]).includes(day)))) return 'The recurring pattern must match this person’s contracted working days.';
 return null;
}
function chainFor(s: BookingSnapshot): ChainStep[] {
 const p = getApWorkforce().find(p => p.id === s.personId);
 const e = engagements.find(e => e.id === s.engagementId);
 if (!p || !e) return [];
 return [{ role: 'Career Coach', name: p.careerCoach, status: 'not required', note: 'First approach stays through the Career Coach.' }, { role: 'Practice Manager', name: p.practiceManager, status: 'pending', note: 'Offering Lead approval required.' }, ...(isCrossBorder(p, e.country) ? [{ role: 'Home-country Offering Lead', name: homeOfferingLead(p.homeCountry), status: 'pending' as const, note: 'Home member-firm release required.' }] : []), { role: 'Engagement Partner', name: e.partner, status: GRADE_RANK[p.grade] >= GRADE_RANK.Manager ? 'pending' : 'not required', note: 'Client Partner sign-off at Manager grade and above.' }];
}
function toAllocation(s: BookingSnapshot, now: number): Allocation {
 const monday = startOfWeek(new Date()).toISOString().slice(0,10);
 const p=getApWorkforce().find(p=>p.id===s.personId),e=engagements.find(e=>e.id===s.engagementId);const money=p&&e?bookingCommercial(p,e,s.bar.start,s.bar.end,s.bar.percent??100,s.commercial):undefined;
 if(getActiveRegion()==='SEA'&&p&&e){
   const original=allocations.find(a=>a.id===s.bar.id) as SeaBooking|undefined;
   const startWeek=Math.floor(daysBetween(monday,s.bar.start)/7),endWeek=Math.floor(daysBetween(monday,s.bar.end)/7);
   const hoursPerWeek=original&&original.percent===s.bar.percent?original.hoursPerWeek??0:(s.bar.percent??100)/100*p.contractedFte*getRegionProfile('SEA').standardWeekHours;
   const hoursByWeek=Object.fromEntries(Array.from({length:endWeek-startWeek+1},(_,i)=>[weekAt(startWeek+i).startDate,hoursPerWeek]));
   const shift=original?daysBetween(weekAt(original.startWeek).startDate,weekAt(startWeek).startDate):0;
   const hoursByDay=original?.hoursByDay?Object.fromEntries(Object.entries(original.hoursByDay).map(([date,hours])=>[dateAfter(date,shift),hours]).filter(([date])=>String(date)>=s.bar.start&&String(date)<=s.bar.end)):undefined;
   return {...original,id:s.bar.id,region:'SEA',practitionerId:p.id,engagementId:e.id,engagementCode:e.engagementCode??e.id,role:original?.role??p.grade,activityType:original?.activityType??'Billable',bookingStatus:s.bar.kind==='confirmed'?'Sold':original?.bookingStatus==='Sold'?'High Win':original?.bookingStatus??'High Win',remarks:original?.remarks??'',hoursByWeek,...(hoursByDay?{hoursByDay}:{}),hoursPerWeek,startWeek,endWeek,percent:s.bar.percent??100,status:s.bar.kind==='confirmed'?'confirmed':'soft-hold',...(s.roleId?{demandRoleId:s.roleId}:{})} as SeaBooking;
 }
 return { id: s.bar.id, practitionerId: s.personId, engagementId: s.engagementId, ...(money?{workstreamCode:money.workstreamCode,billRate:money.billRate,costRate:money.costRate,hours:money.hours}:{}),...(s.roleId ? {demandRoleId:s.roleId}:{}), startWeek: Math.floor(daysBetween(monday, s.bar.start)/7), endWeek: Math.floor(daysBetween(monday, s.bar.end)/7), percent: s.bar.percent ?? 100, status: s.bar.kind === 'confirmed' ? 'confirmed' : 'soft-hold', ...(s.bar.kind === 'soft' ? { holdExpiresAt: weekAt(1, new Date(now)).startDate + 'T23:59:59Z' } : {}) };
}
function apply(e: SavedBookingEdit,restoring=false) {
 const id = e.before?.bar.id ?? e.after?.bar.id;
 const index = allocations.findIndex(a => a.id === id);
 if(getActiveRegion()==='SEA'&&!restoring&&id)saveSeaBookingBatch([{id,value:(e.result as SeaBooking|undefined)??null}],'grid edit');
 else withoutSync(() => { if (index >= 0) allocations.splice(index,1); if (e.result) allocations.push({ ...e.result }); });
 if (e.after) setBookingDates(e.after.bar.id, e.after.bar.start, e.after.bar.end); else if (id) clearBookingDates(id);
}
export function restoreSavedBookings() { savedBookingEdits.all().filter(e=>getActiveRegion()==='SEA'?(e.result??e.original)?.practitionerId.startsWith('SEA-'):!(e.result??e.original)?.practitionerId.startsWith('SEA-')).forEach(e => { if (e.state === 'applied') apply(e,true); else if (e.state === 'reverted') { const id = e.after?.bar.id ?? e.before?.bar.id; withoutSync(() => { const i = allocations.findIndex(a => a.id === id); if (i >= 0) allocations.splice(i,1); if (e.original) allocations.push({ ...e.original }); }); if (id) { clearBookingDates(id); if (e.priorDates) setBookingDates(id,e.priorDates.start,e.priorDates.end); } } }); }
registerEmitter(restoreSavedBookings);
function audit(e: SavedBookingEdit, action: string) {
 const s = e.after ?? e.before;
 if (!s) return;
 auditEvents.push({ id: `aud-${newEditId()}`, timestamp: new Date().toISOString(), agent: rmActor(s.personId), action, dataAccessed: [`practitioner:${s.personId}`, `engagement:${s.engagementId}`, 'allocation.record', 'independence.register', `Before: ${describeSnapshot(e.before)}`, `After: ${describeSnapshot(e.after)}`], outcome: `${e.actor}: ${e.reason || 'Scheduling edit'} · ${e.state}`, humanOverride: true });
}
export function describeSnapshot(s: BookingSnapshot | null) { return s ? `${s.personId} · ${s.bar.start} – ${s.bar.end} · ${s.bar.percent}% · ${s.bar.kind}` : 'No booking'; }
export function saveBookingEdits(edits: BookingEdit[]) {
 if (!edits.length) return [];
 for (const e of edits) {
  if (e.before) assertRmAction(e.before.personId);
  if (e.after) assertRmAction(e.after.personId);
  const reason = blockingReason(e); if (reason) throw Error(reason);
  const id = e.before?.bar.id ?? e.after?.bar.id;
  if (savedBookingEdits.all().some(r => r.state === 'pending' && (r.before?.bar.id ?? r.after?.bar.id) === id)) throw Error('This booking already has an approval pending.');
  if (e.before) { const current = allocations.find(a => a.id === e.before?.bar.id); if (!current || current.practitionerId !== e.before.personId || current.status !== (e.before.bar.kind === 'confirmed' ? 'confirmed' : 'soft-hold')) throw Error('This booking changed. Cancel edits and refresh before saving.'); }
 }
 const now = Date.now();
 const records = edits.map(e => { const s = e.after ?? e.before; if (!s) throw Error('Empty edit'); const original = e.before ? allocations.find(a => a.id === e.before?.bar.id) : undefined; return { ...e, savedAt: now, actor: getPersona()?.id==='resource-manager'?rmActor(s.personId):getPersona()?.name??'Atlas', state: needsApproval(e) ? 'pending' as const : 'applied' as const, chain: needsApproval(e) ? chainFor(s) : [], original: original ? { ...original } : undefined, priorDates: getBookingDates(s.bar.id), result: e.after ? toAllocation(e.after, now) : undefined }; });
 records.filter(e=>e.groupId&&e.state==='pending').forEach(e=>{const s=e.after??e.before;const p=getApWorkforce().find(p=>p.id===s?.personId);const eng=engagements.find(x=>x.id===s?.engagementId);e.chain=[{role:'Resource Manager',name:p?.resourceManager??'Unassigned',status:'pending',note:'Client delay — owning RM review'},{role:'Engagement Partner',name:eng?.partner??'Unassigned',status:'pending',note:'Client delay — Partner approval'}];});
 savedBookingEdits.set([...savedBookingEdits.all(),...records]);
 records.forEach(e => { if (e.state === 'applied') apply(e); else if(!e.groupId)approvals.push({ id: e.id, type: 'Allocation', subject: `Scheduling: ${e.after?.bar.title ?? e.before?.bar.title}`, proposedBy: e.actor, rationale: `${describeSnapshot(e.before)} → ${describeSnapshot(e.after)}`, status: 'pending', createdAt: new Date(now).toISOString() }); audit(e, e.state === 'pending' ? 'Scheduling change requested — pending approval' : 'Scheduling soft-booking saved'); if(e.groupId)notifyShift(e); });
 for(const groupId of new Set(records.flatMap(e=>e.groupId?[e.groupId]:[]))){const group=records.filter(e=>e.groupId===groupId);const engId=(group[0]?.after??group[0]?.before)?.engagementId;const eng=engagements.find(e=>e.id===engId);if(group.some(e=>e.state==='pending'))approvals.push({id:groupId,type:'Allocation',subject:`Client delay · ${eng?.name}`,proposedBy:group[0]?.actor??'',rationale:`${group.length} booking changes; grouped RM and Partner approval`,status:'pending',createdAt:new Date(now).toISOString()});if(group.some(e=>e.letterRequiresCr)&&engId&&!shiftNotificationDrafts.all().some(d=>d.id===groupId))shiftNotificationDrafts.set([...shiftNotificationDrafts.all(),{id:groupId,engagementId:engId,text:`Client delay: ${group.map(e=>describeSnapshot(e.after)).join('; ')}. Request client acknowledgement under engagement letter.`,status:'draft'}]);}
 bumpAll(); return records;
}
export function canRevert(e: SavedBookingEdit, now = Date.now()) { const all=savedBookingEdits.all(); const index=all.findIndex(r=>r.id===e.id); return e.state === 'applied' && !needsApproval(e) && now - e.savedAt < REVERSAL_WINDOW_MS && !all.some((later,i) => (later.savedAt > e.savedAt || (later.savedAt===e.savedAt&&index>=0&&i>index)) && later.state !== 'reverted' && (later.before?.bar.id ?? later.after?.bar.id) === (e.before?.bar.id ?? e.after?.bar.id)); }
export function revertBookingEdit(id: string, now = Date.now()) {
 const e = savedBookingEdits.all().find(e => e.id === id); if (!e || !canRevert(e, now)) throw Error('The 24-hour reversal window has ended or a later edit exists.');
 if (e.before) assertRmAction(e.before.personId); if (e.after) assertRmAction(e.after.personId);
 const bid = e.after?.bar.id ?? e.before?.bar.id;
 if(getActiveRegion()==='SEA'&&bid)saveSeaBookingBatch([{id:bid,value:(e.original as SeaBooking|undefined)??null}],'grid edit');
 else withoutSync(() => { const i = allocations.findIndex(a => a.id === bid); if (i >= 0) allocations.splice(i,1); if (e.original) allocations.push({ ...e.original }); });
 if (bid) { clearBookingDates(bid); if (e.priorDates) setBookingDates(bid, e.priorDates.start, e.priorDates.end); }
 // Store restoration as a terminal overlay so reload/poll cannot resurrect the edit.
 savedBookingEdits.set(savedBookingEdits.all().map(r => r.id === id ? { ...r, state: 'reverted' } : r));
 audit({ ...e, state: 'reverted' }, 'Scheduling soft-booking reversed within 24 hours'); bumpAll();
}
export function schedulingInboxItems(): InboxItem[] {
 return savedBookingEdits.all().filter(e => e.chain.length&&!e.groupId).flatMap(e => {
 const s = e.after ?? e.before; const p = getApWorkforce().find(p => p.id === s?.personId); const eng = engagements.find(x => x.id === s?.engagementId); if (!s || !p || !eng) return [];
 return [{ id: e.id, type: 'Allocation confirmation', title: `Scheduling · ${eng.client}`, proposal: `${describeSnapshot(e.before)} → ${describeSnapshot(e.after)}`, practitionerId: p.id, practitionerName: p.name, grade: p.grade, client: eng.client, engagementName: eng.name, proposedBy: e.actor, rationale: e.reason || 'Scheduling change', guardrails: [], chain: e.chain, dataAccessed: [`practitioner:${p.id}`, `engagement:${eng.id}`], status: e.state === 'pending' ? 'pending' : e.state === 'rejected' ? 'rejected' : 'approved', createdAt: new Date(e.savedAt).toISOString() } satisfies InboxItem]; });
}
export function decideSchedulingEdit(id: string, decision: string, rationale: string) {
 const e = savedBookingEdits.all().find(e => e.id === id); if (!e || e.state !== 'pending') throw Error('No pending scheduling change.');
 if(e.groupId)throw Error('Use the grouped engagement shift approval.');
 if(currentRole()&&!hasPermission(currentRole(),'approve'))throw Error('Your role cannot approve.');
 const viewer = getPersona(); if (!viewer || !['practice-manager','project-manager','regional-managing-partner'].includes(viewer.id)) throw Error('An Offering Lead or Client Partner must decide this request.');
 if (rationale.trim().length < 10) throw Error('Provide a decision rationale.');
 if (decision === 'approve-with-change') throw Error('Amended dates must return to Scheduling for validation.');
 if (decision === 'escalate') { audit(e,`Scheduling approval escalated by ${viewer.name}: ${rationale}`); bumpAll();return e; }
 let state: SavedBookingEdit['state'] = e.state; let chain = e.chain;
 if (decision === 'reject') { state = 'rejected'; chain = chain.map(s => s.status === 'pending' ? { ...s, status: 'blocked' } : s); }
 else { const role = viewer.id === 'practice-manager' ? ['Practice Manager','Home-country Offering Lead'] : ['Engagement Partner']; const next = chain.find(s => s.status === 'pending'); if (!next || !role.includes(next.role)) throw Error('The next named approval step must be completed first.'); chain = chain.map(s => s === next ? { ...s, status: 'approved', note: `${viewer.name}: ${rationale}` } : s); if (chain.every(s => s.status === 'approved' || s.status === 'not required')) { const blocked = blockingReason(e); if (blocked) throw Error(blocked); state = 'applied'; } }
 const updated = { ...e, chain, state }; savedBookingEdits.set(savedBookingEdits.all().map(r => r.id === id ? updated : r)); if (state === 'applied') apply(updated); const a = approvals.find(a => a.id === id); if (a) a.status = state === 'applied' ? 'approved' : state === 'rejected' ? 'rejected' : 'pending'; audit(updated, `Scheduling approval ${decision} by ${viewer.name}`); bumpAll(); return updated;
}

function notifyShift(e:SavedBookingEdit){const s=e.after??e.before;if(!s)return;const affected=[...new Set([e.before?.personId,e.after?.personId].filter((id):id is string=>!!id))];for(const id of affected){const p=getApWorkforce().find(p=>p.id===id);const body=`Client delay · ${p?.name} · ${e.after?`${e.after.bar.start} – ${e.after.bar.end}`:'Released'} · ${e.state==='pending'?'Proposed, pending approval':'Approved dates'}`;notify(['resource-manager'],{kind:e.state==='pending'?'action':'update',objKey:`approval:${e.groupId??e.id}`,objLabel:s.bar.title,title:'Engagement dates changed',body,recipientRmName:p?.resourceManager??''});notify(['practitioner'],{kind:'update',objKey:`approval:${e.groupId??e.id}`,objLabel:s.bar.title,title:'Client delay — date update',body,recipientPractitionerId:id});notify(['project-manager'],{kind:'update',objKey:`approval:${e.groupId??e.id}`,objLabel:s.bar.title,title:'Client delay — date update',body});postStatus(`approval:${e.groupId??e.id}`,s.bar.title,body);}}
export function decideShiftGroup(groupId:string,rationale:string){
 const list=savedBookingEdits.all().filter(e=>e.groupId===groupId&&e.state==='pending');if(!list.length)throw Error('No pending engagement shift.');if(rationale.trim().length<10)throw Error('Provide a decision rationale.');
 const viewer=getPersona();const rm=getRmView().user;const isRm=viewer?.id==='resource-manager';const partner=viewer&&['project-manager','partner','regional-managing-partner'].includes(viewer.id);
 if(!isRm&&!partner)throw Error('Owning RM or Partner approval required.');if(partner&&list.some(e=>e.chain[0]?.status!=='approved'))throw Error('All owning RMs must approve first.');
 const eligible=list.filter(e=>isRm?e.chain[0]?.name===rm?.name&&e.chain[0]?.status==='pending':true);if(!eligible.length)throw Error('No approval step assigned to you.');
 if(isRm&&!hasPermission(currentRole(),'edit bookings')||partner&&!hasPermission(currentRole(),'approve'))throw Error('Your role cannot approve this shift.');
 if(partner)for(const e of list){const blocked=blockingReason(e);if(blocked)throw Error(blocked);}
 const updates=new Map(eligible.map(e=>{const chain=e.chain.map((s,i)=>i===(isRm?0:1)?{...s,status:'approved' as const,note:rationale}:s);return [e.id,{...e,chain,state:partner?'applied' as const:'pending' as const}];}));
 savedBookingEdits.set(savedBookingEdits.all().map(e=>updates.get(e.id)??e));for(const e of updates.values()){if(e.state==='applied'){apply(e);notifyShift(e);}audit(e,`Client delay grouped approval by ${isRm?rm?.name:viewer?.name}`);}const a=approvals.find(a=>a.id===groupId);if(a&&partner)a.status='approved';bumpAll();
}
