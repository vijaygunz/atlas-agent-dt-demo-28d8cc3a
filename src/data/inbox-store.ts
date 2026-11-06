import {currentRole,hasPermission} from './admin-policy';
import { objKey, postStatus } from "./collab";
import { useSyncExternalStore } from "react";

import { inboxItems, regionalInboxItems, type ChainStep, type InboxItem } from "./approvals";
import { approvals, auditEvents } from "./seed";
import { registerEmitter } from "./remote/bus";
import { saveDemoRecord } from "./remote/demo-records";
import { displayInboxType } from "./role-labels";
import type { ApprovalStatus } from "./types";
import { schedulingInboxItems, decideSchedulingEdit } from './scheduling-edits';

export type InboxDecision = "approve" | "approve-with-change" | "reject" | "escalate";

export const INBOX_DECISION_LABEL: Record<InboxDecision, string> = {
  approve: "Approved",
  "approve-with-change": "Approved with change",
  reject: "Rejected",
  escalate: "Escalated",
};

const STATUS_FOR: Record<InboxDecision, ApprovalStatus> = {
  approve: "approved",
  "approve-with-change": "approved-with-change",
  reject: "rejected",
  escalate: "escalated",
};

export interface InboxDecisionRecord {
  itemId: string;
  decision: InboxDecision;
  rationale: string;
  decidedBy: string;
  decidedAt: string;
  /** Chain state after the decision — the second approver may still be pending. */
  chain: ChainStep[];
}

let version = 0;
let decisions: Record<string, InboxDecisionRecord> = {};
const listeners = new Set<() => void>();

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

registerEmitter(emit);

/** Restores inbox decisions made earlier or in another tab. */
export function hydrateInboxDecisions(list: InboxDecisionRecord[]): void {
  decisions = Object.fromEntries(list.map((r) => [r.itemId, r]));
}

export function useInboxVersion(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0,
  );
}

export function getInboxDecision(itemId: string): InboxDecisionRecord | undefined {
  return decisions[itemId];
}

/** Items with the session's decisions applied over the seeded state. */
export function getInboxItems(): InboxItem[] {
  return [...inboxItems, ...schedulingInboxItems()].map((item) => {
    const d = decisions[item.id];
    if (!d) return item;
    return { ...item, status: STATUS_FOR[d.decision], chain: d.chain };
  });
}

/** Eight-country queue reserved for the Regional Managing Partner experience. */
export function getRegionalInboxItems(): InboxItem[] {
  return regionalInboxItems.map((item) => {
    const decision = decisions[item.id];
    return decision
      ? { ...item, status: STATUS_FOR[decision.decision], chain: decision.chain }
      : item;
  });
}

function nextChain(item: InboxItem, decision: InboxDecision, actor: string): ChainStep[] {
  return item.chain.map((step) => {
    if (step.role !== "Practice Manager") {
      if (step.status === "not required") return step;
      if (decision === "reject") {
        return { ...step, status: "blocked" as const, note: "Chain stopped at the Offering Lead." };
      }
      if (decision === "escalate") {
        return { ...step, status: "pending" as const, note: "Escalated for Client Partner decision." };
      }
      return { ...step, status: "pending" as const, note: "Awaiting Client Partner sign-off." };
    }
    if (decision === "reject") {
      return { ...step, status: "blocked" as const, note: `Rejected by ${actor}.` };
    }
    if (decision === "escalate") {
      return { ...step, status: "pending" as const, note: `Escalated by ${actor}.` };
    }
    return { ...step, status: "approved" as const, note: `${INBOX_DECISION_LABEL[decision]} by ${actor}.` };
  });
}

export function decideInboxItem(input: {
  item: InboxItem;
  decision: InboxDecision;
  rationale: string;
  decidedBy: string;
}): InboxDecisionRecord {
  if(currentRole()&&!hasPermission(currentRole(),'approve'))throw Error('Your role cannot approve.');
  const { item, decision, rationale, decidedBy } = input;
  if (item.id.startsWith('schedule-')) {
    const updated = decideSchedulingEdit(item.id, decision, rationale);
    const record: InboxDecisionRecord = { itemId: item.id, decision, rationale, decidedBy, decidedAt: new Date().toISOString(), chain: updated.chain };
    // Scheduling keeps the item pending until every required step is approved.
    return record;
  }
  const now = new Date().toISOString();
  postStatus(objKey("approval", item.id), item.title, `${INBOX_DECISION_LABEL[decision]} by ${decidedBy}: "${rationale}"`, { to: ["project-manager", "practice-manager"], kind: "update" });

  approvals.push({
    id: `apr-${item.id}-${Date.now()}`,
    type: item.type === "Bench proposal" ? "Bench action" : "Allocation",
    subject: `${item.practitionerName} → ${item.client}: ${item.engagementName}`,
    proposedBy: item.proposedBy,
    rationale: item.rationale,
    status: STATUS_FOR[decision],
    decisionRationale: rationale,
    decidedBy,
    createdAt: item.createdAt,
    decidedAt: now,
  });

  auditEvents.push({
    id: `aud-${item.id}-${Date.now()}`,
    timestamp: now,
    agent: item.proposedBy,
    action: `${displayInboxType(item.type)} — ${INBOX_DECISION_LABEL[decision]}: ${item.proposal}`,
    dataAccessed: item.dataAccessed,
    outcome: `${INBOX_DECISION_LABEL[decision]} by ${decidedBy} — "${rationale}"`,
    humanOverride: decision !== "approve",
  });

  const record: InboxDecisionRecord = {
    itemId: item.id,
    decision,
    rationale,
    decidedBy,
    decidedAt: now,
    chain: nextChain(item, decision, decidedBy),
  };
  decisions = { ...decisions, [item.id]: record };
  saveDemoRecord("inbox-decision", `inbox-${item.id}`, record);
  emit();
  return record;
}
