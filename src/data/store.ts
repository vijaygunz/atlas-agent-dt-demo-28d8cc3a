import { useSyncExternalStore } from "react";

import { allocations, approvals, auditEvents } from "./seed";
import { registerEmitter } from "./remote/bus";
import { deleteDemoRecord, saveDemoRecord } from "./remote/demo-records";
import type { Approval, AuditEvent } from "./types";
import { assertRmAction } from './rm-viewing';

export type Decision = "endorsed" | "endorsed-with-change" | "rejected";

export interface EndorsementRecord {
  id: string;
  practitionerId: string;
  practitionerName: string;
  optionId: string;
  optionTitle: string;
  decision: Decision;
  note?: string | undefined;
  createdAt: number;
  /** Epoch ms until which the action can be reversed (24 hours). */
  reversibleUntil: number;
  approvalId: string;
  auditId: string;
  allocationId: string | null;
}

const REVERSIBLE_MS = 24 * 60 * 60 * 1000;

let version = 0;
let records: EndorsementRecord[] = [];
const listeners = new Set<() => void>();

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

registerEmitter(emit);

/** Restores endorsements recorded in an earlier session or another tab. */
export function hydrateEndorsements(list: EndorsementRecord[]): void {
  records = [...list].sort((a, b) => b.createdAt - a.createdAt);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Version counter — every mutation bumps it so charts recompute. */
export function useSessionVersion(): number {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
}

export function getEndorsements(): EndorsementRecord[] {
  return records;
}

export function getEndorsementFor(practitionerId: string): EndorsementRecord | undefined {
  return records.find((r) => r.practitionerId === practitionerId);
}

const DECISION_LABEL: Record<Decision, Approval["status"]> = {
  endorsed: "approved",
  "endorsed-with-change": "approved-with-change",
  rejected: "rejected",
};

export function recordDecision(input: {
  practitionerId: string;
  practitionerName: string;
  optionId: string;
  optionTitle: string;
  optionPercent: number;
  engagementId: string | null;
  billable: boolean;
  decision: Decision;
  note?: string | undefined;
  rationale: string;
}): EndorsementRecord {
  assertRmAction(input.practitionerId);
  const now = Date.now();
  const stamp = new Date(now).toISOString();
  const id = `ses-${input.practitionerId}-${now}`;

  const approval: Approval = {
    id: `apr-${id}`,
    type: "Bench action",
    subject: `${input.practitionerName} → ${input.optionTitle}`,
    proposedBy: "Bench Agent",
    rationale: input.rationale,
    status: DECISION_LABEL[input.decision],
    decisionRationale:
      input.note ??
      (input.decision === "rejected"
        ? "Offering Lead rejected the proposal."
        : "Offering Lead endorsed the proposal."),
    decidedBy: "Practice Manager",
    createdAt: stamp,
    decidedAt: stamp,
  };
  approvals.push(approval);

  const audit: AuditEvent = {
    id: `aud-${id}`,
    timestamp: stamp,
    agent: "Bench Agent",
    action: `Bench proposal ${input.decision.replace(/-/g, " ")}: ${input.optionTitle}`,
    dataAccessed: ["practitioner.skills", "practitioner.allocations", "opportunity.requiredRoles"],
    outcome: `${DECISION_LABEL[input.decision]} by Offering Lead`,
    humanOverride: input.decision !== "endorsed",
  };
  auditEvents.push(audit);

  let allocationId: string | null = null;
  if (input.decision !== "rejected") {
    allocationId = `ses-alloc-${id}`;
    allocations.push({
      id: allocationId,
      practitionerId: input.practitionerId,
      engagementId: input.engagementId ?? "ENG-INTERNAL",
      startWeek: 0,
      endWeek: 2,
      percent: input.decision === "endorsed-with-change" ? Math.round(input.optionPercent / 2) : input.optionPercent,
      status: input.billable ? "confirmed" : "soft-hold",
    });
  }

  const record: EndorsementRecord = {
    id,
    practitionerId: input.practitionerId,
    practitionerName: input.practitionerName,
    optionId: input.optionId,
    optionTitle: input.optionTitle,
    decision: input.decision,
    note: input.note,
    createdAt: now,
    reversibleUntil: now + REVERSIBLE_MS,
    approvalId: approval.id,
    auditId: audit.id,
    allocationId,
  };
  records = [record, ...records];
  saveDemoRecord("endorsement", record.id, record);
  emit();
  return record;
}

export function undoDecision(recordId: string) {
  const record = records.find((r) => r.id === recordId);
  if (!record) return;
  assertRmAction(record.practitionerId);

  if (record.allocationId) {
    const i = allocations.findIndex((a) => a.id === record.allocationId);
    if (i >= 0) allocations.splice(i, 1);
  }
  const ai = approvals.findIndex((a) => a.id === record.approvalId);
  if (ai >= 0) approvals.splice(ai, 1);

  auditEvents.push({
    id: `aud-undo-${record.id}`,
    timestamp: new Date().toISOString(),
    agent: "Bench Agent",
    action: `Reversed decision on: ${record.optionTitle}`,
    dataAccessed: ["approval.record", "allocation.record"],
    outcome: "Reverted within the 24-hour window",
    humanOverride: true,
  });

  deleteDemoRecord(record.id);
  records = records.filter((r) => r.id !== recordId);
  emit();
}

export const REVERSIBLE_WINDOW_MS = REVERSIBLE_MS;
