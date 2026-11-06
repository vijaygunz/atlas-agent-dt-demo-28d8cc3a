import { useEffect, useState, useSyncExternalStore } from "react";

import { allocations, approvals, auditEvents, engagements, independenceFlags, practitioners } from "./seed";
import { getAllHolds, subscribeRequests, getRequest } from "./request-store";
import { registerEmitter } from "./remote/bus";
import { saveDemoRecord } from "./remote/demo-records";
import { persistUpdate } from "./remote/sync";
import type { Engagement, Grade, Practitioner } from "./types";
import { homeOfferingLead, isCrossBorder } from "./cross-border";
import { assertRmAction } from './rm-viewing';
import { getApWorkforce } from './ap-workforce';
import { crBudgetCheck, crCommitments } from './change-requests';

/** A soft-booked lasts up to 5 business days and can be placed without approval. */
export const HOLD_BUSINESS_DAYS = 5;

const GRADE_RANK: Record<Grade, number> = {
  Analyst: 0,
  Consultant: 1,
  "Senior Consultant": 2,
  Manager: 3,
  "Senior Manager": 4,
  Director: 5,
};

export function addBusinessDays(from: number, days: number): number {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) left -= 1;
  }
  return d.getTime();
}

export type ConfirmationStepStatus = "done" | "pending" | "blocked" | "not required";

export interface ConfirmationStep {
  label: string;
  actor: string;
  role: string;
  status: ConfirmationStepStatus;
  detail: string;
  at?: number | undefined;
}

export interface ConfirmationRecord {
  holdId: string;
  requestedAt: number;
  steps: ConfirmationStep[];
  complete: boolean;
}

export interface HoldView {
  id: string;
  allocationId: string;
  practitioner: Practitioner;
  engagement: Engagement | undefined;
  context: string;
  percent: number;
  startWeek: number;
  endWeek: number;
  createdAt: number;
  expiresAt: number;
  expired: boolean;
  source: "Request" | "Pipeline";
  independenceGreen: boolean;
  independenceReason: string;
  requiresPartner: boolean;
  confirmation: ConfirmationRecord | undefined;
}

let version = 0;
const listeners = new Set<() => void>();
const confirmations = new Map<string, ConfirmationRecord>();
const releasedSeedHolds = new Set<string>();
const confirmedHolds: HoldView[] = [];

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

registerEmitter(emit);

/** Restores confirmation chains opened earlier or in another tab. */
export function hydrateConfirmations(list: ConfirmationRecord[]): void {
  list.forEach((record) => confirmations.set(record.holdId, record));
}

/** Read a recorded chain without constructing hold views or mutating seed flags. */
export function getRecordedConfirmation(holdId: string): ConfirmationRecord | undefined {
  return confirmations.get(holdId);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const off = subscribeRequests(listener);
  return () => {
    listeners.delete(listener);
    off();
  };
}

export function useHoldsVersion(): number {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
}

/** Re-renders every second so countdowns tick and expiries land on screen. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** Deterministic ages for the seeded soft-bookings, in hours before now. */
const SEED_AGE_HOURS = [166, 158, 92, 70, 51, 34, 21, 9];

let demoFlagSeeded = false;

function seedDemoIndependenceFlag(softHolds: { practitionerId: string; engagementId: string }[]) {
  if (demoFlagSeeded) return;
  demoFlagSeeded = true;
  const target = softHolds[1];
  if (!target) return;
  const engagement = engagements.find((e) => e.id === target.engagementId);
  if (!engagement) return;
  const existing = independenceFlags.find(
    (f) => f.practitionerId === target.practitionerId && f.client === engagement.client,
  );
  if (existing) {
    existing.status = "red";
    existing.reason = `Personal financial interest declared against ${engagement.client}.`;
    persistUpdate(independenceFlags, existing);
    return;
  }
  independenceFlags.push({
    practitionerId: target.practitionerId,
    client: engagement.client,
    status: "red",
    reason: `Personal financial interest declared against ${engagement.client} — Risk review open.`,
  });
}

function seedHoldViews(): HoldView[] {
  const singaporeIds = new Set(
    practitioners.filter((p) => p.country === "Singapore").map((p) => p.id),
  );
  const softHolds = allocations.filter(
    (a) =>
      a.status === "soft-hold" &&
      !a.id.startsWith("alloc-hold-") &&
      singaporeIds.has(a.practitionerId),
  );
  seedDemoIndependenceFlag(softHolds);
  return softHolds.slice(0, SEED_AGE_HOURS.length).flatMap((a, i) => {
    if (releasedSeedHolds.has(a.id)) return [];
    const practitioner = practitioners.find((p) => p.id === a.practitionerId);
    if (!practitioner) return [];
    const engagement = engagements.find((e) => e.id === a.engagementId);
    const createdAt = Date.now() - SEED_AGE_HOURS[i]! * 3_600_000;
    return [
      buildView({
        id: `hold-seed-${a.id}`,
        allocationId: a.id,
        practitioner,
        engagement,
        context: engagement ? engagement.name : "Pipeline pursuit",
        percent: a.percent,
        startWeek: a.startWeek,
        endWeek: a.endWeek,
        createdAt,
        source: "Pipeline",
      }),
    ];
  });
}

