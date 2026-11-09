import { isPublicHoliday } from './admin-calendar';
import { startOfWeek, weekAt } from './calendar';
import { weeklyAvailability } from './definitions';
import { getWorkAhead } from './bench';
import { getBenchProposal } from './matching';
import { allocations, engagements } from './seed';
import { getBookingDates } from './booking-dates';
import type { Allocation, Practitioner } from './types';
import { workingDaysOn } from './workforce-patterns';
import { getActiveRegion } from '@/config/regions';

export type TimelineKind = 'confirmed' | 'soft' | 'proposed' | 'pursuit' | 'leave' | 'internal';
export interface TimelineBar { id: string; kind: TimelineKind; title: string; start: string; end: string; percent: number | null; lane: number; draft?: boolean; pendingApproval?: boolean; consumesCapacity?: boolean }
export const dayStamp = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const dateAfter = (date: string, days: number) => new Date(dayStamp(date) + days * 86400000).toISOString().slice(0, 10);
export const daysBetween = (start: string, end: string) => Math.round((dayStamp(end) - dayStamp(start)) / 86400000);
export function isWorkingDate(p: Practitioner, date: string) {
  const day = new Date(dayStamp(date)).getUTCDay();
  const name = (['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const)[day];
  return !isPublicHoliday(p,date) && (workingDaysOn(p,date) as readonly string[]).includes(name ?? '') && date >= p.startDate && (!p.leavingDate || date <= p.leavingDate) && (!p.contractEndDate || date <= p.contractEndDate) && (p.status !== 'left' || !!p.leavingDate);
}
export function stackBars(bars: readonly TimelineBar[]) {
  const ends: string[] = [];
  return [...bars].sort((a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id)).map(bar => {
    let lane = ends.findIndex(end => end < bar.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = bar.end;
    return { ...bar, lane };
  });
}
export function timelineBars(p: Practitioner, own: readonly Allocation[], from: Date, index = 0): TimelineBar[] {
  const interval = (start: number, end: number) => ({ start: weekAt(start, from).startDate, end: dateAfter(weekAt(end, from).startDate, 6) });
  const bars: TimelineBar[] = own.filter(a => !a.holdExpiresAt || Date.parse(a.holdExpiresAt) > from.getTime()).map(a => { const dates = getBookingDates(a.id); return { id: a.id, kind: a.purpose==='pursuit-support'?'pursuit':a.status === 'confirmed' ? 'confirmed' : 'soft', consumesCapacity:a.purpose==='pursuit-support',title: a.pursuitName??engagements.find(e => e.id === a.engagementId)?.name ?? a.engagementId, ...(dates ? { start: dates.start, end: dates.end } : interval(a.startWeek, a.endWeek)), percent: a.percent, lane: 0 }; });
  p.onLeave.forEach((l, i) => bars.push({ id: `leave-${p.id}-${i}`, kind: 'leave', title: `${l.type} leave`, ...interval(l.startWeek, l.endWeek), percent: null, lane: 0 }));
  if(getActiveRegion()==='SEA')return stackBars(bars);
  const a = weeklyAvailability(p, 0, own, from);
  const entry = { practitioner: p, unallocatedDays: a.freeDays, averageAllocationPct: a.workingDays ? a.bookedDays / a.workingDays * 100 : 0, nextAllocationWeek: null };
  const options = a.counted && p.country === 'Singapore' ? getBenchProposal(entry, index).options : [];
  getWorkAhead(entry, index, from).filter(w => w.kind === 'Pursuit hold' || (w.kind === 'Bench proposal' && a.counted)).forEach(w => {
    const option = options.find(o => o.id === w.id);
    bars.push({ id: `${p.id}-${w.id}`, kind: w.kind === 'Pursuit hold' ? 'pursuit' : option?.kind === 'Learning' ? 'internal' : 'proposed', title: w.title, ...interval(w.startWeek, w.endWeek), percent: option?.percent ?? null, lane: 0 });
  });
  return stackBars(bars);
}
/** Reuse shared own-working-day capacity; clip partial boundary weeks without rebasing record indices. */
export function rangeUtilisation(p: Practitioner, own: readonly Allocation[], start: string, end: string, from: Date) {
  const anchor = startOfWeek(from).toISOString().slice(0, 10);
  let capacity = 0, booked = 0;
  const cache = new Map<number, ReturnType<typeof weeklyAvailability>>();
  for (let date = start; date <= end; date = dateAfter(date, 1)) {
    if (!isWorkingDate(p, date)) continue;
    const week = Math.floor(daysBetween(anchor, date) / 7);
    let a = cache.get(week);
    if (!a) { a = weeklyAvailability(p, week, own, from); cache.set(week, a); }
    capacity++;
    booked += a.workingDays ? a.bookedDays / a.workingDays : 0;
  }
  return capacity ? Math.round(booked / capacity * 100) : 0;
}
export function bookedPercentOnDate(p: Practitioner, bars: readonly TimelineBar[], date: string) {
  if (!isWorkingDate(p, date)) return 0;
  return bars.filter(b => (b.consumesCapacity || b.kind === 'confirmed' || b.kind === 'soft') && b.start <= date && b.end >= date).reduce((s, b) => s + (b.percent ?? 0), 0);
}
export function allocationIndex() {
  const map = new Map<string, Allocation[]>();
  allocations.forEach(a => { const list = map.get(a.practitionerId) ?? []; list.push(a); map.set(a.practitionerId, list); });
  return map;
}