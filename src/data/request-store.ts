import { objKey, postStatus } from "./collab";
import { useSyncExternalStore } from "react";

import { allocations, approvals, auditEvents, engagements, independenceFlags, practitioners } from "./seed";
import { getApWorkforce } from './ap-workforce';
import { GRADES } from './types';
import { getChangeRequest, getChangeRequests, saveChangeRequest } from './change-requests';
import { notify } from './collab';
import { registerEmitter } from "./remote/bus";
import { deleteDemoRecord, saveDemoRecord } from "./remote/demo-records";
import type { RequestDraft, ResourceRequest } from "./request";
import { assertRmAction } from './rm-viewing';

export interface SoftHoldRecord {
  id: string;
  requestId: string;
  practitionerId: string;
  practitionerName: string;
  allocationId: string;
  approvalId: string;
  createdAt: number;
  expiresAt: number;
}

/** Soft-bookings last up to 5 business days. */
const HOLD_BUSINESS_DAYS = 5;

function addBusinessDays(from: number, days: number): number {
  const d = new Date(from);
  let left = days;
  while (left > 0) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) left -= 1;
  }
  return d.getTime();
}

let version = 0;
let requests: ResourceRequest[] = [];
let holds: SoftHoldRecord[] = [];
const listeners = new Set<() => void>();