function buildView(input: {
  id: string;
  allocationId: string;
  practitioner: Practitioner;
  engagement: Engagement | undefined;
  context: string;
  percent: number;
  startWeek: number;
  endWeek: number;
  createdAt: number;
  source: "Request" | "Pipeline";
}): HoldView {
  const client = input.engagement?.client ?? "";
  const flag = independenceFlags.find(
    (f) => f.practitionerId === input.practitioner.id && f.client === client,
  );
  const red = flag?.status === "red";
  const expiresAt = addBusinessDays(input.createdAt, HOLD_BUSINESS_DAYS);
  return {
    ...input,
    expiresAt,
    expired: Date.now() > expiresAt,
    independenceGreen: !red,
    independenceReason: red
      ? (flag?.reason ?? `Independence conflict recorded against ${client}.`)
      : `Independence register is clear for ${input.practitioner.name}${client ? ` on ${client}` : ""}.`,
    requiresPartner: GRADE_RANK[input.practitioner.grade] >= GRADE_RANK.Manager,
    confirmation: confirmations.get(input.id),
  };
}

export function getHoldViews(): HoldView[] {
  const session = getAllHolds().flatMap((h) => {
    const practitioner = practitioners.find((p) => p.id === h.practitionerId)??getApWorkforce().find(p=>p.id===h.practitionerId);
    if (!practitioner) return [];
    const request = getRequest(h.requestId);
    const engagement = engagements.find((e) => request?.engagementId?e.id===request.engagementId:e.client === request?.client);
    return [
      buildView({
        id: h.id,
        allocationId: h.allocationId,
        practitioner,
        engagement,
        context: request?.title ?? "Resource request",
        percent: request?.effortPct ?? 80,
        startWeek: request?.startWeek ?? 0,
        endWeek: request?.endWeek ?? 0,
        createdAt: h.createdAt,
        source: "Request",
      }),
    ];
  });
  const live = [...session, ...seedHoldViews()].filter(
    (h) => !confirmedHolds.some((c) => c.id === h.id),
  );
  return [...live, ...confirmedHolds.map((c) => ({ ...c, confirmation: confirmations.get(c.id) }))].sort(
    (a, b) => a.expiresAt - b.expiresAt,
  );
}

/**
 * Request confirmation. The agent never messages the practitioner directly —
 * the first approach always goes via their Career Coach or Offering Lead.
 */
export function requestConfirmation(hold: HoldView): ConfirmationRecord | undefined {
  assertRmAction(hold.practitioner.id);
  if (!hold.independenceGreen) return undefined;
  const request=getAllHolds().find(h=>h.id===hold.id);const budget=crBudgetCheck(request?getRequest(request.requestId):undefined,hold.practitioner,hold.allocationId);
  if(!budget.passed)return undefined;
  const recorded=confirmations.get(hold.id);if(recorded)return recorded;
  const now = Date.now();
  const steps: ConfirmationStep[] = [
    ...(budget.cr?[{label:'Change request budget check',actor:hold.engagement?.partner??'Client Partner',role:'CR budget',status:'done' as const,detail:`${budget.cr.code} client-approved; SGD ${Math.round(budget.required)} within SGD ${Math.round(budget.remaining)} available.`,at:now}]:[]),
    {
      label: "First approach via Career Coach",
      actor: hold.practitioner.careerCoach,
      role: "Career Coach",
      status: "done",
      detail: `Atlas briefed ${hold.practitioner.careerCoach} rather than contacting ${hold.practitioner.name} directly.`,
      at: now,
    },
    {
      label: "Offering Lead approval",
      actor: hold.practitioner.practiceManager,
      role: "Practice Manager",
      status: "pending",
      detail: `Owns ${hold.practitioner.name}'s utilisation and development plan.`,
    },
    ...(isCrossBorder(hold.practitioner, hold.engagement?.country ?? "Singapore")
      ? [{
          label: `${hold.practitioner.homeCountry} Offering Lead approval`,
          actor: homeOfferingLead(hold.practitioner.homeCountry),
          role: "Home-country Offering Lead",
          status: "pending" as const,
          detail: `Cross-border: ${hold.practitioner.name}'s home member firm (${hold.practitioner.homeCountry}) must release them.`,
        }]
      : []),
    {
      label: "Client Partner approval",
      actor: hold.engagement?.partner ?? "Client Partner",
      role: "Engagement Partner",
      status: hold.requiresPartner ? "pending" : "not required",
      detail: hold.requiresPartner
        ? `Required because ${hold.practitioner.name} is ${hold.practitioner.grade} grade or above.`
        : `Not required below Manager grade (${hold.practitioner.name} is ${hold.practitioner.grade}).`,
    },
  ];

  const record: ConfirmationRecord = { holdId: hold.id, requestedAt: now, steps, complete: false };
  confirmations.set(hold.id, record);

  approvals.push({
    id: `apr-confirm-${hold.id}`,
    type: "Allocation",
    subject: `Confirm ${hold.practitioner.name} on ${hold.context}`,
    proposedBy: "Scheduler Agent",
    rationale: `Soft-booked expires ${new Date(hold.expiresAt).toLocaleString("en-SG")}. Independence is green and the approach was made through ${hold.practitioner.careerCoach}.`,
    status: "pending",
    createdAt: new Date(now).toISOString(),
  });

  auditEvents.push({
    id: `aud-confirm-${hold.id}-${now}`,
    timestamp: new Date(now).toISOString(),
    agent: "Scheduler Agent",
    action: `Confirmation requested for ${hold.practitioner.name} on ${hold.context}`,
    dataAccessed: ["independence.register", "practitioner.careerCoach", "allocation.record"],
    outcome: hold.requiresPartner
      ? "Two-step chain opened: Offering Lead, then Client Partner"
      : "Offering Lead approval pending",
    humanOverride: false,
  });

  saveDemoRecord("confirmation", `conf-${hold.id}`, record);
  emit();
  return record;
}

