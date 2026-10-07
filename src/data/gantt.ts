/**
 * Gantt support for the Resource Manager Scheduling page.
 * - Allocation date changes are proposals routed through the approvals inbox
 *   (same pattern as the existing change-management ramp proposals); the
 *   allocation itself is not modified here.
 * - Pipeline (opportunity) date changes are planning data and apply directly.
 */
import { useSyncExternalStore } from "react";

import { weeks } from "./calendar";
import { allocations, approvals, auditEvents, engagements, opportunities, practitioners } from "./seed";
import type { Allocation, Opportunity } from "./types";
import { savePipelineDates } from "./pipeline-dates";

let version = 0;
const listeners = new Set<() => void>();
const pendingChanges = new Map<string, { startWeek: number; endWeek: number }>();

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

export function useGanttVersion(): number {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => version,
    () => 0,
  );
}

export function weekLabel(index: number): string {
  if (weeks[index]) return weeks[index]!.label;
  const base = new Date(`${weeks[0]!.startDate}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + index * 7);
  return base.toLocaleDateString("en-SG", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function weekStartDate(index: number): string {
  const base = new Date(`${weeks[0]!.startDate}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + index * 7);
  return base.toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function getPendingChange(allocationId: string) {
  return pendingChanges.get(allocationId);
}

export function proposeAllocationChange(a: Allocation, startWeek: number, endWeek: number, proposedBy: string) {
  const p = practitioners.find((x) => x.id === a.practitionerId);
  const e = engagements.find((x) => x.id === a.engagementId);
  const now = new Date().toISOString();
  const id = `chg-${a.id}-${Date.now()}`;
  const detail = `Move ${p?.name ?? a.practitionerId} on ${e?.name ?? a.engagementId} from weeks ${a.startWeek + 1}–${a.endWeek + 1} to weeks ${startWeek + 1}–${endWeek + 1}.`;
  approvals.push({
    id: `apr-${id}`,
    type: "Allocation",
    subject: `Date change: ${p?.name ?? a.practitionerId} → ${e?.client ?? ""}`,
    proposedBy,
    rationale: detail,
    status: "pending",
    createdAt: now,
  });
  auditEvents.push({
    id: `aud-${id}`,
    timestamp: now,
    agent: "Change Agent",
    action: `Allocation date change proposed from Scheduling (${a.status === "soft-hold" ? "soft-booked" : "confirmed"})`,
    dataAccessed: ["allocation.record", "practitioner.availability"],
    outcome: "Sent to the approvals inbox",
    humanOverride: true,
  });
  pendingChanges.set(a.id, { startWeek, endWeek });
  emit();
}

export function updateOpportunityDates(o: Opportunity, startWeek: number, endWeek: number) {
  const target = opportunities.find((x) => x.id === o.id);
  if (!target) return;
  target.expectedStartWeek = Math.max(0, startWeek);
  target.durationWeeks = Math.max(1, endWeek - startWeek + 1);
  savePipelineDates(target.id, { expectedStartWeek: target.expectedStartWeek, durationWeeks: target.durationWeeks });
  emit();
}

export function allocationsFor(practitionerId: string): Allocation[] {
  return allocations.filter((a) => a.practitionerId === practitionerId);
}
