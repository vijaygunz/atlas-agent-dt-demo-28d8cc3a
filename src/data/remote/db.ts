/**
 * Hydration + realtime for the Atlas demo data layer.
 *
 * Everything the app reads lives in the seeded in-memory arrays. On boot we
 * replace their contents with what Supabase holds, turn on write mirroring,
 * and subscribe to realtime so a second browser (or a second device) sees an
 * approval or an allocation change within a second or two.
 */
import { supabase } from "@/integrations/supabase/client";

import { weeklySnapshots } from "../history";
import {
  allocations,
  approvals,
  auditEvents,
  engagements,
  independenceFlags,
  opportunities,
  practitioners,
} from "../seed";
import { hydrateInboxDecisions, type InboxDecisionRecord } from "../inbox-store";
import { hydrateConfirmations } from "../holds";
import { hydrateHolds, hydrateRequests, type SoftHoldRecord } from "../request-store";
import { hydrateEndorsements, type EndorsementRecord } from "../store";
import type { ResourceRequest } from "../request";
import type { ConfirmationRecord } from "../holds";
import { bumpAll } from "./bus";
import { loadDemoRecords } from "./demo-records";
import {
  rowToAllocation,
  rowToApproval,
  rowToAudit,
  rowToEngagement,
  rowToIndependence,
  rowToOpportunity,
  rowToPractitioner,
  rowToSnapshot,
} from "./mappers";
import { setStatus } from "./status";
import { enablePersistence, replaceContents, withoutSync } from "./sync";

let started = false;
let channel: ReturnType<typeof supabase.channel> | null = null;

async function selectAll(table: string): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from(table as never)
      .select("*")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    const page = (data ?? []) as Record<string, unknown>[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}

function applyDemoRecords(records: Awaited<ReturnType<typeof loadDemoRecords>>) {
  hydrateRequests(records.filter((r) => r.kind === "request").map((r) => r.payload as ResourceRequest));
  hydrateHolds(records.filter((r) => r.kind === "soft-hold").map((r) => r.payload as SoftHoldRecord));
  hydrateEndorsements(
    records.filter((r) => r.kind === "endorsement").map((r) => r.payload as EndorsementRecord),
  );
  hydrateConfirmations(
    records.filter((r) => r.kind === "confirmation").map((r) => r.payload as ConfirmationRecord),
  );
  hydrateInboxDecisions(
    records.filter((r) => r.kind === "inbox-decision").map((r) => r.payload as InboxDecisionRecord),
  );
}

export async function loadAll(): Promise<void> {
  setStatus({ state: "loading", error: null });
  try {
    const [
      practitionerRows,
      engagementRows,
      allocationRows,
      opportunityRows,
      independenceRows,
      approvalRows,
      auditRows,
      snapshotRows,
      demoRows,
    ] = await Promise.all([
      selectAll("practitioners"),
      selectAll("engagements"),
      selectAll("allocations"),
      selectAll("opportunities"),
      selectAll("independence_flags"),
      selectAll("approvals"),
      selectAll("audit_events"),
      selectAll("weekly_snapshots"),
      loadDemoRecords(),
    ]);

    // An empty table means the one-time seed has not run yet — in that case we
    // keep the locally generated dataset so the demo never shows blank charts.
    if (practitionerRows.length) replaceContents(practitioners, practitionerRows.map(rowToPractitioner));
    if (engagementRows.length) replaceContents(engagements, engagementRows.map(rowToEngagement));
    if (allocationRows.length) replaceContents(allocations, allocationRows.map(rowToAllocation));
    if (opportunityRows.length) replaceContents(opportunities, opportunityRows.map(rowToOpportunity));
    if (independenceRows.length)
      replaceContents(independenceFlags, independenceRows.map(rowToIndependence));
    if (approvalRows.length) replaceContents(approvals, approvalRows.map(rowToApproval));
    if (auditRows.length) replaceContents(auditEvents, auditRows.map(rowToAudit));
    if (snapshotRows.length)
      replaceContents(
        weeklySnapshots,
        snapshotRows.map(rowToSnapshot).sort((a, b) => a.weekStart.localeCompare(b.weekStart)),
      );

    applyDemoRecords(demoRows);

    enablePersistence();
    setStatus({ state: "ready", error: null });
    bumpAll();
    subscribeRealtime();
  } catch (err) {
    setStatus({ state: "error", error: err instanceof Error ? err.message : String(err) });
  }
}

function upsertLocal<T extends { id: string }>(arr: T[], item: T) {
  withoutSync(() => {
    const i = arr.findIndex((x) => x.id === item.id);
    if (i >= 0) arr[i] = item;
    else arr.push(item);
  });
}

function removeLocal<T extends { id: string }>(arr: T[], id: string) {
  withoutSync(() => {
    const i = arr.findIndex((x) => x.id === id);
    if (i >= 0) arr.splice(i, 1);
  });
}

function subscribeRealtime() {
  if (channel) return;
  channel = supabase
    .channel("atlas-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "approvals" }, (payload) => {
      if (payload.eventType === "DELETE") {
        removeLocal(approvals, (payload.old as { id: string }).id);
      } else {
        upsertLocal(approvals, rowToApproval(payload.new as Record<string, unknown>));
      }
      bumpAll();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "allocations" }, (payload) => {
      if (payload.eventType === "DELETE") {
        removeLocal(allocations, (payload.old as { id: string }).id);
      } else {
        upsertLocal(allocations, rowToAllocation(payload.new as Record<string, unknown>));
      }
      bumpAll();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "demo_records" }, () => {
      void refreshDemoRecords();
    })
    .subscribe();
}

async function refreshDemoRecords() {
  try {
    applyDemoRecords(await loadDemoRecords());
    bumpAll();
  } catch {
    /* transient — the next event will catch up */
  }
}

/** Kicks off hydration once per page load. */
export function startDataLayer(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  void loadAll();
}

/** Retry affordance for the error state. */
export function retryDataLayer(): void {
  void loadAll();
}
