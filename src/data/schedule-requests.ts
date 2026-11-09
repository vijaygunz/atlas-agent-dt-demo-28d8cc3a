import { getRegionProfile, countryInRegion } from '@/config/regions';
/**
 * Practitioner schedule change requests. A practitioner proposes adding a
 * booking, editing dates/days, or removing a booking; the Resource Manager
 * approves or declines with a written rationale. Allocations are never
 * mutated here — approval is recorded for the scheduling system.
 */
import { WORKING_DAYS_PER_WEEK, weekAt } from "./calendar";
import { createLocalList } from "./local-store";
import { allocations, auditEvents, engagements } from "./seed";
import { isOnLeave } from "./selectors";
import type { Practitioner } from "./types";
import { assertRmAction, rmActor } from './rm-viewing';
import { getPersonaId } from './session';

export type ChangeType = "add" | "edit" | "remove";
export type ActivityKind = "Learning" | "Business development" | "Annual leave" | "Client";
export type RequestState = "pending" | "approved" | "declined";

export interface ScheduleChangeRequest {
  id: string;
  practitionerId: string;
  type: ChangeType;
  /** For add: activity kind. For edit/remove: allocation id. */
  activity: string;
  label: string;
  fromWeek: number;
  toWeek: number;
  daysPerWeek: number;
  reason: string;
  raisedAt: string;
  state: RequestState;
  decidedBy?: string;
  decisionRationale?: string;
  decidedAt?: string;
}

const store = createLocalList<ScheduleChangeRequest>("atlas-schedule-requests");
export const useScheduleRequestsVersion = store.useVersion;

export function getScheduleRequests(practitionerId?: string): ScheduleChangeRequest[] {
  return store
    .all()
    .filter((r) => !practitionerId || r.practitionerId === practitionerId)
    .sort((a, b) => b.raisedAt.localeCompare(a.raisedAt));
}

export function pendingRequestCount(): number {
  return store.all().filter((r) => r.state === "pending").length;
}

export interface WeekCell {
  weekCommencing: string;
  isoWeek: number;
  fyWeek: number;
  week: number;
  client: number;
  softBooked: number;
  leave: number;
  free: number;
}

/** Days per week split by type for the next 13 weeks. */
export function getMyWeeks(p: Practitioner): WeekCell[] {
  return Array.from({ length: getRegionProfile().forecastWeeks }, (_, w) => {
    const metadata = weekAt(w);
    if (isOnLeave(p, w)) return { ...metadata, week: w, client: 0, softBooked: 0, leave: 5, free: 0 };
    const mine = allocations.filter((a) => a.practitionerId === p.id && w >= a.startWeek && w <= a.endWeek);
    const toDays = (pct: number) => Math.round((pct / 100) * WORKING_DAYS_PER_WEEK * 10) / 10;
    const client = toDays(mine.filter((a) => a.status === "confirmed").reduce((s, a) => s + a.percent, 0));
    const softBooked = toDays(mine.filter((a) => a.status !== "confirmed").reduce((s, a) => s + a.percent, 0));
    return { ...metadata, week: w, client, softBooked, leave: 0, free: Math.max(0, 5 - client - softBooked) };
  });
}

export function getMyBookings(p: Practitioner) {
  return allocations
    .filter((a) => a.practitionerId === p.id && a.endWeek >= 0)
    .map((a) => ({ allocation: a, engagement: engagements.find((e) => e.id === a.engagementId) }));
}

export function submitScheduleRequest(
  input: Omit<ScheduleChangeRequest, "id" | "raisedAt" | "state">,
): ScheduleChangeRequest | string {
  if (!input.reason.trim()) return "A reason is required.";
  if (input.toWeek < input.fromWeek) return "The end week must be on or after the start week.";
  if (input.daysPerWeek < 1 || input.daysPerWeek > 5) return "Days per week must be between 1 and 5.";
  const req: ScheduleChangeRequest = {
    ...input,
    reason: input.reason.trim().slice(0, 400),
    id: `SCR-${String(store.all().length + 101)}`,
    raisedAt: new Date().toISOString(),
    state: "pending",
  };
  store.set([req, ...store.all()]);
  auditEvents.push({
    id: `aud-${req.id}`,
    timestamp: req.raisedAt,
    agent: "Practitioner",
    action: `Schedule change ${req.type} requested by ${req.practitionerId} (${req.id})`,
    dataAccessed: ["allocation.weeks", "allocation.percent"],
    outcome: "Sent to Resource Manager — schedule unchanged until approved",
    humanOverride: false,
  });
  return req;
}

export function decideScheduleRequest(id: string, approve: boolean, rationale: string, by: string): string | null {
  if (!rationale.trim()) return "A written rationale is required.";
  const all = store.all();
  const r = all.find((x) => x.id === id);
  if (!r || r.state !== "pending") return "This request has already been decided.";
  try { assertRmAction(r.practitionerId); } catch(e) { return e instanceof Error ? e.message : 'View only'; }
  if (getPersonaId() === 'resource-manager') by = rmActor(r.practitionerId);
  const updated: ScheduleChangeRequest = {
    ...r,
    state: approve ? "approved" : "declined",
    decidedBy: by,
    decisionRationale: rationale.trim().slice(0, 400),
    decidedAt: new Date().toISOString(),
  };
  store.set(all.map((x) => (x.id === id ? updated : x)));
  auditEvents.push({
    id: `aud-${id}-${updated.state}-${Date.now()}`,
    timestamp: updated.decidedAt!,
    agent: by,
    action: `Schedule change ${id} ${updated.state}`,
    dataAccessed: ["schedule_request"],
    outcome: approve ? "Approved — queued for the scheduling system update" : "Declined — schedule unchanged",
    humanOverride: true,
  });
  return null;
}