function emit() {
  version += 1;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

registerEmitter(emit);

export function hydrateRequests(list: ResourceRequest[]): void {
  requests = [...list].sort((a, b) => b.createdAt - a.createdAt);
}

export function hydrateHolds(list: SoftHoldRecord[]): void {
  holds = [...list].sort((a, b) => b.createdAt - a.createdAt);
}

export function useRequestVersion(): number {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
}

export function subscribeRequests(listener: () => void) {
  return subscribe(listener);
}

export function getAllHolds(): SoftHoldRecord[] {
  return holds;
}

export function getRequests(): ResourceRequest[] {
  return requests;
}

export function getRequest(id: string): ResourceRequest | undefined {
  return requests.find((r) => r.id === id);
}

export function submitRequest(draft: RequestDraft): ResourceRequest {
  assertRmAction();
  if(draft.newCr&&draft.engagementId){const code=`CR-${String(getChangeRequests(draft.engagementId).length+1).padStart(2,'0')}`;const id=`${draft.engagementId}:${code}`;saveChangeRequest({...draft.newCr,id,code,engagementId:draft.engagementId,status:'draft'});const {newCr,...rest}=draft;draft={...rest,changeRequestId:id};}
  if(draft.gradeMax&&GRADES.indexOf(draft.gradeMax)<GRADES.indexOf(draft.grade))throw Error('The upper level must not be below the lower level.');
  if(draft.changeRequestId){const cr=getChangeRequest(draft.changeRequestId);if(!cr||cr.engagementId!==draft.engagementId)throw Error('Choose a change request on the selected engagement.');}
  const now = Date.now();
  const request: ResourceRequest = { ...draft, id: `req-${now}`, createdAt: now };
  requests = [request, ...requests];

  auditEvents.push({
    id: `aud-${request.id}`,
    timestamp: new Date(now).toISOString(),
    agent: "Request Agent",
    action: `Resource request raised: ${request.title}`,
    dataAccessed: ["engagement.clientConstraints", "practitioner.skills", "practitioner.allocations"],
    outcome: `Shortlist generated for ${request.client}`,
    humanOverride: false,
  });

  saveDemoRecord("request", request.id, request);
  postStatus(objKey("request", request.id), request.title, `Request raised for ${request.client}; shortlist generated`, { to: ["practice-manager", "resource-manager"], kind: "action" });
  emit();
  return request;
}

export function getHoldsForRequest(requestId: string): SoftHoldRecord[] {
  return holds.filter((h) => h.requestId === requestId);
}

export function getHold(requestId: string, practitionerId: string): SoftHoldRecord | undefined {
  return holds.find((h) => h.requestId === requestId && h.practitionerId === practitionerId);
}

export function placeSoftHold(input: {
  request: ResourceRequest;
  practitionerId: string;
  practitionerName: string;
}): SoftHoldRecord {
  assertRmAction(input.practitionerId);
  const person=practitioners.find(p=>p.id===input.practitionerId)??getApWorkforce().find(p=>p.id===input.practitionerId);
  if(!person)throw Error('Practitioner not found.');
  if(independenceFlags.some(f=>f.practitionerId===person.id&&f.client===input.request.client&&f.status==='red'))throw Error('Independence conflict; soft-booking blocked.');
  const existing=getHold(input.request.id,input.practitionerId);if(existing)return existing;
  const now = Date.now();
  const stamp = new Date(now).toISOString();
  const id = `hold-${input.request.id}-${input.practitionerId}`;
  const engagement = engagements.find((e) => input.request.engagementId?e.id===input.request.engagementId:e.client === input.request.client);
  const expiresAt = addBusinessDays(now, HOLD_BUSINESS_DAYS);

  const allocationId = `alloc-${id}`;
  allocations.push({
    id: allocationId,
    practitionerId: input.practitionerId,
    engagementId: engagement?.id ?? "ENG-PIPELINE",
    startWeek: input.request.startWeek,
    endWeek: input.request.endWeek,
    percent: input.request.effortPct,
    status: "soft-hold",
    holdExpiresAt: new Date(expiresAt).toISOString(),
  });

  const approvalId = `apr-${id}`;
  approvals.push({
    id: approvalId,
    type: "Allocation",
    subject: `${input.practitionerName} → ${input.request.title}`,
    proposedBy: "Matching Agent",
    rationale: `Soft-booked placed by the Engagement Partner against ${input.request.client} for weeks ${
      input.request.startWeek + 1
    }-${input.request.endWeek + 1} at ${input.request.effortPct}%.`,
    status: "pending",
    createdAt: stamp,
  });

  auditEvents.push({
    id: `aud-${id}`,
    timestamp: stamp,
    agent: "Matching Agent",
    action: `Soft-booked placed on ${input.practitionerName} for ${input.request.title}`,
    dataAccessed: ["practitioner.allocations", "independence.register", "engagement.clientConstraints"],
    outcome: "Pending Offering Lead confirmation",
    humanOverride: false,
  });

  const record: SoftHoldRecord = {
    id,
    requestId: input.request.id,
    practitionerId: input.practitionerId,
    practitionerName: input.practitionerName,
    allocationId,
    approvalId,
    createdAt: now,
    expiresAt,
  };
  holds = [record, ...holds];
  saveDemoRecord("soft-hold", record.id, record);
  postStatus(objKey("request", input.request.id), input.request.title, `Soft-booked ${input.practitionerName}`);
  postStatus(objKey("hold", id), `${input.practitionerName} → ${input.request.title}`, `Soft-booked placed; pending Offering Lead confirmation`, { to: ["practice-manager"], kind: "action", approvable: true });
  notify(['resource-manager'],{kind:'action',objKey:objKey('hold',id),objLabel:input.request.title,title:`Soft-booked ${person.name} · ${person.resourceManager}`,body:`Source RM: ${person.resourceManager} · ${person.subOffering} · ${input.request.changeRequestId??'Original scope'}`,recipientRmName:person.resourceManager});
  emit();
  return record;
}

export function releaseSoftHold(holdId: string) {
  const hold = holds.find((h) => h.id === holdId);
  if (!hold) return;
  assertRmAction(hold.practitionerId);
  postStatus(objKey("hold", hold.id), hold.practitionerName, "Soft-booking released", { to: ["project-manager"], kind: "update" });

  const ai = allocations.findIndex((a) => a.id === hold.allocationId);
  if (ai >= 0) allocations.splice(ai, 1);
  const pi = approvals.findIndex((a) => a.id === hold.approvalId);
  if (pi >= 0) approvals.splice(pi, 1);

  auditEvents.push({
    id: `aud-release-${hold.id}`,
    timestamp: new Date().toISOString(),
    agent: "Matching Agent",
    action: `Soft-booked released for ${hold.practitionerName}`,
    dataAccessed: ["allocation.record", "approval.record"],
    outcome: "Capacity returned to the pool",
    humanOverride: true,
  });

  deleteDemoRecord(hold.id);
  holds = holds.filter((h) => h.id !== holdId);
  emit();
}