export function approveConfirmationStep(holdId: string, role: string) {
  const record = confirmations.get(holdId);
  if (!record) return;
  const liveHold=getHoldViews().find(h=>h.id===holdId);if(!liveHold)return;
  const requestHold=getAllHolds().find(h=>h.id===holdId);const budget=crBudgetCheck(requestHold?getRequest(requestHold.requestId):undefined,liveHold.practitioner,liveHold.allocationId);
  if(!budget.passed){const step=record.steps.find(s=>s.role==='CR budget');if(step){step.status='blocked';step.detail=budget.reason;}emit();return;}
  const budgetStep=record.steps.find(s=>s.role==='CR budget');if(budgetStep)budgetStep.status='done';
  const step = record.steps.find((s) => s.role === role && s.status === "pending");
  if (!step) return;
  step.status = "done";
  step.at = Date.now();
  record.complete = record.steps.every((s) => s.status === "done" || s.status === "not required");

  if (record.complete) {
    const hold = getHoldViews().find((h) => h.id === holdId);
    if (hold) {
      const alloc = allocations.find((a) => a.id === hold.allocationId);
      if (alloc) {
        if(budget.cr)crCommitments.set([{id:alloc.id,allocationId:alloc.id,crId:budget.cr.id,cost:budget.required},...crCommitments.all().filter(c=>c.id!==alloc.id)]);
        alloc.status = "confirmed";
        alloc.holdExpiresAt = undefined;
        persistUpdate(allocations, alloc);
      }
      if (!confirmedHolds.some((c) => c.id === hold.id)) confirmedHolds.push(hold);
      auditEvents.push({
        id: `aud-confirmed-${holdId}-${Date.now()}`,
        timestamp: new Date().toISOString(),
        agent: "Scheduler Agent",
        action: `Allocation confirmed for ${hold.practitioner.name} on ${hold.context}`,
        dataAccessed: ["approval.chain", "allocation.record"],
        outcome: "Soft-booked converted to a confirmed allocation",
        humanOverride: false,
      });
    }
  }
  saveDemoRecord("confirmation", `conf-${holdId}`, record);
  emit();
}

/** Releases anything past its 5 business-day window and returns how many went. */
export function expireDueHolds(): number {
  const now = Date.now();
  let released = 0;
  for (const hold of getHoldViews()) {
    if (now <= hold.expiresAt || hold.confirmation?.complete) continue;
    const i = allocations.findIndex((a) => a.id === hold.allocationId);
    if (i >= 0) allocations.splice(i, 1);
    if (hold.source === "Pipeline") releasedSeedHolds.add(hold.allocationId);
    auditEvents.push({
      id: `aud-expire-${hold.id}-${now}`,
      timestamp: new Date(now).toISOString(),
      agent: "Scheduler Agent",
      action: `Soft-booked auto-expired for ${hold.practitioner.name}`,
      dataAccessed: ["allocation.record"],
      outcome: "Capacity returned to the pool after 5 business days",
      humanOverride: false,
    });
    released += 1;
  }
  if (released) emit();
  return released;
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "Expired";
  const totalMinutes = Math.floor(ms / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const seconds = Math.floor((ms % 60_000) / 1000);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds}s`;
}
